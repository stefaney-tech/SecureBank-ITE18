import { randomUUID } from "node:crypto";
// A notification doubles as the durable outbox row. No network I/O during posting.
export async function alertUser(
  t: any,
  userId: bigint,
  eventType: string,
  title: string,
  body: string,
  referenceId: string = randomUUID(),
  highRisk = false,
) {
  if (!userId) return;
  const category =
    eventType === "TransactionCompleted"
      ? "TRANSACTION"
      : ["CreditStatusUpdated", "LoanPaymentDue"].includes(eventType)
        ? "PROMO_CREDIT"
        : "SECURITY";
  const eventId = [userId, eventType, referenceId].join("/");
  await t.notification.upsert({
    where: { eventId },
    update: {},
    create: {
      eventId,
      userId,
      eventType,
      category,
      title,
      body,
      referenceId,
      highRisk,
    },
  });
}
export async function reminders(db: any, today: string) {
  const d = new Date(today);
  for (const offset of [3, 0, -1]) {
    const due = new Date(+d + offset * 86400000);
    const rows = await db.installment.findMany({
      where: { due, settled: false },
      include: { loan: true },
    });
    for (const i of rows) {
      const left = i.principal.add(i.interest).minus(i.paid);
      await alertUser(
        db,
        i.loan.owner,
        "LoanPaymentDue",
        offset === 3
          ? "Payment in three days"
          : offset === 0
            ? "Payment due today"
            : "Payment overdue",
        "₱" +
          left.toFixed(2) +
          " due " +
          due.toISOString().slice(0, 10) +
          " • " +
          i.loan.kind +
          " loan",
        "INST-" + i.id + "-" + today,
      );
    }
  }
}
// Optional HTTPS relay handles provider credentials and deduplicates by eventId.
export async function dispatch(db: any) {
  const url = process.env.ALERT_RELAY_URL,
    key = process.env.ALERT_RELAY_KEY;
  if (!url?.startsWith("https://") || !key) return;
  const rows = await db.notification.findMany({
    where: { delivery: "PENDING", retryAt: { lte: new Date() } },
    orderBy: { id: "asc" },
    take: 20,
  });
  for (const n of rows) {
    const claim = await db.notification.updateMany({
      where: { id: n.id, delivery: "PENDING", retryAt: { lte: new Date() } },
      data: { retryAt: new Date(Date.now() + 60000) },
    });
    if (!claim.count) continue;
    try {
      const devices = await db.deviceToken.findMany({
        where: { userId: n.userId },
        select: { token: true, platform: true },
      });
      const user = n.highRisk
        ? await db.user.findUnique({
            where: { id: n.userId },
            select: { email: true, phone: true },
          })
        : undefined;
      const res = await fetch(url, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
        headers: {
          authorization: "Bearer " + key,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          eventId: n.eventId,
          title: n.title,
          body: n.body,
          reference: n.referenceId,
          createdAt: n.createdAt,
          devices,
          user,
        }),
      });
      if (!res.ok) throw Error();
      await db.notification.update({
        where: { id: n.id },
        data: { delivery: "SENT" },
      });
    } catch {
      await db.notification.update({
        where: { id: n.id },
        data: {
          attempts: { increment: 1 },
          delivery: n.attempts >= 4 ? "FAILED" : "PENDING",
          retryAt: new Date(Date.now() + 60000 * 2 ** n.attempts),
        },
      });
    }
  }
}
