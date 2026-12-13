import assert from "node:assert/strict";
import {
  schedule,
  repay,
  facility,
  draw,
  decide,
  apply,
  creditPayment,
} from "./dist/credit.js";
import { D, quote, card } from "./dist/core.js";
import { pdf } from "./dist/statement.js";
import { reminders } from "./dist/alerts.js";
for (const amount of [100, 199.99, 20000, 50000, 99999.98]) {
  for (const months of [6, 12, 24, 36, 60]) {
    const q = quote({ amount, months, kind: "Personal" }),
      rows = schedule(q);
    assert.equal(rows.length, months);
    assert(rows.reduce((a, r) => a.add(r.principal), new D(0)).eq(amount));
    assert(
      rows
        .reduce((a, r) => a.add(r.interest).add(r.principal), new D(0))
        .eq(q.total),
    );
  }
}
const c = card({
  type: "Virtual",
  dailyOnlineLimit: 50000,
  dailyAtmLimit: 20000,
});
assert(
  !c.cvv && c.cardNumber.startsWith("************") && c.dailyAtmLimit === 0,
);
const a = {
  id: 1n,
  userId: 1n,
  accountNumber: "PH-1234-1234-56",
  user: { isActive: true, role: "CUSTOMER", profile: { status: "Verified" } },
  status: "ACTIVE",
  balance: new D(20000),
  createdAt: new Date(),
};
let f,
  l,
  app,
  issued,
  rows = [];
const events = new Set();
const t = {
  notification: { upsert: ({ create }) => events.add(create.eventId) },
  creditApplication: {
    create: ({ data }) =>
      (app = { ...data, id: "app", status: "PENDING", account: a }),
    findUnique: () => app,
    update: ({ data }) => Object.assign(app, data),
  },
  creditAccount: {
    findUnique: () => f,
    create: ({ data }) =>
      (f = {
        ...data,
        id: "line",
        status: "ACTIVE",
        cardOutstanding: new D(0),
      }),
    update: ({ data }) => {
      const v = data.cardOutstanding;
      f.cardOutstanding = f.cardOutstanding.add(
        v.increment || v.decrement.neg(),
      );
    },
  },
  creditEntry: { create: () => {} },
  card: { create: ({ data }) => (issued = data) },
  loan: {
    aggregate: () => ({ _sum: { principalLeft: l?.principalLeft } }),
    create: ({ data }) => {
      rows = data.installments.create.map((r, i) => ({
        ...r,
        id: i,
        paid: new D(0),
      }));
      return (l = { ...data, id: "loan" });
    },
    update: ({ data }) => Object.assign(l, data),
  },
  installment: {
    findMany: ({ where }) =>
      rows
        .filter((i) => !i.settled && (!where.due || +where.due === +i.due))
        .map((i) => ({ ...i, loan: l })),
    update: ({ where, data }) => Object.assign(rows[where.id], data),
    findFirst: () => rows.find((i) => !i.settled),
  },
  transaction: { create: () => ({ id: 1, reference: crypto.randomUUID() }) },
  account: {
    update: ({ data }) => {
      a.balance = a.balance.add(
        data.balance.increment || data.balance.decrement.neg(),
      );
      return a;
    },
  },
  ledgerEntry: {
    create: () => {},
    findMany: () => [{ balanceAfter: a.balance, createdAt: new Date() }],
    findFirst: () => null,
  },
  makerCheckerRequest: { findMany: () => [] },
};
const draft = {
  kind: "Personal",
  months: 12,
  amount: 20000,
  termsAccepted: true,
};
await assert.rejects(draw(t, a, draft));
await apply(t, a, {
  requestedCreditLimit: 25000,
  monthlyIncome: 25000,
  employmentStatus: "Employed",
  purpose: "test",
  termsAccepted: true,
});
const admin = { userId: 2n, user: { role: "ADMIN" } },
  decision = { decision: "APPROVED", approvedCreditLimit: 25000 };
await assert.rejects(decide(t, a, "app", decision));
await decide(t, admin, "app", decision);
await assert.rejects(decide(t, admin, "app", decision));
assert.equal(issued.fundingType, "CREDIT");
assert(a.balance.eq(20000));
await creditPayment(t, a, new D(500), true);
await draw(t, a, draft);
assert(a.balance.eq(40000));
assert((await facility(t, 1n)).availableCredit.eq(4500));
await assert.rejects(draw(t, a, draft));
const first = await repay(t, a, l, new D("1758.33"));
assert(first.principalPaid.eq("1666.66") && first.interestPaid.eq("91.67"));
assert((await facility(t, 1n)).availableCredit.eq("6166.66"));
const before = events.size;
await reminders(t, l.due.toISOString().slice(0, 10));
await reminders(t, l.due.toISOString().slice(0, 10));
assert.equal(events.size, before + 1);
const bytes = pdf({
  ...l,
  installments: rows,
  name: "Test",
  generatedAt: new Date().toISOString(),
  payments: [],
});
assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
if (process.argv[2])
  (await import("node:fs")).writeFileSync(process.argv[2], bytes);
await repay(t, a, l, l.remaining);
assert(l.principalLeft.eq(0) && l.status === "paid");
await creditPayment(t, a, new D(500));
assert((await facility(t, 1n)).availableCredit.eq(25000));
console.log(
  "Offline credit checks passed, including 25 schedules, shared limit, approval, reminders and settlement.",
);
