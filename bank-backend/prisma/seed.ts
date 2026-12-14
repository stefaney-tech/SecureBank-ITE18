import { Prisma } from "@prisma/client";
import { db, open, post, D, nextMonth } from "../src/core";
import { hash } from "argon2";

async function seed() {
  if (!process.env.DEMO_PASSWORD) throw Error("Set DEMO_PASSWORD");
  const passwordHash = await hash(process.env.DEMO_PASSWORD);

  await db.$transaction(
    async (t: Prisma.TransactionClient) => {
      if (await t.user.count()) throw Error("Use an empty demo database");

      for (const [name, n, balance] of [
        ["Liam Salcedo", "8820-1092-44", "20500"],
        ["Maria Santos", "4417-0356-18", "86200.50"],
        ["Juan Dela Cruz", "2239-7741-03", "3150.75"],
        ["Ana Reyes", "6605-2284-97", "512340"],
        ["Admin User", "9999-0000-00", "0"],
        ["Mercury Drug Store", "MERCH-8821-00", "0"],
      ]) {
        const id = name.split(" ")[0].toLowerCase();
        const a = await open(
          t,
          {
            fullName: name,
            passwordHash,
            email: id + "@bank.local",
            role: id === "admin" ? "ADMIN" : "CUSTOMER",
            profile: {
              status: id === "juan" ? "Pending" : "Verified",
              idType: "National ID",
              idNumber: "DEMO-" + id,
              merchant: id === "liam" || id === "maria" || id === "mercury",
            },
          },
          "PH-" + n,
        );
        if (+balance)
          await post(t, "DEPOSIT", new D(balance), null, a, "Opening balance");
        if (id === "liam") {
          await post(
            t,
            "DEPOSIT",
            new D(10000),
            null,
            a,
            "Over-the-counter Cash Deposit",
          );
          await post(
            t,
            "TRANSFER",
            new D(1500),
            a,
            null,
            "Historical transfer to Juan Dela Cruz",
          );
          await t.loan.create({
            data: {
              id: "LN-8828-1092-44",
              owner: a.userId,
              kind: "Personal",
              principal: 50000,
              remaining: 32450,
              rate: 5.5,
              months: 12,
              status: "active",
              due: nextMonth(),
            },
          });
          await post(
            t,
            "LOAN_REPAYMENT",
            new D(4500),
            a,
            null,
            "Monthly Loan Amortization Auto-Debit",
            { loanId: "LN-8828-1092-44" },
          );
        }
        if (id === "juan")
          await t.account.update({
            where: { id: a.id },
            data: { status: "FROZEN" },
          });
      }
    },
    { timeout: 120000, maxWait: 20000 },
  );
}

seed().finally(() => db.$disconnect());