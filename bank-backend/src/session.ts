import { alertUser } from "./alerts";
import {
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { db } from "./core";
import type { Prisma } from "@prisma/client";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32)
  throw Error("Set JWT_SECRET (32+ characters)");
const jwt = new JwtService({ secret });
const TTL = 600;
const IDLE = "SESSION_EXPIRED_INACTIVITY";
const deadline = (now: Date) => new Date(now.getTime() + TTL * 1000);
function issue(
  s: { id: string; userId: bigint; lastActiveAt: Date },
  version: number,
) {
  return jwt.sign(
    {
      sid: s.id,
      sub: String(s.userId),
      v: version,
      iat: +s.lastActiveAt / 1000,
    },
    { expiresIn: TTL, algorithm: "HS256" },
  );
}
export async function createSession(
  t: Prisma.TransactionClient,
  userId: bigint,
  version: number,
) {
  const lastActiveAt = new Date();
  const row = await t.bankSession.create({
    data: { userId, lastActiveAt, expiresAt: deadline(lastActiveAt) },
  });
  return issue(row, version);
}
async function expire(
  t: Prisma.TransactionClient,
  id: string,
  email: string,
  now: Date,
) {
  const changed = await t.bankSession.updateMany({
    where: {
      id,
      active: true,
      OR: [
        { expiresAt: { lte: now } },
        { lastActiveAt: { lte: new Date(+now - TTL * 1000) } },
      ],
    },
    data: { active: false, revokedAt: now, reason: IDLE },
  });
  if (changed.count) {
    const row = await t.bankSession.findUniqueOrThrow({ where: { id } });
    await t.deviceToken.deleteMany({ where: { sessionId: id } });
    await alertUser(
      t,
      row.userId,
      "SecurityAlert",
      "Session expired",
      "Signed out after 10 minutes of inactivity.",
    );
  }
  if (changed.count)
    await t.audit.create({
      data: {
        user: email,
        action: IDLE,
        detail: "10 minutes without activity",
      },
    });
}
export async function sweep() {
  const now = new Date();
  const rows = await db.bankSession.findMany({
    where: { active: true, expiresAt: { lte: now } },
    select: { id: true, user: { select: { email: true } } },
    take: 100,
  });
  for (const s of rows)
    await db.$transaction((t) => expire(t, s.id, s.user.email, now));
}
function timeout(path: string) {
  return new UnauthorizedException({
    success: false,
    statusCode: 401,
    error: "Unauthorized",
    code: "ERR_SESSION_TIMEOUT",
    reason: IDLE,
    message:
      "Your session has expired due to 10 minutes of inactivity. Please log in again to continue.",
    reauthenticationRequired: true,
    timestamp: new Date().toISOString(),
    path,
  });
}
export class SessionGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const http = ctx.switchToHttp(),
      req = http.getRequest(),
      res = http.getResponse();
    res.setHeader("Cache-Control", "private, no-store");
    const handler = ctx.getHandler().name;
    if (handler === "login" || handler === "register") return true;
    let claims: any;
    try {
      // Verify signature first. Check exp explicitly after locking so idle errors survive JWT expiration.
      claims = jwt.verify(
        req.headers.authorization.match(/^Bearer (\S+)$/)[1],
        { algorithms: ["HS256"], ignoreExpiration: true },
      );
      if (
        !claims.sid ||
        !Number.isFinite(claims.exp) ||
        !/^\d+$/.test(claims.sub)
      )
        throw Error();
    } catch {
      throw new UnauthorizedException();
    }
    const result = await db.$transaction(async (t) => {
      await t.$queryRaw`SELECT session_id FROM bank_sessions WHERE session_id=${claims.sid}::uuid FOR UPDATE`;
      const row = await t.bankSession.findUnique({
        where: { id: claims.sid },
        include: { user: true },
      });
      if (
        !row ||
        String(row.userId) !== claims.sub ||
        !row.user.isActive ||
        row.user.sessionVersion !== claims.v
      )
        throw new UnauthorizedException();
      const now = new Date();
      if (!row.active) {
        if (row.reason === IDLE) return null;
        throw new UnauthorizedException();
      }
      if (+row.expiresAt <= +now || +now - +row.lastActiveAt >= TTL * 1000) {
        await expire(t, row.id, row.user.email, now);
        return null;
      }
      if (Math.round(claims.exp * 1000) <= +now)
        throw new UnauthorizedException();
      const passive =
        handler === "inbox" || handler === "qr" || handler === "status";
      const logout = handler === "logout";
      if (logout) {
        await t.deviceToken.deleteMany({ where: { sessionId: row.id } });
        await t.bankSession.update({
          where: { id: row.id },
          data: { active: false, reason: "LOGOUT", revokedAt: now },
        });
        await t.audit.create({
          data: {
            user: row.user.email,
            action: "LOGOUT",
            detail: "Signed out",
          },
        });
      }
      const updated =
        passive || logout
          ? row
          : await t.bankSession.update({
              where: { id: row.id },
              data: { lastActiveAt: now, expiresAt: deadline(now) },
            });
      return {
        id: row.userId,
        renew: passive || logout ? null : issue(updated, claims.v),
        expiresAt: +updated.expiresAt,
      };
    });
    // Commit revocation before throwing the HTTP exception.
    if (!result) throw timeout(req.path);
    if (result.renew) res.setHeader("X-Access-Token", result.renew);
    req.sessionId = claims.sid;
    req.userId = result.id;
    req.sessionExpiresAt = result.expiresAt;
    return true;
  }
}
