import { alertUser } from "./alerts";
import { BadRequestException } from "@nestjs/common";
import { Prisma, PrismaClient } from "@prisma/client";
import { randomInt } from "node:crypto";
export const db = new PrismaClient();
export const D = Prisma.Decimal;
export function check(ok: unknown, msg = "Invalid request"): asserts ok {
  if (!ok) throw new BadRequestException(msg);
}
export function str(x: any, min = 1, max = 120) {
  check(
    typeof x === "string" && x.trim().length >= min && x.length <= max,
    "Please check the required fields",
  );
  return x.trim();
}
export function money(x: any, zero = false) {
  check(
    /^\d{1,10}(\.\d{1,2})?$/.test(String(x)) &&
      ["string", "number"].includes(typeof x) &&
      (zero || Number(x) > 0),
    "Enter a valid amount with up to two decimal places",
  );
  return new D(x);
}
export const day = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 10);
export const nextMonth = (date = new Date(day())) =>
  new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      Math.min(28, date.getUTCDate()),
    ),
  );
export const card = (b: any) => ({
  type: b.type,
  label: b.label ? str(b.label, 1, 60) : b.type + " Debit Card",
  status: b.type === "Virtual" ? "Active" : "Pending Activation",
  cardNumber: "************" + String(randomInt(10000)).padStart(4, "0"),

  expiry: "12/30",
  dailyOnlineLimit: +money(b.dailyOnlineLimit, true),
  dailyAtmLimit: b.type === "Virtual" ? 0 : +money(b.dailyAtmLimit, true),
  spentToday: { online: 0, atm: 0 },
  day: day(),
});
export async function open(
  t: any,
  data: any,
  accountNumber = "PH-" +
    randomInt(1000, 10000) +
    "-" +
    randomInt(1000, 10000) +
    "-" +
    randomInt(10, 100),
) {
  const product = await t.accountProducts.upsert({
    where: { productCode: "SAVE" },
    update: {},
    create: {
      productCode: "SAVE",
      productName: "Savings",
      category: "DEPOSIT",
      interestRate: 0.04,
      minimumBalance: 500,
    },
  });
  const u = await t.user.create({ data });
  const a = await t.account.create({
    data: {
      accountNumber,
      userId: u.id,
      productId: product.id,
      accountCategory: "DEPOSIT",
    },
  });
  if (data.profile?.status === "Verified" && data.role !== "ADMIN")
    await t.card.create({
      data: {
        owner: u.id,
        accountId: a.id,
        details: card({
          type: "Virtual",
          label: "Primary Virtual Debit Card",
          dailyOnlineLimit: 50000,
          dailyAtmLimit: 20000,
        }),
      },
    });
  return a;
}
export function quote(b: any) {
  const principal = money(b.amount),
    months = Number(b.months),
    kind = str(b.kind);
  check(
    ["Personal", "Auto", "Home"].includes(kind) &&
      [6, 12, 24, 36, 60].includes(months),
  );
  check(principal.gte(100), "Minimum demo loan is ₱100");
  const rate = 5.5;
  const total = principal
    .mul(rate)
    .mul(months)
    .div(1200)
    .add(principal)
    .toDecimalPlaces(2);
  return {
    principal,
    months,
    kind,
    rate,
    total,
    monthly: total.div(months).toFixed(2),
  };
}
// Each posting runs inside the same database transaction as the operation that requested it.
export async function post(
  t: any,
  type: string,
  amount: Prisma.Decimal,
  from: any,
  to: any,
  description: string,
  extra: any = {},
) {
  check(
    amount.gt(0) && (!from || !to || from.id !== to.id),
    "Invalid amount or destination",
  );
  for (const a of [from, to].filter(Boolean))
    check(a.status === "ACTIVE", "Account is frozen or closed");
  const txn = await t.transaction.create({
    data: {
      txnType: type,
      status: "POSTED",
      amount,
      fromAccountId: from?.id,
      toAccountId: to?.id,
      description,
      ...extra,
    },
  });
  for (const a of [from, to].filter(Boolean)) {
    const debit = a === from;
    const updated = await t.account.update({
      where: { id: a.id },
      data: { balance: debit ? { decrement: amount } : { increment: amount } },
    });
    if (debit)
      check(
        updated.balance.minus(await reserved(t, a.userId)).gte(500),
        "Keep ₱500 plus any reserved withdrawal funds in savings",
      );
    await alertUser(
      t,
      a.userId,
      "TransactionCompleted",
      type.replaceAll("_", " ").toLowerCase() +
        " • " +
        (debit ? "Debit" : "Credit"),
      "₱" +
        amount.toFixed(2) +
        (debit ? " debited from " : " credited to ") +
        "****" +
        a.accountNumber.replaceAll("-", "").slice(-4) +
        " • " +
        day(),
      txn.reference,
      amount.gte(50000),
    );
    await t.ledgerEntry.create({
      data: {
        transactionId: txn.id,
        accountId: a.id,
        direction: debit ? "DEBIT" : "CREDIT",
        amount,
        balanceAfter: updated.balance,
      },
    });
  }
  return txn.reference;
}

// A hold reduces spendable funds without posting a debit.
export async function reserved(t: any, userId: bigint) {
  const rows = await t.makerCheckerRequest.findMany({
    where: { makerId: userId, actionType: "Withdrawal", status: "PENDING" },
  });
  return rows.reduce(
    (sum: Prisma.Decimal, r: any) =>
      Date.parse(r.payload.expiresAt) > Date.now()
        ? sum.add(r.payload.amount)
        : sum,
    new D(0),
  );
}
