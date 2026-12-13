<script setup>
import { useAccountStore } from "~/stores/accountStore";
const bank = useAccountStore();
const f = computed(() => bank.credit?.facility),
  app = computed(() => bank.credit?.application);
const php = (n) =>
  Number(n).toLocaleString("en-PH", { style: "currency", currency: "PHP" });
const form = reactive({
  requestedCreditLimit: 50000,
  monthlyIncome: null,
  employmentStatus: "Employed",
  purpose: "Personal financing",
  termsAccepted: false,
});
const deal = reactive({
  kind: "Personal",
  amount: 10000,
  months: 12,
  termsAccepted: false,
});
const estimate = ref(null),
  notice = ref(""),
  pay = reactive({}),
  statement = ref(null),
  cardAmount = ref("");
watch(
  () => [deal.kind, deal.amount, deal.months],
  () => {
    estimate.value = null;
    deal.termsAccepted = false;
  },
);
async function submit(path, data, msg) {
  notice.value = "";
  const r = await bank.send("v1/" + path, {
    ...data,
    requestId: crypto.randomUUID(),
  });
  notice.value = r.ok ? msg : r.error;
  if (!r.ok) {
    alert(r.error);
    return;
  }
  if (path === "loans/calculate") estimate.value = r;
  else {
    statement.value = null;
    estimate.value = null;
    deal.termsAccepted = false;
    cardAmount.value = "";
    for (const k of Object.keys(pay)) pay[k] = "";
  }
}
async function view(id) {
  try {
    statement.value = (
      await $fetch("/api/v1/loans/" + id + "/statements")
    ).data;
  } catch (e) {
    alert(e.data?.message || "Unable to load statement");
  }
}
</script>
<template>
  <section class="credit space-y-4 pb-24">
    <header class="flex items-center justify-between gap-2">
      <h1 class="font-bold text-xl">Loans &amp; Credit</h1>
      <button @click="bank.hydrateFromApi()">Refresh</button>
    </header>
    <p
      v-if="notice"
      role="status"
      class="text-emerald-600 dark:text-emerald-300"
    >
      {{ notice }}
    </p>
    <article v-if="f">
      <h2>Available credit</h2>
      <strong class="text-2xl text-emerald-400">{{
        php(f.availableCredit)
      }}</strong>
      <p>
        Shared limit {{ php(f.creditLimit) }} · Card
        {{ php(f.cardOutstanding) }} · Loans {{ php(f.loanOutstanding) }}
      </p>
      <form
        v-if="+f.cardOutstanding"
        @submit.prevent="
          submit(
            'credit/repay',
            { amount: cardAmount },
            'Credit card payment posted.',
          )
        "
      >
        <label
          >Credit card payment from savings (₱)<input
            v-model="cardAmount"
            type="number"
            required
            step=".01"
            min=".01"
            :max="f.cardOutstanding" /></label
        ><button>Pay credit card</button>
      </form>
    </article>
    <article v-else-if="app?.status === 'PENDING'">
      Your request for {{ php(app.requestedLimit) }} is awaiting admin review.
      Refresh after a decision.
    </article>
    <article v-else-if="bank.kyc.status !== 'Verified'">
      Complete KYC verification before applying for credit.
    </article>
    <article v-else>
      <p v-if="app?.status === 'REJECTED'">
        Your previous credit application was declined.
      </p>
      <h2>New credit application</h2>
      <p>
        Approval opens a shared line for a virtual credit card and installment
        loans. Savings stay unchanged until you draw funds.
      </p>
      <form
        @submit.prevent="submit('credit/apply', form, 'Application submitted.')"
      >
        <label
          >Requested limit (₱)<input
            type="number"
            required
            min="100"
            step=".01"
            v-model="form.requestedCreditLimit"
        /></label>
        <label
          >Monthly income (₱)<input
            type="number"
            required
            min="1"
            step=".01"
            v-model="form.monthlyIncome"
        /></label>
        <label
          >Employment<select v-model="form.employmentStatus">
            <option
              v-for="x in ['Employed', 'Self-employed', 'Student', 'Other']"
              :key="x"
            >
              {{ x }}
            </option>
          </select></label
        >
        <label
          >Purpose<input required maxlength="120" v-model="form.purpose"
        /></label>
        <label
          ><input type="checkbox" required v-model="form.termsAccepted" /> I
          agree to account review and credit card issuance upon approval.</label
        >
        <button>Submit for review</button>
      </form>
    </article>
    <article>
      <h2>{{ f ? "Draw an installment loan" : "Loan calculator" }}</h2>
      <form
        @submit.prevent="submit('loans/calculate', deal, 'Estimate ready.')"
      >
        <label
          >Loan type<select v-model="deal.kind">
            <option>Personal</option>
            <option>Auto</option>
            <option>Home</option>
          </select></label
        >
        <label
          >Term<select v-model="deal.months">
            <option v-for="m in [6, 12, 24, 36, 60]" :key="m" :value="m">
              {{ m }} months
            </option>
          </select></label
        >
        <label
          >Amount (₱)<input
            v-model="deal.amount"
            required
            type="number"
            min="100"
            step=".01"
        /></label>
        <button>Calculate</button>
      </form>
      <div v-if="estimate" class="space-y-3 mt-3">
        <p>
          5.50% flat per year · {{ php(estimate.monthly) }} monthly ·
          {{ php(estimate.total) }} total. Last payment adjusts for rounding.
        </p>
        <template v-if="f"
          ><label
            ><input type="checkbox" v-model="deal.termsAccepted" /> I accept
            this repayment schedule.</label
          >
          <button
            :disabled="!deal.termsAccepted || +deal.amount > +f.availableCredit"
            @click="submit('loans/drawdown', deal, 'Loan credited to savings.')"
          >
            Draw {{ php(deal.amount) }}
          </button></template
        >
      </div>
    </article>
    <h2>My loans</h2>
    <p v-if="!bank.loans.length">No loans yet.</p>
    <article v-for="l in bank.loans" :key="l.id">
      <h2>{{ l.kind }} · {{ l.overdue ? "Overdue" : l.status }}</h2>
      <p class="break-all">{{ l.id }}</p>
      <p>
        {{ php(l.remaining_balance) }} remaining · {{ l.interest_rate }}% ·
        {{ l.term_months }} months
      </p>
      <p v-if="l.principalLeft != null">
        Principal {{ php(l.principalLeft) }} · Interest
        {{ php(l.interestLeft) }}
      </p>
      <form
        v-if="l.status === 'active'"
        @submit.prevent="
          submit(
            'loans/' + l.id + '/repay',
            { amount: pay[l.id] },
            'Loan payment posted.',
          )
        "
      >
        <label
          >Due {{ l.due?.slice(0, 10) }} · Payment from savings (₱)<input
            type="number"
            required
            min=".01"
            step=".01"
            :max="l.remaining_balance"
            v-model="pay[l.id]"
        /></label>
        <button>Make payment</button>
      </form>
      <button @click="view(l.id)">Statements</button>
      <div v-if="statement?.id === l.id" class="space-y-2">
        <a
          class="underline"
          :href="'/api/v1/loans/' + l.id + '/statements?format=pdf'"
          download
          >Download PDF</a
        >
        <p v-for="i in statement.installments" :key="i.id">
          {{ i.due.slice(0, 10) }} · {{ php(i.paid) }} paid of
          {{ php(+i.principal + +i.interest) }}
        </p>
        <h2>Payments</h2>
        <p v-for="p in statement.payments" :key="p.reference" class="break-all">
          {{ php(p.amount) }} · {{ p.reference }}
        </p>
      </div>
    </article>
  </section>
</template>
<style scoped>
.credit {
  font-size: 14px;
}
.credit article {
  background: #152238;
  color: #f1f5f9;
  border-radius: 18px;
  padding: 20px;
  display: grid;
  gap: 12px;
  overflow-wrap: anywhere;
}
.credit h2 {
  font-weight: 700;
  font-size: 17px;
}
.credit form {
  display: grid;
  gap: 12px;
}
.credit input:not([type="checkbox"]),
.credit select {
  display: block;
  width: 100%;
  margin-top: 4px;
  background: #081425;
  color: white;
  border: 1px solid #36465c;
  padding: 10px;
  border-radius: 10px;
}
.credit button {
  padding: 10px 16px;
  background: #10b981;
  color: #031c19;
  font-weight: 700;
  border-radius: 12px;
}
.credit button:disabled {
  opacity: 0.45;
}
</style>
