# SecureBank

**ITE 18 final project · Digital banking simulation**

SecureBank combines a Nuxt web portal and mobile-friendly interface with a NestJS API and PostgreSQL database. Customers can open a savings account, request deposits, transfer funds, manage cards and apply for credit. Administrators verify identities, review requests and monitor activity.

> Use fictional identities and test credentials only. All money, payment networks, cards, bill payments, mobile load and cash releases are simulated. No real funds move.

[First-time setup](#first-time-setup) · [Demo accounts](#demo-accounts) · [Run again](#run-again) · [Tests](#tests) · [Troubleshooting](#troubleshooting)

## Project structure

| Location                                     | Purpose                                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [frontend/](frontend/)                       | Nuxt 4, Vue, Pinia and Tailwind CSS. Includes the dashboard, mobile screens and admin console. |
| [frontend/server/api/](frontend/server/api/) | Forwards browser requests under `/api` to NestJS and manages session cookies.                  |
| [bank-backend/src/](bank-backend/src/)       | NestJS controllers, session checks, banking operations, credit, statements and alerts.         |
| [bank-backend/prisma/](bank-backend/prisma/) | PostgreSQL schema, fictional seed data and a legacy upgrade script.                            |

The browser connects to **Nuxt** at [http://localhost:3000](http://localhost:3000). Nuxt forwards requests to **NestJS** at `http://127.0.0.1:5000`. Only the backend connects to **PostgreSQL**, normally on port `5432`.

## First-time setup

These instructions use **Windows PowerShell** in VS Code and a new, empty database. If the project already runs on your computer, skip to [Run again](#run-again).

### 1. Install the prerequisites

| Tool                                                       | Recommended setup                                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [Git](https://git-scm.com/downloads)                       | Clone the project.                                                                               |
| [Node.js](https://nodejs.org/)                             | Use Node.js 24 with npm. The project was developed with Node 24 and npm 11.                      |
| [PostgreSQL](https://www.postgresql.org/download/windows/) | Install the database server and pgAdmin 4. Remember your PostgreSQL username, password and port. |
| [VS Code](https://code.visualstudio.com/)                  | Open the project folder and use two integrated terminals.                                        |

Open PowerShell and check that the following commands print version numbers.

```powershell
git --version
node --version
npm --version
```

### 2. Clone the integrated branch

From the directory where you keep your projects, run the following commands. Choose an unused destination folder if `SecureBank` already exists.

```powershell
git clone --branch main https://github.com/stefaney-tech/SecureBank_FrontEnd_BackEnd_Integration.git SecureBank
Set-Location .\SecureBank
Get-ChildItem -Name
code .
```

If `code` is unavailable, use **VS Code → File → Open Folder** and select the cloned `SecureBank` folder.

Confirm that **both** `frontend/package.json` and `bank-backend/package.json` exist. The separate `frontend` and `backend` branches contain only their respective applications. If the two folders are missing on `main`, check whether both integration pull requests have been merged.

### 3. Create the PostgreSQL database

1. Open **pgAdmin 4**, expand **Servers** and connect to your local PostgreSQL server.
2. Right-click **Databases → Create → Database**.
3. Name it `securebank`. Set the owner to the PostgreSQL user you will put in `DATABASE_URL`.
4. Click **Save**. If that name already contains data, create a separate database such as `securebank_demo` and use its name in the next steps.

> **Fresh installation:** Skip `Philippine-Time.sql` and the full `bank-backend/prisma/upgrade.sql`. These scripts target older database layouts. Running the complete upgrade after creating the latest schema can duplicate existing objects.

### 4. Configure the backend in Terminal 1

Open **Terminal → New Terminal** in the project root.

```powershell
Set-Location .\bank-backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Open `bank-backend/.env` in VS Code. Set the three values below. Keep the placeholder `REPLACE_ME` until you run the next command.

```dotenv
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/securebank?schema=public
JWT_SECRET=REPLACE_ME
DEMO_PASSWORD=ChooseYourOwnDemoPassword42
```

- Replace `postgres`, `YOUR_PASSWORD`, `5432` and `securebank` with your local database settings. Use the PostgreSQL role password, which can differ from the pgAdmin master password.
- URL-encode special characters in the password portion of the connection string. For example, use `%40` for `@` and `%23` for `#`.
- Choose a local `DEMO_PASSWORD` before seeding. This becomes the shared password for the fictional accounts. It is separate from the database password.
- Save the file. Run the following command in Terminal 1 to replace only the JWT placeholder with a random secret.

```powershell
node -e "const fs=require('node:fs'),crypto=require('node:crypto');const s=fs.readFileSync('.env','utf8');if(!/^JWT_SECRET=REPLACE_ME\r?$/m.test(s))throw Error('JWT placeholder missing or already replaced');fs.writeFileSync('.env',s.replace('JWT_SECRET=REPLACE_ME','JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
```

Keep `.env` private and keep the same secret across restarts. Commit only a sanitized `.env.example`. The frontend needs no environment file for the default local ports.

### 5. Create the tables and apply the two additional database rules

Still in `bank-backend`, run each command separately. Stop if a command fails.

```powershell
npx prisma validate
npx prisma generate
npx prisma db push
```

These commands use the project's installed Prisma version. If Prisma asks to reset the database or accept data loss, stop and confirm that the URL points to a new empty database.

In pgAdmin, right-click the new **securebank** database, select **Query Tool** and run this block **once**. Replace the database name in the first line if you chose a different name.

```sql
ALTER DATABASE securebank SET timezone TO 'Asia/Manila';
SET TIME ZONE 'Asia/Manila';

ALTER TABLE "Card" ADD CONSTRAINT card_source CHECK (
  ("fundingType" = 'DEBIT' AND "accountId" IS NOT NULL AND "creditAccountId" IS NULL)
  OR
  ("fundingType" = 'CREDIT' AND "accountId" IS NULL AND "creditAccountId" IS NOT NULL)
);

CREATE UNIQUE INDEX pending_credit
ON credit_applications ("userId")
WHERE status = 'PENDING';
```

The card check requires one matching funding source. The partial index allows only one pending credit application per customer. These two rules are defined in the upgrade SQL and are absent from the Prisma model declarations.

Verify the selected database in Query Tool.

```sql
SELECT current_database(), current_setting('TimeZone');
SELECT count(*) AS project_tables
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
```

A dedicated, freshly initialized project database should show **Asia/Manila** and **19 tables**. Refresh the pgAdmin object tree if the tables are not yet visible.

### 6. Seed the accounts and start NestJS

Return to Terminal 1 in `bank-backend`.

```powershell
npm run seed
npm run build
node check-credit.mjs
npm start
```

Run the seed **once** on an empty database. It refuses to add duplicate users. The credit check runs offline against the compiled code. Look for **Nest application successfully started** and leave this terminal running.

### 7. Start Nuxt in Terminal 2

Click the **+** in the VS Code terminal panel to open a second PowerShell terminal. Start from the cloned project root.

```powershell
Set-Location .\frontend
npm ci
npm run dev
```

Open the **Local** URL printed by Nuxt, usually [http://localhost:3000](http://localhost:3000). If port 3000 is busy, use the address Nuxt prints, such as `http://localhost:3001`. Use the same browser hostname throughout sign-in.

## Demo accounts

Use the value of `DEMO_PASSWORD` from the time you ran `npm run seed`. Editing that value later does not change existing password hashes.

| Email                | Starting state or role                                                            |
| -------------------- | --------------------------------------------------------------------------------- |
| `liam@bank.local`    | Verified customer with ₱24,500 savings and a sample loan with ₱32,450 remaining.  |
| `maria@bank.local`   | Verified merchant and transfer recipient, account `PH-4417-0356-18`.              |
| `juan@bank.local`    | KYC pending and account frozen. Approval and unfreezing are separate actions.     |
| `ana@bank.local`     | Verified customer for transfer and balance tests.                                 |
| `mercury@bank.local` | Merchant account for QR demonstrations.                                           |
| `admin@bank.local`   | Reviews KYC, deposits, withdrawals, high-value transfers and credit applications. |

### Confirm the frontend, API and database work together

1. Sign in as Liam at [Login](http://localhost:3000/login). On a fresh seed, verify the **₱24,500** balance.
2. Open **Mobile App → Deposit**. Submit a **₱500 over-the-counter deposit**. The balance stays unchanged while the request is pending.
3. Open a private browser window and sign in as the administrator. Open the **Admin Console**, find the request, confirm the simulated cash amount and approve it.
4. Refresh Liam's dashboard. Confirm a **₱25,000** balance, a deposit entry and an inbox alert. Send **₱100** to Maria and verify **₱24,900** remains if no other transactions were made.

This walkthrough changes demo balances. Use a separate database if you plan to run the automated smoke test.

### Other workflows to try

- **Registration and KYC.** Register a fictional adult customer. After admin KYC approval, request an initial opening deposit of at least ₱500. An administrator must verify the amount before the balance increases.
- **Savings and transfers.** Keep ₱500 plus any live withdrawal reservations in savings. Transfers of ₱50,000 or more require review. The customer interest simulator credits each click at 4% per year divided by 365. The admin batch runs once per account per Manila date.
- **QR and payments.** A ₱100 payment to a verified merchant using merchant QR earns ₱2 cashback. Personal QR earns none. Use the presets if camera access is unavailable. Bill payments and prepaid load use the demo ledger.
- **Cards.** Request a physical debit card, activate it with its last four digits, change limits and freeze it. Password confirmation reveals a simulated card number and expiry for up to 30 seconds. These credentials cannot be used for real purchases.
- **Credit and loans.** Apply for credit, review it as admin, then refresh the customer screen. Approval opens the shared credit line and virtual credit card. Only a loan drawdown credits savings. Try ₱10,000 over 12 months at 5.5% flat annual interest for ₱10,550 total. Make a payment and download the PDF statement.
- **Withdrawals.** A request reserves the amount until completion, cancellation or expiration. Redeem a cardless code on `/atm` within 15 minutes or use admin verification for a counter release.
- **Alerts and sessions.** Check the notification bell, mark an alert read, then leave the account idle for 10 minutes. Background inbox polling does not extend the session. Sign in again after expiry.

## Run again

Start PostgreSQL first. Open two terminals at the project root. Keep both running.

**Terminal 1 — backend**

```powershell
Set-Location .\bank-backend
npm start
```

**Terminal 2 — frontend**

```powershell
Set-Location .\frontend
npm run dev
```

Use **Ctrl+C** in each terminal to stop the servers. Your database persists. Skip the seed and database creation steps on ordinary restarts.

- After editing backend TypeScript, run `npm run build` before `npm start`. Alternatively, `npm run start:dev` runs the TypeScript source directly. Restart it after editing.
- After a dependency lockfile changes, run `npm ci` in the affected folder. After Prisma model changes, regenerate the client and review any required database migration before applying it.
- The frontend production build can be checked with `npm run build` in `frontend`.

## Tests

| Command in `bank-backend`            | Requirements and effects                                                                                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node check-credit.mjs`              | Run after the backend build. Offline checks cover 25 schedules, shared credit, decisions, reminders and settlement.                                                  |
| `npm test`                           | Requires both servers and a freshly seeded **disposable** database. Changes balances, users and approvals. The default Nuxt test address is `http://127.0.0.1:3000`. |
| `node --env-file=.env idle-test.mjs` | Requires both servers, seeded users and Nuxt on port 3000. Modifies test session timestamps. Use a disposable environment.                                           |

In PowerShell, set `$env:BANK_WEB="http://127.0.0.1:3001"` before `npm test` if Nuxt uses port 3001. The separate idle test expects port 3000.

## Troubleshooting

| Symptom                                                                   | What to check                                                                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PowerShell cannot find `frontend\frontend` or `bank-backend\bank-backend` | Run `Get-Location`. If already inside the correct folder, skip the directory change.                                                                        |
| `npm error Missing script: "start"`                                       | Use `npm run dev` in `frontend`. Run `npm start` in `bank-backend` after building.                                                                          |
| Prisma cannot connect or authentication fails                             | Check PostgreSQL is running. Verify the host, port, database, role and encoded password in `bank-backend/.env`.                                             |
| Missing tables or Prisma models                                           | Confirm the database in pgAdmin matches `DATABASE_URL`. For a fresh installation, complete Step 5. Regenerate the client and rebuild after a schema update. |
| Customer cannot transact                                                  | Check KYC, account status, spendable balance, pending holds and whether the deposit was approved.                                                           |
| Login fails for a seeded user                                             | Check the original seed password and the selected database. Do not reset a shared database to fix a login.                                                  |
| Browser reports 502                                                       | Check NestJS is running. If its port changed, set `$env:BANK_API="http://127.0.0.1:5001"` in Terminal 2 before starting Nuxt, using the actual API port.    |
| Page shows an expired session                                             | Sign in again. Use separate browser profiles for simultaneous customer and admin sessions.                                                                  |

## Existing databases and project limits

Back up any existing database before schema changes. The root `Philippine-Time.sql` targets legacy timezone-free timestamps that represent UTC. The full `bank-backend/prisma/upgrade.sql` targets the earlier schema before credit and notifications. Check the installed schema before using either. Neither script is part of the fresh-install sequence.

The in-app inbox works locally. External push, SMS and email require a configured delivery relay and provider credentials. The demo includes no live identity verification, bank settlement, card issuing or production compliance certification. Never commit local secrets, personal customer data or database backups.
