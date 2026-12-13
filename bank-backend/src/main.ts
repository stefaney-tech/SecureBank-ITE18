import { StreamableFile } from "@nestjs/common";
import { money } from "./core";
import { creditView, apply, decide, draw, creditPayment } from "./credit";
import { alertUser, dispatch, reminders } from "./alerts";
import { pdf } from "./statement";
function normalize(b: any) {
  const kind = str(b.loanType ?? b.kind);
  return {
    ...b,
    amount: b.principal ?? b.amount,
    months: b.termMonths ?? b.months,
    kind: kind[0].toUpperCase() + kind.slice(1).toLowerCase(),
  };
}
async function unique(t: any, h: any, b: any) {
  const id = h.headers["idempotency-key"] || b.requestId;
  if (id)
    await t.operation.create({ data: { key: h.userId + "/" + str(id, 8) } });
}
import "reflect-metadata";
import { createHmac } from "node:crypto";

// Classroom-only display alias. Never reconstruct or store a payment credential.
function demoCardNumber(id: string, last: string) {
  check(/^\d{4}$/.test(last), "Missing card ending");
  const h = createHmac("sha256", process.env.JWT_SECRET!)
    .update("securebank/demo/display/v1/" + id)
    .digest();
  const base = "0000" + String(h.readUInt32BE(0) % 10000000).padStart(7, "0");
  // Intentionally fail the payment-card checksum.
  const candidate = base + "0" + last;
  const sum = [...candidate].reduce(
    (n, ch, i) =>
      n + (i % 2 ? Number(ch) : Number(ch) * 2 - (Number(ch) > 4 ? 9 : 0)),
    0,
  );
  return sum % 10 === 0 ? base + "1" + last : candidate;
}
import {
  Req,
  Controller,
  Get,
  Post,
  Patch,
  Module,
  Body,
  Param,
  Query,
  Headers,
  UnauthorizedException,
  ForbiddenException,
  ConflictException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { createSession, SessionGuard, sweep } from "./session";
import { hash, verify } from "argon2";
import helmet from "helmet";
import { db, check, day, open, quote, str } from "./core";
import { reserved } from "./core";
import { act, expireCash } from "./actions";
import { Prisma } from "@prisma/client";
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};
async function identity(t: any, req: any) {
  const a = await t.account.findFirst({
    where: { userId: req.userId },
    include: { user: true },
  });
  if (!a?.user.isActive) throw new UnauthorizedException();
  return a;
}
const audit = (t: any, user: string, action: string, detail: string) =>
  t.audit.create({ data: { user, action: action.toUpperCase(), detail } });
async function snapshot(t: any, a: any) {
  const u = a.user,
    admin = u.role === "ADMIN";
  const [first_name, ...rest] = u.fullName.split(" ");
  const entries = await t.ledgerEntry.findMany({
    where: admin ? {} : { accountId: a.id },
    include: {
      transaction: true,
      account: { include: { user: { select: { email: true } } } },
    },
    orderBy: { id: "desc" },
  });
  const transactions = entries.map((e: any) => ({
    id: String(e.id),
    actor: e.account.user?.email,
    reference: e.transaction.reference,
    loanId: e.transaction.loanId,
    created_at: e.createdAt,
    amount: (e.direction === "DEBIT" ? "-" : "") + e.amount.toFixed(2),
    type: e.transaction.txnType.toLowerCase(),
    description: e.transaction.description,
    status: "completed",
    source_account_id: e.transaction.fromAccountId,
    destination_account_id: e.transaction.toAccountId,
    balanceAfter: e.balanceAfter.toFixed(2),
  }));
  const loans = (
    await t.loan.findMany({
      where: { owner: u.id },
      orderBy: { created: "desc" },
    })
  ).map((l: any) => ({
    id: l.id,
    kind: l.kind,
    principalLeft: l.principalLeft,
    interestLeft: l.principalLeft ? l.remaining.minus(l.principalLeft) : null,
    overdue:
      l.status === "active" &&
      l.due &&
      l.due.toISOString().slice(0, 10) < day(),
    loan_amount: l.principal.toFixed(2),
    total_due: l.principal
      .add(l.principal.mul(l.rate).mul(l.months).div(1200))
      .toFixed(2),
    remaining_balance: l.remaining.toFixed(2),
    term_months: l.months,
    interest_rate: l.rate.toFixed(2),
    status: l.status,
    due: l.due,
  }));
  const cards = (await t.card.findMany({ where: { owner: u.id } })).map(
    (c: any) => ({
      ...c.details,
      cvv: undefined,
      expiry: undefined,
      cardNumber: "************" + c.details.cardNumber.slice(-4),
      fundingType: c.fundingType,
      id: c.id,
      spentToday:
        c.details.day === day() ? c.details.spentToday : { online: 0, atm: 0 },
    }),
  );
  const state: any = {
    credit: await creditView(t, a),
    user: {
      id: u.id,
      first_name,
      last_name: rest.join(" "),
      email: u.email,
      phone_number: u.phone,
      role: u.role,
      merchant: !!u.profile?.merchant,
    },
    account: {
      id: a.id,
      account_number: a.accountNumber,
      account_type: "savings",
      balance: a.balance.toFixed(2),
      status: a.status.toLowerCase(),
    },
    kyc: { status: u.profile?.status },
    transactions,
    cards,
    loans,
    loan: loans.find((x: any) => x.status === "active") ||
      loans.find((x: any) => x.status === "paid") || {
        status: "none",
        remaining_balance: 0,
        loan_amount: 0,
        interest_rate: 0,
        term_months: 0,
      },
    customers: [],
    pendingApprovals: [],
    kycSubmissions: [],
    auditLogs: [],
  };
  const hold = await reserved(t, u.id);
  state.account.reserved = hold.toFixed(2);
  const available = a.balance.minus(hold).minus(500);
  state.account.spendable = available.gt(0) ? available.toFixed(2) : "0.00";
  state.account.withdrawals = (
    await t.makerCheckerRequest.findMany({
      where: { makerId: u.id, actionType: "Withdrawal" },
      orderBy: { id: "desc" },
      take: 10,
    })
  ).map((r: any) => ({
    reference: "WDR-" + String(r.id).padStart(6, "0"),
    amount: r.payload.amount,
    channel: r.payload.channel,
    expiresAt: r.payload.expiresAt,
    reason: r.payload.reason,
    status:
      r.payload.outcome ||
      (Date.parse(r.payload.expiresAt) <= Date.now() ? "Expired" : "Pending"),
  }));
  state.deposits = (
    await t.makerCheckerRequest.findMany({
      where: {
        actionType: "Deposit",
        ...(admin ? { status: "PENDING" } : { makerId: u.id }),
      },
      include: { maker: { select: { fullName: true } } },
      orderBy: { id: "desc" },
      ...(admin ? {} : { take: 10 }),
    })
  ).map((r: any) => ({
    ...r.payload,
    id: String(r.id),
    reference: "DEP-" + r.id,
    status: r.status,
    name: r.maker.fullName,
    createdAt: r.createdAt,
  }));
  if (admin) {
    const all = await t.account.findMany({
      where: { user: { role: "CUSTOMER" } },
      include: { user: true },
      orderBy: { id: "asc" },
    });
    for (const c of all) {
      const p = c.user.profile;
      state.customers.push({
        id: c.userId,
        name: c.user.fullName,
        accountNumber: c.accountNumber,
        balance: c.balance.toFixed(2),
        status: c.status === "ACTIVE" ? "Active" : "Frozen",
        kycStatus: p?.status,
      });
      if (p?.status === "Pending")
        state.kycSubmissions.push({
          ...p,
          id: c.userId,
          applicantName: c.user.fullName,
          ageVerified: true,
        });
    }
    state.pendingApprovals = (
      await t.makerCheckerRequest.findMany({
        where: { status: "PENDING" },
        include: { maker: true },
      })
    )
      .filter(
        (r: any) =>
          r.actionType !== "Withdrawal" ||
          (r.payload.channel === "Over-the-counter" &&
            Date.parse(r.payload.expiresAt) > Date.now()),
      )
      .map((r: any) => ({
        reference: "WDR-" + String(r.id).padStart(6, "0"),
        accountNumber: r.payload.accountNumber,
        expiresAt: r.payload.expiresAt,
        id: r.id,
        type: r.actionType,
        amount: r.payload.amount,
        customerName: r.maker.fullName,
      }));
    state.auditLogs = (
      await t.audit.findMany({ orderBy: { id: "desc" }, take: 200 })
    ).map((r: any) => ({ ...r, status: "Success" }));
  }
  return state;
}
async function write(fn: (t: any) => Promise<any>) {
  try {
    return await db.$transaction(
      async (t) => {
        await t.$executeRawUnsafe(
          "LOCK TABLE accounts IN SHARE ROW EXCLUSIVE MODE",
        );
        await expireCash(t);
        return fn(t);
      },
      { timeout: 15000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      throw new ConflictException(
        "Duplicate record, pending application or already processed request",
      );
    throw e;
  }
}
@Controller("api")
class Api {
  @Get("v1/notifications") async inbox(@Req() h: any, @Query() q: any) {
    const page = Number(q.page || 1),
      limit = Number(q.limit || 10);
    check(
      Number.isInteger(page) &&
        page > 0 &&
        page <= 100000 &&
        Number.isInteger(limit) &&
        limit > 0 &&
        limit <= 50,
    );
    const where = { userId: h.userId };
    const [data, totalRecords, unreadCount] = await db.$transaction([
      db.notification.findMany({
        where,
        orderBy: { id: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          body: true,
          referenceId: true,
          category: true,
          isRead: true,
          createdAt: true,
        },
      }),
      db.notification.count({ where }),
      db.notification.count({ where: { ...where, isRead: false } }),
    ]);
    return {
      ok: true,
      data,
      meta: {
        page,
        limit,
        totalRecords,
        totalPages: Math.ceil(totalRecords / limit),
        unreadCount,
      },
    };
  }
  @Patch(["v1/notifications/:id/read", "v1/notifications/read-all"]) async mark(
    @Req() h: any,
    @Param("id") id?: string,
  ) {
    if (id) check(/^\d{1,9}$/.test(id));
    const where = { userId: h.userId };
    await db.notification.updateMany({
      where: { ...where, ...(id ? { id: Number(id) } : {}) },
      data: { isRead: true },
    });
    return {
      ok: true,
      unreadCount: await db.notification.count({
        where: { ...where, isRead: false },
      }),
    };
  }
  @Post("v1/notifications/device-token") async device(
    @Req() h: any,
    @Body() b: any,
  ) {
    const token = str(b.deviceToken, 20, 4096),
      platform = str(b.platform);
    check(["WEB", "ANDROID", "IOS"].includes(platform));
    const data = { platform, sessionId: h.sessionId, userId: h.userId };
    await db.$transaction(async (t) => {
      await t.deviceToken.deleteMany({ where: { sessionId: h.sessionId } });
      await t.deviceToken.create({ data: { ...data, token } });
    });
    return { ok: true };
  }
  @Get(["v1/credit/account", "v1/credit/application"]) async overview(
    @Req() h: any,
  ) {
    return { ok: true, ...(await creditView(db, await identity(db, h))) };
  }
  @Get(["v1/loans/:id", "v1/loans/:id/statements"]) async statement(
    @Req() h: any,
    @Param("id") id: string,
    @Query("format") format: string,
  ) {
    const a = await identity(db, h);
    const s = await db.$transaction(
      async (t) => {
        const l = await t.loan.findFirst({
          where: { owner: h.userId, id },
          include: { installments: { orderBy: { number: "asc" } } },
        });
        check(l, "Loan not found");
        const payments = await t.transaction.findMany({
          where: {
            loanId: id,
            fromAccountId: a.id,
            txnType: "LOAN_REPAYMENT",
            status: "POSTED",
          },
          select: { amount: true, reference: true, createdAt: true },
          orderBy: { id: "asc" },
        });
        return {
          ...l,
          name: a.user.fullName,
          generatedAt: new Date().toISOString(),
          payments,
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
    return format === "pdf"
      ? new StreamableFile(pdf(s), {
          type: "application/pdf",
          disposition: 'attachment; filename="statement.pdf"',
        })
      : { ok: true, data: s };
  }
  @Post("cards/:id/details") async reveal(
    @Req() h: any,
    @Param("id") id: string,
    @Body() b: any,
  ) {
    const a = await identity(db, h);
    check(
      a.status === "ACTIVE" &&
        a.user.profile?.status === "Verified" &&
        typeof b.password === "string" &&
        (await verify(a.user.passwordHash, b.password)),
      "Check password and account status",
    );
    const c = await db.card.findFirst({ where: { id, owner: h.userId } });
    check(c, "Unknown card");
    await audit(
      db,
      a.user.email,
      "CARD_DETAILS",
      "Verified demo card detail access",
    );
    const details = c.details as any;
    return {
      ok: true,
      expiry: details.expiry,
      cardNumber: demoCardNumber(c.id, details.cardNumber.slice(-4)),
    };
  }
  @Get("cards/:id/details") async detail(
    @Req() h: any,
    @Param("id") id: string,
  ) {
    const c = await db.card.findFirst({ where: { owner: h.userId, id } });
    check(c);
    const d: any = c.details;
    return {
      ok: true,
      data: {
        lastFour: d.cardNumber.slice(-4),

        fundingType: c.fundingType,
        status: d.status,
      },
    };
  }
  @Patch("cards/:id/:op") cardOp(
    @Req() h: any,
    @Param() p: any,
    @Body() b: any,
  ) {
    check(["activate", "freeze", "limits", "pay"].includes(p.op));
    if (p.op === "freeze") check(typeof b.frozen === "boolean");
    return this.run(h, {
      ...b,
      admin: false,
      cardId: p.id,
      action: p.op === "freeze" ? "toggle" : p.op,
      dailyOnlineLimit: b.onlineLimit ?? b.dailyOnlineLimit,
      dailyAtmLimit: b.atmLimit ?? b.dailyAtmLimit,
    });
  }
  @Post("cards/issue") issueDebit(@Req() h: any, @Body() b: any) {
    return this.run(h, {
      ...b,
      admin: false,
      action: "issue",
      label: b.nickname ?? b.label,
      type:
        b.cardType === "VIRTUAL"
          ? "Virtual"
          : b.cardType === "PHYSICAL"
            ? "Physical"
            : b.type,
      dailyOnlineLimit: b.onlineLimit ?? b.dailyOnlineLimit ?? 50000,
      dailyAtmLimit: b.atmLimit ?? b.dailyAtmLimit ?? 20000,
    });
  }
  @Patch("v1/admin/credit/:id/decision") decision(
    @Req() h: any,
    @Param("id") id: string,
    @Body() b: any,
  ) {
    return this.finance(h, "decision", b, id);
  }
  @Post("v1/credit/apply") application(@Req() h: any, @Body() b: any) {
    return this.finance(h, "apply", b);
  }
  @Post("v1/credit/repay") cardRepay(@Req() h: any, @Body() b: any) {
    return this.finance(h, "cardRepay", b);
  }
  @Post("v1/loans/drawdown") drawdown(@Req() h: any, @Body() b: any) {
    return this.finance(h, "draw", b);
  }
  @Post("v1/loans/:id/repay") payment(
    @Req() h: any,
    @Param("id") id: string,
    @Body() b: any,
  ) {
    return this.run(h, {
      action: "repay",
      amount: b.amount,
      loanId: id,
      requestId: b.requestId,
    });
  }
  finance(h: any, op: string, b: any, id = "") {
    return write(async (t) => {
      const a = await identity(t, h);
      await unique(t, h, b);
      const data =
        op === "decision"
          ? await decide(t, a, id, b)
          : op === "apply"
            ? await apply(t, a, b)
            : op === "draw"
              ? await draw(t, a, normalize(b))
              : await creditPayment(t, a, money(b.amount));
      await audit(
        t,
        a.user.email,
        "CREDIT_" + op,
        [id, data.id, data.reference, b.decision, b.amount]
          .filter(Boolean)
          .join(" "),
      );
      return { ok: true, data, state: await snapshot(t, await identity(t, h)) };
    });
  }

  @Post("auth/login") async login(@Body() b: any) {
    const email = str(b.email).toLowerCase();
    const u = await db.user.findUnique({ where: { email } });
    if (
      !u?.isActive ||
      typeof b.password !== "string" ||
      !(await verify(u.passwordHash, b.password))
    )
      throw new UnauthorizedException("Invalid email or password");
    await audit(db, email, "AUTH_LOGIN", "Signed in");
    const device =
      typeof b.deviceId === "string" && /^[a-f0-9-]{36}$/.test(b.deviceId)
        ? b.deviceId
        : crypto.randomUUID();
    const known = await db.operation.createMany({
      data: [{ key: "login/" + u.id + "/" + device }],
      skipDuplicates: true,
    });
    if (known.count)
      await alertUser(
        db,
        u.id,
        "SecurityAlert",
        "New browser sign-in",
        "If this was not you, contact the administrator.",
        undefined,
        true,
      );
    return {
      ok: true,
      accessToken: await createSession(db, u.id, u.sessionVersion),
      role: u.role,
    };
  }
  @Post("auth/register") async register(@Body() b: any) {
    const email = str(b.email).toLowerCase(),
      fullName = str(b.fullName, 2),
      phone = str(b.phone),
      dob = str(b.dob);
    check(
      /^\S+@\S+\.\S+$/.test(email) && /^(?:0|\+63)9\d{9}$/.test(phone),
      "Check email and Philippine phone number",
    );
    check(
      typeof b.password === "string" &&
        /^(?=.*[A-Z])(?=.*\d).{8,128}$/.test(b.password),
      "Check password requirements",
    );
    const date = new Date(dob);
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
        Number.isFinite(+date) &&
        date.toISOString().slice(0, 10) === dob &&
        Number(day().replaceAll("-", "")) - Number(dob.replaceAll("-", "")) >=
          180000,
      "Must be at least 18",
    );
    check(
      b.policyAccepted === true &&
        b.maintainingBalanceAck === true &&
        b.personalUseAck === true &&
        [
          "National ID",
          "Driver's License",
          "Passport",
          "Student/UMID",
        ].includes(b.idType),
      "Check ID and policy acknowledgments",
    );
    const profile = {
      dob,
      idType: b.idType,
      idNumber: str(b.idNumber, 4),
      status: "Pending",
      policyAccepted: true,
      maintainingBalanceAck: true,
      personalUseAck: true,
      submittedAt: new Date().toISOString(),
    };
    const passwordHash = await hash(b.password);
    return write(async (t) => {
      const a = await open(t, {
        email,
        fullName,
        phone,
        passwordHash,
        profile,
      });
      await audit(t, email, "KYC_SUBMITTED", "Awaiting verification");
      return {
        ok: true,
        accessToken: await createSession(t, a.userId, 0),
      };
    });
  }
  @Get(["account", "transactions", "cards", "loans", "v1/loans", "admin"])
  async read(@Req() h: any) {
    return db.$transaction(
      async (t) => ({ ok: true, ...(await snapshot(t, await identity(t, h))) }),
      { isolationLevel: "RepeatableRead" },
    );
  }
  @Post("auth/logout") logout() {
    return { ok: true };
  }
  @Get("auth/status") status(@Req() req: any) {
    return { ok: true, expiresAt: req.sessionExpiresAt };
  }
  @Post("auth/activity") activity(@Req() req: any) {
    return { ok: true, expiresAt: req.sessionExpiresAt };
  }
  @Get("qr/status") async qr(@Req() h: any, @Query("reqId") reqId: string) {
    const a = await identity(db, h);
    const p = await db.transaction.findFirst({
      where: { reqId: str(reqId), toAccountId: a.id },
      include: { fromAccount: { include: { user: true } } },
    });
    return {
      ok: true,
      settled: !!p,
      payment: p
        ? { amount: p.amount, senderName: p.fromAccount?.user?.fullName }
        : null,
    };
  }
  @Post(["loans/calculate", "v1/loans/calculate"]) async calculate(
    @Req() h: any,
    @Body() b: any,
  ) {
    await identity(db, h);
    return { ok: true, ...quote(normalize(b)) };
  }
  @Post(["transactions", "cards", "admin/action", "loans/apply", "loans/repay"])
  async change(@Req() h: any, @Body() b: any) {
    const path = h.path.slice(5);
    const fixed: Record<string, string> = {
      cards: "issue",
      "loans/apply": "apply",
      "loans/repay": "repay",
    };
    check(
      Object.hasOwn(fixed, path) ||
        ["transactions", "admin/action"].includes(path),
    );
    const action = fixed[path] || str(b.action);
    if (path === "transactions")
      check(
        [
          "withdraw",
          "cancel_cash",
          "redeem_cash",
          "deposit",
          "daily_interest",
          "transfer",
          "qr_payment",
          "pay_bill",
          "buy_load",
        ].includes(action),
      );
    return this.run(h, { ...b, action, admin: path === "admin/action" });
  }
  @Patch("cards/:id") update(
    @Req() h: any,
    @Param("id") id: string,
    @Body() b: any,
  ) {
    check(["toggle", "activate", "limits", "pay"].includes(b.action));
    return this.run(h, { ...b, cardId: id, admin: false });
  }
  run(h: any, b: any) {
    return write(async (t) => {
      const a = await identity(t, h);
      if (b.admin && a.user.role !== "ADMIN") throw new ForbiddenException();
      check(b.action !== "apply", "Use the credit application first");
      await unique(t, h, b);
      const result = await act(t, a, b);
      await audit(
        t,
        a.user.email,
        "ok" in result && result.ok === false
          ? "WITHDRAWAL_CODE_FAILED"
          : b.action,
        [b.id, b.decision, b.amount, result.reference]
          .filter(Boolean)
          .join(" ") || "Completed",
      );
      return {
        ok: true,
        ...result,
        ...(b.action === "logout"
          ? {}
          : { state: await snapshot(t, await identity(t, h)) }),
      };
    });
  }
}
@Module({ controllers: [Api] })
class App {}
async function start() {
  const app = await NestFactory.create(App);
  app.use(helmet());
  app.useGlobalGuards(new SessionGuard());
  setInterval(
    () => sweep().catch(() => console.error("Session cleanup failed")),
    15000,
  ).unref();
  await db.$connect();
  let last = "",
    busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const today = day();
      if (last !== today && new Date().getUTCHours() < 16) {
        await reminders(db, today);
        last = today;
      }
      await dispatch(db);
    } catch {
      console.error("Notification worker failed");
    } finally {
      busy = false;
    }
  }
  void tick();
  setInterval(tick, 30000).unref();
  await app.listen(Number(process.env.PORT || 5000), "127.0.0.1");
}
start();
