import assert from "node:assert/strict";
const password = process.env.DEMO_PASSWORD;
function client() {
  let cookie = "";
  return async (path, body, fail = false, method = body ? "POST" : "GET") => {
    const r = await fetch(
      (process.env.BANK_WEB || "http://127.0.0.1:3000") + "/api/" + path,
      {
        method,
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    const data = await r.json();
    console.log(path, body?.action || "", r.status, data.message || "");
    assert.equal(r.ok, !fail);
    return data;
  };
}
const user = client(),
  admin = client(),
  other = client();
const login = (email) => ({ email: email + "@bank.local", password });
await user("account", undefined, true);
await user("auth/login", login("liam"));
await admin("auth/login", login("admin"));
await other("auth/login", login("maria"));
await user("admin/action", { action: "batch" }, true);
const tx = (action, amount, b = {}, fail = false) =>
  user("transactions", { action, amount, ...b }, fail);
const start = await user("account");
assert.equal(start.account.balance, "24500.00");
await tx("withdraw", 24001, { channel: "Over-the-counter" }, true);
await tx("deposit", -1, {}, true);
assert.equal((await user("account")).account.balance, start.account.balance);
const request = await tx("deposit", 100, { method: "Counter" });
assert.equal(request.state.account.balance, start.account.balance);
const cash = {
  action: "review",
  id: request.state.deposits[0].id,
  decision: "approve",
  cashReceived: true,
  countedAmount: 100,
};
await tx("deposit", 100, { method: "Counter" }, true);
await admin("admin/action", { ...cash, countedAmount: 90 }, true);
await admin("admin/action", cash);
await admin("admin/action", cash, true);
assert.equal((await user("account")).account.balance, "24600.00");
const otc = async () =>
  await tx("withdraw", 100, { channel: "Over-the-counter" });
const w = await otc();
assert.equal(w.state.account.reserved, "100.00");
assert.equal(w.state.account.balance, "24600.00");
await tx("withdraw", 100, { channel: "Cardless ATM" }, true);
await tx(
  "pay_bill",
  24001,
  { biller: "Meralco", accountNumber: "1234567890" },
  true,
);
const release = {
  action: "release_cash",
  decision: "release",
  amount: 100,
  reference: w.reference,
  identityChecked: true,
};
await admin("admin/action", { ...release, amount: 101 }, true);
await admin("admin/action", release);
await admin("admin/action", release, true);
assert.equal((await user("account")).account.balance, "24500.00");
await admin("admin/action", {
  ...release,
  decision: "reject",
  reason: "Demo mismatch",
  reference: (await otc()).reference,
});
await user("transactions", {
  action: "cancel_cash",
  reference: (await otc()).reference,
});
const atm = async () => await tx("withdraw", 100, { channel: "Cardless ATM" });
await tx("withdraw", 150, { channel: "Cardless ATM" }, true);
await tx("withdraw", 10100, { channel: "Cardless ATM" }, true);
const lost = await atm();
const redeem = {
  action: "redeem_cash",
  amount: 100,
  reference: lost.reference,
  code: lost.code === "123456" ? "654321" : "123456",
};
for (let i = 0; i < 3; i++)
  assert.equal((await user("transactions", redeem)).ok, false);
assert.equal((await user("account")).account.reserved, "0.00");
const valid = await atm();
const success = { ...redeem, reference: valid.reference, code: valid.code };
await other("transactions", success, true);
await user("transactions", success);
await user("transactions", success, true);
assert.equal((await user("account")).account.balance, "24400.00");

await tx("transfer", 100, { destination: "PH-4417-0356-18" });
assert.equal((await other("account")).account.balance, "86300.50");
assert.equal(
  (
    await tx("qr_payment", 100, {
      recipientAccount: "PH-4417-0356-18",
      qrType: "merchant",
      reqId: "test",
    })
  ).cashback,
  "2.00",
);
assert.ok((await other("qr/status?reqId=test")).settled);
await tx(
  "qr_payment",
  100,
  { recipientAccount: "PH-4417-0356-18", qrType: "merchant", reqId: "test" },
  true,
);
await tx("pay_bill", 100, { biller: "Meralco", accountNumber: "1234567890" });
await tx("buy_load", 50, {
  network: "Globe",
  mobileNumber: "+639123456789",
  promoName: "Regular 50",
});
await tx("daily_interest");
let card = await user("cards", {
  type: "Physical",
  dailyOnlineLimit: 500,
  dailyAtmLimit: 500,
});
const patch = (action, more = {}, fail = false) =>
  user("cards/" + card.id, { action, ...more }, fail, "PATCH");
await patch("activate", {
  verificationCode: card.state.cards
    .find((c) => c.id === card.id)
    .cardNumber.slice(-4),
});
await patch("toggle");
await patch("pay", { amount: 100 }, true);
await patch("toggle");
await patch("limits", { dailyAtmLimit: 200, dailyOnlineLimit: 100 });
await patch("pay", { amount: 101 }, true);
const loanId = start.loan.id;
await user("loans/repay", { loanId, amount: 32451 }, true);
const paid = await user("loans/repay", { loanId, amount: 100 });
assert.equal(paid.state.loan.remaining_balance, "32350.00");
const b = { kind: "Auto", months: 12, amount: 10000 };
assert.equal((await user("loans/calculate", b)).monthly, "879.17");
await user("loans/apply", b, true);
const draft = { ...b, termsAccepted: true };
await user("v1/loans/drawdown", draft, true);
const application = await user("v1/credit/apply", {
  requestedCreditLimit: 15000,
  monthlyIncome: 25000,
  employmentStatus: "Employed",
  purpose: "Testing",
  termsAccepted: true,
});
const path = "v1/admin/credit/" + application.data.id + "/decision";
const decision = { decision: "APPROVED", approvedCreditLimit: 15000 };
await user(path, decision, true, "PATCH");
await admin(path, decision, false, "PATCH");
await admin(path, decision, true, "PATCH");
const credit = (await user("account")).cards.find(
  (c) => c.fundingType === "CREDIT",
);
assert.ok(credit && !credit.cvv);
await user("cards/" + credit.id + "/pay", { amount: 500 }, false, "PATCH");
const drawn = await user("v1/loans/drawdown", draft);
assert.equal(+drawn.state.credit.facility.availableCredit, 4500);
await user("v1/loans/drawdown", draft, true);
const link = "v1/loans/" + drawn.data.id;
assert.equal((await user(link + "/statements")).data.installments.length, 12);
await other(link + "/statements", undefined, true);
const settled = await user(link + "/repay", { amount: 10550 });
assert.equal(+settled.state.credit.facility.availableCredit, 14500);
await user("v1/credit/repay", { amount: 500 });
assert.ok((await user("v1/notifications")).meta.unreadCount);
await user("v1/notifications/read-all", {}, false, "PATCH");
assert.equal((await user("v1/notifications")).meta.unreadCount, 0);
const newUser = client();
const form = {
  email: "fiction@test.local",
  fullName: "Test Customer",
  password,
  phone: "09123456789",
  dob: "2000-01-01",
  idType: "Passport",
  idNumber: "demo",
  policyAccepted: true,
  maintainingBalanceAck: true,
  personalUseAck: true,
};
await newUser("auth/register", { ...form, dob: "2020-01-01" }, true);
await newUser("auth/register", form);
await newUser("transactions", { action: "deposit", amount: 1000 }, true);
const id = (await newUser("account")).user.id;
await admin("admin/action", { action: "kyc", id, decision: "approve" });
const opening = { action: "deposit", amount: 1000, method: "Opening" };
await newUser("transactions", { ...opening, amount: 499 }, true);
await newUser("transactions", { ...opening, method: "Counter" }, true);
const first = await newUser("transactions", opening);
await admin("admin/action", {
  action: "review",
  id: first.state.deposits[0].id,
  decision: "reject",
  reason: "Cash mismatch",
});
assert.equal((await newUser("account")).account.balance, "0.00");
const second = await newUser("transactions", opening);
await admin("admin/action", {
  ...cash,
  id: second.state.deposits[0].id,
  countedAmount: 1000,
});
assert.equal((await newUser("account")).account.balance, "1000.00");
await newUser("transactions", opening, true);
await admin("admin/action", { action: "batch" });
assert.equal(
  (await admin("admin/action", { action: "batch" })).interest,
  "0.00",
);
const before = await other("account");
const pending = await other("transactions", {
  action: "transfer",
  amount: 50000,
  destination: "PH-8820-1092-44",
});
assert.ok(pending.pending);
assert.equal(pending.state.account.balance, before.account.balance);
const approval = (await admin("admin")).pendingApprovals[0];
await admin("admin/action", {
  action: "review",
  decision: "approve",
  id: approval.id,
});
assert.equal(
  Number((await other("account")).account.balance),
  Number(before.account.balance) - 50000,
);
await user("auth/logout", {});
await user("account", undefined, true);
console.log("All API checks passed");
