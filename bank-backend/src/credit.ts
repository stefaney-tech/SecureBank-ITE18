import {
  check,
  day,
  D,
  card,
  money,
  nextMonth,
  post,
  quote,
  str,
} from "./core";
import { alertUser } from "./alerts";
import { randomUUID } from "node:crypto";
import { ForbiddenException } from "@nestjs/common";
export async function facility(t: any, userId: bigint) {
  const f = await t.creditAccount.findUnique({ where: { userId } });
  if (!f) return null;
  const loans = await t.loan.aggregate({
    where: { creditAccountId: f.id },
    _sum: { principalLeft: true },
  });
  const loanOutstanding = loans._sum.principalLeft || new D(0);
  return {
    ...f,
    loanOutstanding,
    availableCredit: f.creditLimit
      .minus(loanOutstanding)
      .minus(f.cardOutstanding),
  };
}
export async function creditView(t: any, a: any) {
  if (a.user.role === "ADMIN")
    return {
      reviews: await t.creditApplication.findMany({
        where: { status: "PENDING" },
        include: { user: { select: { fullName: true } } },
      }),
    };
  const application = await t.creditApplication.findFirst({
    where: { userId: a.userId },
    orderBy: { createdAt: "desc" },
  });
  return { application, facility: await facility(t, a.userId), reviews: [] };
}
export function eligible(a: any) {
  check(
    a?.status === "ACTIVE" &&
      a.user?.isActive &&
      a.user.role === "CUSTOMER" &&
      a.user.profile?.status === "Verified",
    "An active, verified customer account is required",
  );
}
export async function primary(t: any, a: any) {
  if (
    !(await t.card.findFirst({
      where: { owner: a.userId, fundingType: "DEBIT" },
    }))
  ) {
    const c = await t.card.create({
      data: {
        owner: a.userId,
        accountId: a.id,
        details: card({
          type: "Virtual",
          label: "Primary Virtual Debit Card",
          dailyOnlineLimit: 50000,
          dailyAtmLimit: 0,
        }),
      },
    });
    await alertUser(
      t,
      a.userId,
      "CardStateChanged",
      "Debit card issued",
      "Virtual debit card ending " +
        c.details.cardNumber.slice(-4) +
        " is active.",
    );
  }
}
export async function apply(t: any, a: any, b: any) {
  eligible(a);
  check(b.termsAccepted === true, "Accept the credit terms");
  check(!(await facility(t, a.userId)), "Credit facility already exists");
  const requestedLimit = money(b.requestedCreditLimit),
    income = money(b.monthlyIncome);
  const today = day(),
    tenure = Math.max(
      0,
      Math.floor(
        (+new Date(today) -
          +new Date(
            new Date(+a.createdAt + 28800000).toISOString().slice(0, 10),
          )) /
          86400000,
      ),
    );
  const days = Math.min(30, tenure + 1);
  const start = new Date(+new Date(today) - (days - 1) * 86400000 - 28800000);
  const entries = await t.ledgerEntry.findMany({
    where: { accountId: a.id, createdAt: { gte: start } },
    orderBy: { id: "asc" },
  });
  let balance =
    (
      await t.ledgerEntry.findFirst({
        where: { accountId: a.id, createdAt: { lt: start } },
        orderBy: { id: "desc" },
      })
    )?.balanceAfter || new D(0);
  let sum = new D(0),
    j = 0;
  for (let i = 1; i <= days; i++) {
    while (j < entries.length && +entries[j].createdAt < +start + i * 86400000)
      balance = entries[j++].balanceAfter;
    sum = sum.add(balance);
  }
  const adb = sum.div(days).toDecimalPlaces(2);
  // Classroom policy only. Include today's provisional close for newly opened accounts.
  const riskTier =
    tenure >= 30 && entries.length >= 5 && adb.gte(5000)
      ? "LOW"
      : adb.gte(500) && entries.length
        ? "MODERATE"
        : "HIGH";
  const recommendedLimit = D.min(
    requestedLimit,
    income.mul(riskTier === "LOW" ? 2 : riskTier === "MODERATE" ? 1 : 0),
    adb.mul(3),
    100000,
  ).toDecimalPlaces(2);
  const r = await t.creditApplication.create({
    data: {
      userId: a.userId,
      accountId: a.id,
      requestedLimit,
      riskTier,
      recommendedLimit,
      assessment: {
        income: income.toFixed(2),
        employment: str(b.employmentStatus),
        purpose: str(b.purpose),
        adb: adb.toFixed(2),
        days,
        tenure,
        transactions: entries.length,
        acceptedAt: new Date().toISOString(),
      },
    },
  });
  await alertUser(
    t,
    a.userId,
    "CreditStatusUpdated",
    "Application received",
    "Your request is awaiting review.",
    r.id + "-submitted",
  );
  return r;
}
export async function decide(t: any, a: any, id: string, b: any) {
  if (a.user.role !== "ADMIN") throw new ForbiddenException();
  const r = await t.creditApplication.findUnique({
    where: { id },
    include: { account: { include: { user: true } } },
  });
  check(
    r?.status === "PENDING" &&
      r.userId !== a.userId &&
      ["APPROVED", "REJECTED"].includes(b.decision),
    "Invalid or already reviewed application",
  );
  const yes = b.decision === "APPROVED",
    limit = yes ? money(b.approvedCreditLimit) : null;
  if (limit) {
    eligible(r.account);
    check(
      limit.lte(r.recommendedLimit) && limit.gte(100),
      "Choose ₱100 up to the recommended limit",
    );
  }
  const updated = await t.creditApplication.update({
    where: { id },
    data: {
      status: b.decision,
      reviewedAt: new Date(),
      reviewedBy: a.userId,
      approvedLimit: limit,
    },
  });
  if (limit) {
    const f = await t.creditAccount.create({
      data: { userId: r.userId, applicationId: id, creditLimit: limit },
    });
    const details = card({
      type: "Virtual",
      label: "Virtual Credit Card",
      dailyOnlineLimit: D.min(50000, limit).toFixed(2),
      dailyAtmLimit: 0,
    });
    await t.card.create({
      data: {
        owner: r.userId,
        fundingType: "CREDIT",
        creditAccountId: f.id,
        details,
      },
    });
    await alertUser(
      t,
      r.userId,
      "CardStateChanged",
      "Credit card issued",
      "Virtual credit card ending " +
        details.cardNumber.slice(-4) +
        " is available.",
    );
  }
  await alertUser(
    t,
    r.userId,
    "CreditStatusUpdated",
    limit ? "Credit approved" : "Application declined",
    limit
      ? "Approved limit ₱" + limit.toFixed(2)
      : "Your application was declined.",
    id,
  );
  return updated;
}
export function schedule(q: any) {
  let p = q.principal,
    i = q.total.minus(p),
    due = nextMonth();
  const rows = [];
  for (let n = 1; n <= q.months; n++) {
    const interest =
      n === q.months
        ? i
        : q.total.minus(q.principal).div(q.months).toDecimalPlaces(2);
    const principal = n === q.months ? p : new D(q.monthly).minus(interest);
    rows.push({ number: n, principal, interest, due });
    p = p.minus(principal);
    i = i.minus(interest);
    due = nextMonth(due);
  }
  return rows;
}
export async function draw(t: any, a: any, b: any) {
  eligible(a);
  const f = await facility(t, a.userId),
    q = quote(b);
  check(
    b.termsAccepted === true &&
      f?.status === "ACTIVE" &&
      f.availableCredit.gte(q.principal),
    "Confirm terms and check available credit",
  );
  const rows = schedule(q);
  const l = await t.loan.create({
    data: {
      owner: a.userId,
      creditAccountId: f.id,
      disbursementAccountId: a.id,
      kind: q.kind,
      principal: q.principal,
      principalLeft: q.principal,
      remaining: q.total,
      months: q.months,
      rate: q.rate,
      status: "active",
      due: rows[0].due,
      installments: { create: rows },
    },
  });
  await post(
    t,
    "LOAN_DISBURSEMENT",
    q.principal,
    null,
    a,
    q.kind + " loan disbursement",
    { loanId: l.id },
  );
  return l;
}
export async function repay(t: any, a: any, l: any, amount: any) {
  const rows = await t.installment.findMany({
    where: { loanId: l.id, settled: false },
    orderBy: { number: "asc" },
  });
  let left = amount,
    principal = new D(0);
  for (const r of rows) {
    if (left.isZero()) break;
    const total = r.principal.add(r.interest),
      part = D.min(left, total.minus(r.paid)),
      paid = r.paid.add(part);
    principal = principal.add(
      part.minus(D.min(part, D.max(0, r.interest.minus(r.paid)))),
    );
    await t.installment.update({
      where: { id: r.id },
      data: { paid, settled: paid.eq(total) },
    });
    left = left.minus(part);
  }
  check(left.isZero(), "Schedule mismatch");
  const next = await t.installment.findFirst({
    where: { loanId: l.id, settled: false },
    orderBy: { number: "asc" },
  });
  const remaining = l.remaining.minus(amount);
  await t.loan.update({
    where: { id: l.id },
    data: {
      remaining,
      principalLeft: l.principalLeft.minus(principal),
      status: next ? "active" : "paid",
      due: next?.due || null,
    },
  });
  const reference = await post(
    t,
    "LOAN_REPAYMENT",
    amount,
    a,
    null,
    l.kind + " loan payment",
    { loanId: l.id },
  );
  return {
    reference,
    principalPaid: principal,
    interestPaid: amount.minus(principal),
    remaining,
  };
}
export async function creditPayment(
  t: any,
  a: any,
  amount: any,
  charge = false,
) {
  eligible(a);
  const f = await facility(t, a.userId);
  check(
    f &&
      (charge
        ? f.status === "ACTIVE" && f.availableCredit.gte(amount)
        : f.cardOutstanding.gte(amount)),
    "Check available credit or outstanding card balance",
  );
  const reference = charge
    ? randomUUID()
    : await post(
        t,
        "CREDIT_REPAYMENT",
        amount,
        a,
        null,
        "Credit card repayment",
      );
  await t.creditAccount.update({
    where: { id: f.id },
    data: {
      cardOutstanding: charge ? { increment: amount } : { decrement: amount },
    },
  });
  await t.creditEntry.create({
    data: {
      creditAccountId: f.id,
      reference,
      kind: charge ? "PURCHASE" : "PAYMENT",
      amount,
    },
  });
  if (charge)
    await alertUser(
      t,
      a.userId,
      "TransactionCompleted",
      "Credit card purchase",
      "₱" + amount.toFixed(2) + " charged to your credit line.",
      reference,
      amount.gte(50000),
    );
  return { reference };
}
