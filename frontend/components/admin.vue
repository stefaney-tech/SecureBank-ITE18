<script setup>
import { computed, ref } from "vue";
import {
  BadgeCheck,
  Check,
  ClipboardCheck,
  Lock,
  Percent,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wallet,
  X,
} from "lucide-vue-next";
import {
  useAccountStore,
  MINIMUM_BALANCE,
  ANNUAL_INTEREST_RATE,
  MERCHANT_CASHBACK_RATE,
} from "~/stores/accountStore";

const accountStore = useAccountStore();

const props = defineProps({ search: String });
const customerQuery = ref("");
watch(
  () => props.search,
  (v) => {
    customerQuery.value = v || "";
  },
);
const statusFilter = ref("all");
const auditFilter = ref("all");
const adminNotice = ref("");

const phpFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const dateFormatter = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "2-digit",
  hour: "numeric",
  minute: "2-digit",
});
const formatPHP = (value) => phpFormatter.format(Number(value));

const filteredCustomers = computed(() => {
  const q = customerQuery.value.trim().toLowerCase();
  return accountStore.customers.filter((c) => {
    const matchesStatus =
      statusFilter.value === "all" || c.status === statusFilter.value;
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.accountNumber.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
});

const pendingApprovals = computed(() =>
  accountStore.pendingApprovals.filter(
    (x) => !["Deposit", "Withdrawal"].includes(x.type),
  ),
);
const counterQueue = computed(() =>
  accountStore.pendingApprovals.filter((x) => x.type === "Withdrawal"),
);
const cashFields = ref({});
async function releaseCash(d, yes) {
  const input = String(cashFields.value[d.id] || "").trim();
  if (
    yes &&
    !confirm(
      "Confirm demo ID and reference matched. Release " +
        formatPHP(d.amount) +
        " to " +
        d.customerName +
        "?",
    )
  )
    return;
  if (!yes && input.length < 3) return alert("Enter a reason for rejection.");
  const r = await accountStore.notify("admin/action", {
    action: "release_cash",
    reference: d.reference,
    ...(yes
      ? { identityChecked: true, decision: "release", amount: input }
      : { decision: "reject", reason: input }),
  });
  if (r.ok) {
    delete cashFields.value[d.id];
    alert(d.reference + " · " + r.outcome);
  }
}
const verification = ref({});
const datePH = (value) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
async function reviewCash(d, decision) {
  const yes = decision === "approve";
  const input = String(verification.value[d.id] || "").trim();
  if (
    yes &&
    (!/^\d+(\.\d{1,2})?$/.test(input) || Number(input) !== Number(d.amount))
  )
    return alert("Count and enter the exact cash received.");
  if (!yes && input.length < 3) return alert("Enter a rejection reason.");
  if (
    !confirm(
      yes
        ? "Confirm simulated cash received for " +
            d.reference +
            " and credit " +
            formatPHP(d.amount) +
            " to " +
            d.accountNumber +
            "?"
        : "Reject " + d.reference + " without crediting funds?",
    )
  )
    return;
  const r = await accountStore.notify("admin/action", {
    action: "review",
    id: d.id,
    decision,
    ...(yes ? { cashReceived: true, countedAmount: input } : { reason: input }),
  });
  if (r.ok) {
    delete verification.value[d.id];
    adminNotice.value = d.reference + (yes ? " credited" : " rejected");
  }
}
const kycSubmissions = computed(() => accountStore.kycSubmissions);

const totalCashbackCredited = computed(() =>
  accountStore.transactions
    .filter((tx) => tx.type === "cashback")
    .reduce((sum, tx) => sum + Number(tx.amount), 0),
);

const totalInterestCredited = computed(() =>
  accountStore.transactions
    .filter((tx) => tx.type === "interest")
    .reduce((sum, tx) => sum + Number(tx.amount), 0),
);

const combinedAuditRows = computed(() => {
  const securityRows = accountStore.auditLogs.map((log) => ({
    id: `audit-${log.id}`,
    kind: "security",
    action: log.action,
    actor: log.user,
    detail: log.detail || log.ip,
    status: log.status,
    timestamp: log.timestamp || new Date().toISOString(),
  }));

  const txRows = accountStore.transactions.map((tx) => ({
    id: `tx-${tx.id}`,
    kind: "transaction",
    action: tx.type.toUpperCase(),
    actor: tx.actor || accountStore.user?.email || "customer",
    detail: `${tx.description} (${Number(tx.amount) >= 0 ? "+" : ""}${formatPHP(tx.amount)})`,
    status: tx.status === "completed" ? "Success" : "Failed",
    timestamp: tx.created_at,
  }));

  const all = [...securityRows, ...txRows].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
  );

  if (auditFilter.value === "all") return all;
  return all.filter((row) => row.kind === auditFilter.value);
});

const triggerInterestRun = async () => {
  const res = await accountStore.notify("admin/action", { action: "batch" });
  adminNotice.value = res.ok
    ? `Daily interest batch credited (+${formatPHP(res.interest)}).`
    : res.error;
  setTimeout(() => {
    adminNotice.value = "";
  }, 3500);
};

const CARD_CLASS =
  "rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800 dark:shadow-lg";
const SECTION_TITLE =
  "text-sm font-semibold text-slate-800 dark:text-slate-200";
const TABLE_HEAD =
  "border-b border-slate-200 text-slate-500 dark:border-slate-700/50 dark:text-slate-400";
const ROW_CLASS =
  "border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-700/30 dark:hover:bg-slate-700/20";

const CUSTOMER_STATUS_STYLES = {
  Active:
    "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 hover:bg-emerald-500/20 dark:text-emerald-500",
  Frozen:
    "bg-rose-500/10 text-rose-600 ring-rose-500/20 hover:bg-rose-500/20 dark:text-rose-400",
};

const KYC_STATUS_STYLES = {
  Verified:
    "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400",
  Pending:
    "bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:text-amber-400",
  Rejected: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400",
};
</script>

<template>
  <div class="flex w-full flex-col gap-6 animate-in fade-in duration-300">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-rose-600 dark:text-rose-400">
          Admin Console
        </h1>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          KYC verification, account controls, policy monitors, and live audit
          logs
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300"
        >
          <span
            :class="`h-2 w-2 rounded-full ${accountStore.apiConnected ? 'bg-emerald-500' : 'bg-amber-400'}`"
          ></span>
          {{
            accountStore.apiConnected
              ? "REST API Connected"
              : "Local Store Mode"
          }}
        </span>
        <span
          v-if="adminNotice"
          class="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {{ adminNotice }}
        </span>
        <button
          type="button"
          @click="triggerInterestRun"
          class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 transition-colors hover:bg-emerald-500/25 dark:text-emerald-300"
        >
          <Sparkles class="h-3.5 w-3.5" />
          Run Daily Interest Batch
        </button>
      </div>
    </header>
    <CreditReview />

    <!-- LIVE POLICY RATE MONITORS -->
    <div class="grid gap-4 md:grid-cols-3">
      <div :class="`${CARD_CLASS} flex items-center justify-between gap-3`">
        <div>
          <p
            class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Minimum Maintaining
          </p>
          <p
            class="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white"
          >
            {{ formatPHP(MINIMUM_BALANCE) }}
          </p>
          <p class="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
            Enforced on all outflows
          </p>
        </div>
        <span
          class="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        >
          <Wallet class="h-5 w-5" />
        </span>
      </div>

      <div :class="`${CARD_CLASS} flex items-center justify-between gap-3`">
        <div>
          <p
            class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Annual Interest Rate
          </p>
          <p
            class="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white"
          >
            {{ (ANNUAL_INTEREST_RATE * 100).toFixed(1) }}% p.a.
          </p>
          <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Credited: {{ formatPHP(totalInterestCredited) }}
          </p>
        </div>
        <span
          class="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        >
          <Percent class="h-5 w-5" />
        </span>
      </div>

      <div :class="`${CARD_CLASS} flex items-center justify-between gap-3`">
        <div>
          <p
            class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Merchant QR Cashback
          </p>
          <p
            class="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white"
          >
            {{ Math.round(MERCHANT_CASHBACK_RATE * 100) }}% Merchant
          </p>
          <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Issued: {{ formatPHP(totalCashbackCredited) }}
          </p>
        </div>
        <span
          class="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
        >
          <QrCode class="h-5 w-5" />
        </span>
      </div>
    </div>

    <!-- CUSTOMERS TABLE -->
    <div :class="CARD_CLASS">
      <div
        class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <h2 :class="SECTION_TITLE">Customer Accounts</h2>
        <div class="flex flex-wrap items-center gap-2">
          <label class="relative">
            <Search
              class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              v-model="customerQuery"
              type="text"
              placeholder="Search name or account..."
              class="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900/60 dark:text-white"
            />
          </label>
          <div
            class="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900/60"
          >
            <button
              v-for="opt in ['all', 'Active', 'Frozen']"
              :key="opt"
              type="button"
              @click="statusFilter = opt"
              :class="`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${statusFilter === opt ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`"
            >
              {{ opt }}
            </button>
          </div>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr :class="TABLE_HEAD">
              <th class="pb-3 font-medium">Name</th>
              <th class="pb-3 font-medium">Account Number</th>
              <th class="pb-3 font-medium">KYC</th>
              <th class="pb-3 font-medium text-right">Balance</th>
              <th class="pb-3 font-medium text-right">Account Control</th>
            </tr>
          </thead>
          <tbody class="text-slate-700 dark:text-slate-300">
            <tr
              v-for="customer in filteredCustomers"
              :key="customer.id"
              :class="ROW_CLASS"
            >
              <td class="py-3 font-medium text-slate-900 dark:text-white">
                {{ customer.name }}
              </td>
              <td class="py-3 font-mono">{{ customer.accountNumber }}</td>
              <td class="py-3">
                <span
                  :class="`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${KYC_STATUS_STYLES[customer.kycStatus || 'Verified']}`"
                >
                  <BadgeCheck class="h-3 w-3" />
                  {{ customer.kycStatus || "Verified" }}
                </span>
              </td>
              <td class="py-3 text-right font-mono tabular-nums">
                {{ formatPHP(customer.balance) }}
              </td>
              <td class="py-3 text-right">
                <button
                  type="button"
                  @click="accountStore.toggleCustomerStatus(customer.id)"
                  :class="`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-medium ring-1 ring-inset transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${CUSTOMER_STATUS_STYLES[customer.status]}`"
                >
                  <Unlock v-if="customer.status === 'Active'" class="h-3 w-3" />
                  <Lock v-else class="h-3 w-3" />
                  {{
                    customer.status === "Active"
                      ? "Active (Freeze)"
                      : "Frozen (Unfreeze)"
                  }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- KYC VERIFICATION & PENDING APPROVALS GRID -->
    <div class="grid gap-6 lg:grid-cols-2">
      <!-- KYC Verification Queue -->
      <div :class="CARD_CLASS">
        <div class="mb-4 flex items-center justify-between">
          <h2 :class="SECTION_TITLE">KYC Verification Queue</h2>
          <span
            class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300"
          >
            {{
              kycSubmissions.filter((k) => k.status === "Pending").length
            }}
            Pending
          </span>
        </div>
        <ul class="divide-y divide-slate-200 dark:divide-slate-700/30">
          <li
            v-for="kyc in kycSubmissions"
            :key="kyc.id"
            class="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p
                  class="truncate text-sm font-medium text-slate-900 dark:text-white"
                >
                  {{ kyc.applicantName }}
                </p>
                <span
                  :class="`rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${KYC_STATUS_STYLES[kyc.status]}`"
                >
                  {{ kyc.status }}
                </span>
              </div>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {{ kyc.idType }} ·
                <span class="font-mono text-slate-700 dark:text-slate-300">{{
                  kyc.idNumber
                }}</span>
                <span
                  v-if="kyc.ageVerified"
                  class="ml-1.5 text-emerald-600 dark:text-emerald-400"
                  >• 18+</span
                >
              </p>
            </div>
            <div v-if="kyc.status === 'Pending'" class="flex shrink-0 gap-2">
              <button
                type="button"
                @click="accountStore.resolveKyc(kyc.id, 'approve')"
                class="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-500/20 hover:bg-emerald-500/20 dark:text-emerald-400"
              >
                <Check class="h-3.5 w-3.5" /> Approve
              </button>
              <button
                type="button"
                @click="accountStore.resolveKyc(kyc.id, 'reject')"
                class="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-600 ring-1 ring-inset ring-rose-500/20 hover:bg-rose-500/20 dark:text-rose-400"
              >
                <X class="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </li>
        </ul>
      </div>

      <!-- Pending Loan / Limit Approvals -->
      <div :class="CARD_CLASS">
        <div class="mb-4 flex items-center justify-between">
          <h2 :class="SECTION_TITLE">Pending Approvals</h2>
          <span
            class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300"
          >
            {{ pendingApprovals.length }} Open
          </span>
        </div>
        <p
          v-if="pendingApprovals.length === 0"
          class="flex items-center gap-2 py-6 text-xs text-slate-500 dark:text-slate-400"
        >
          <ClipboardCheck
            class="h-4 w-4 text-emerald-600 dark:text-emerald-500"
          />
          No pending approvals.
        </p>
        <ul v-else class="divide-y divide-slate-200 dark:divide-slate-700/30">
          <li
            v-for="approval in pendingApprovals"
            :key="approval.id"
            class="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-slate-900 dark:text-white">
                {{ approval.customerName }}
              </p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ approval.type }} ·
                <span class="font-mono text-slate-700 dark:text-slate-300">{{
                  formatPHP(approval.amount)
                }}</span>
              </p>
            </div>
            <div class="flex shrink-0 gap-2">
              <button
                type="button"
                @click="accountStore.resolveApproval(approval.id, 'approve')"
                class="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-500/20 transition-colors hover:bg-emerald-500/20 dark:text-emerald-500"
              >
                <Check class="h-3.5 w-3.5" /> Approve
              </button>
              <button
                type="button"
                @click="accountStore.resolveApproval(approval.id, 'reject')"
                class="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-600 ring-1 ring-inset ring-rose-500/20 transition-colors hover:bg-rose-500/20 dark:text-rose-400"
              >
                <X class="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <section :class="CARD_CLASS">
      <div class="flex flex-wrap gap-3 justify-between">
        <h2 :class="SECTION_TITLE">
          Deposit Verification · {{ accountStore.deposits.length }} pending
        </h2>
        <button
          class="text-xs text-emerald-500"
          @click="accountStore.hydrateFromApi()"
        >
          Refresh queue
        </button>
      </div>
      <p class="text-xs my-3 text-slate-500">
        Match the reference and account. Approve only after counting simulated
        cash. Return cash if rejected.
      </p>
      <article
        v-for="d in accountStore.deposits"
        :key="d.id"
        class="flex flex-wrap items-center justify-between gap-3 py-4 border-t border-slate-500/20 text-sm dark:text-white"
      >
        <div>
          <b>{{ d.reference }} · {{ d.name }} · {{ formatPHP(d.amount) }}</b>
          <p>
            {{ d.accountNumber }} ·
            {{
              d.method === "Opening"
                ? "Initial opening deposit"
                : "Over-the-counter deposit"
            }}
          </p>
          <small>{{ datePH(d.createdAt) }} PHT</small>
        </div>
        <div class="flex flex-wrap gap-2 items-center">
          <input
            v-model="verification[d.id]"
            maxlength="160"
            class="rounded-lg bg-slate-100 dark:bg-slate-900 text-xs p-3 w-60"
            placeholder="Cash counted or rejection reason"
          />
          <button
            :disabled="accountStore.apiSyncing"
            class="text-emerald-500"
            @click="reviewCash(d, 'approve')"
          >
            Approve
          </button>
          <button
            :disabled="accountStore.apiSyncing"
            class="text-rose-500"
            @click="reviewCash(d, 'reject')"
          >
            Reject
          </button>
        </div>
      </article>
    </section>
    <section :class="CARD_CLASS">
      <div class="flex justify-between gap-2">
        <h2 :class="SECTION_TITLE">
          Withdrawal Verification · {{ counterQueue.length }} pending
        </h2>
        <button
          class="text-emerald-500 text-xs"
          @click="accountStore.hydrateFromApi()"
        >
          Refresh queue
        </button>
      </div>
      <p class="my-3 text-xs text-slate-500">
        Over-the-counter only. Check the demo ID and reference. Count the cash
        and enter the exact amount before confirming release.
      </p>
      <article
        v-for="d in counterQueue"
        :key="d.id"
        class="flex flex-wrap gap-3 justify-between border-t py-4 border-slate-500/20 text-sm dark:text-white"
      >
        <div>
          <b
            >{{ d.reference }} · {{ d.customerName }} ·
            {{ formatPHP(d.amount) }}</b
          >
          <p>{{ d.accountNumber }} · Expires {{ datePH(d.expiresAt) }} PHT</p>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <input
            v-model="cashFields[d.id]"
            class="rounded-xl p-3 bg-slate-100 dark:bg-slate-900 text-xs w-60"
            placeholder="Cash counted or rejection reason"
            maxlength="160"
          />
          <button
            :disabled="accountStore.apiSyncing"
            class="text-emerald-500"
            @click="releaseCash(d, true)"
          >
            Release cash
          </button>
          <button
            :disabled="accountStore.apiSyncing"
            class="text-rose-500"
            @click="releaseCash(d, false)"
          >
            Reject
          </button>
        </div>
      </article>
    </section>
    <!-- LIVE TRANSACTION & SECURITY AUDIT LOG -->
    <div :class="CARD_CLASS">
      <div
        class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex items-center gap-2">
          <ShieldCheck class="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 :class="SECTION_TITLE">Live Audit &amp; Transaction Log</h2>
        </div>
        <div
          class="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900/60"
        >
          <button
            v-for="tab in [
              { id: 'all', label: 'All Events' },
              { id: 'security', label: 'Admin & Auth' },
              { id: 'transaction', label: 'Transactions' },
            ]"
            :key="tab.id"
            type="button"
            @click="auditFilter = tab.id"
            :class="`rounded-md px-2.5 py-1 font-medium transition-colors ${auditFilter === tab.id ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr :class="TABLE_HEAD">
              <th class="pb-3 font-medium">Event</th>
              <th class="pb-3 font-medium">Actor</th>
              <th class="pb-3 font-medium">Details</th>
              <th class="pb-3 font-medium">Time</th>
              <th class="pb-3 font-medium text-right">Status</th>
            </tr>
          </thead>
          <tbody class="text-slate-700 dark:text-slate-300">
            <tr
              v-for="row in combinedAuditRows.slice(0, 12)"
              :key="row.id"
              :class="ROW_CLASS"
            >
              <td
                class="py-3 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300"
              >
                {{ row.action }}
              </td>
              <td class="py-3">{{ row.actor }}</td>
              <td class="py-3 text-slate-600 dark:text-slate-400">
                {{ row.detail }}
              </td>
              <td
                class="py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400"
              >
                {{ dateFormatter.format(new Date(row.timestamp)) }}
              </td>
              <td class="py-3 text-right">
                <span
                  :class="`inline-flex rounded-md px-2 py-0.5 text-[10px] font-medium ${row.status === 'Success' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-500' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'}`"
                >
                  {{ row.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
