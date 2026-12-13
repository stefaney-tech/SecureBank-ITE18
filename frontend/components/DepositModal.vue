<script setup>
import { ref, computed, watch } from "vue";
import { useAccountStore } from "~/stores/accountStore";
const props = defineProps({ isOpen: Boolean });
const emit = defineEmits(["close"]);
const bank = useAccountStore();
const amount = ref(""),
  error = ref(""),
  loading = ref(false);
const opening = computed(
  () => !bank.transactions.some((x) => Number(x.amount) > 0),
);
const pending = computed(() =>
  bank.deposits.find((x) => x.status === "PENDING"),
);
const eligible = computed(
  () =>
    bank.kyc.status === "Verified" &&
    bank.account.status === "active" &&
    bank.user.role === "CUSTOMER",
);
const php = (v) =>
  Number(v).toLocaleString("en-PH", { style: "currency", currency: "PHP" });
async function refresh() {
  loading.value = true;
  const r = await bank.hydrateFromApi();
  error.value = r.ok ? "" : r.error;
  loading.value = false;
}
watch(
  () => props.isOpen,
  (v) => {
    if (v) {
      amount.value = "";
      refresh();
    }
  },
  { immediate: true },
);
async function submit() {
  error.value = "";
  const r = await bank.depositFunds(
    String(amount.value),
    opening.value ? "Opening" : "Counter",
  );
  if (!r.ok) error.value = r.error;
  else amount.value = "";
}
</script>
<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-[250] grid place-items-center bg-slate-950/70 p-4"
    @click.self="emit('close')"
  >
    <section
      role="dialog"
      aria-label="Deposit funds"
      class="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white p-6 space-y-4"
    >
      <button
        type="button"
        aria-label="Close"
        class="float-right"
        @click="emit('close')"
      >
        ✕
      </button>
      <h2 class="text-lg font-bold">Deposit funds</h2>
      <p class="text-xs">
        {{ bank.account.account_number }} · {{ php(bank.account.balance) }}
      </p>
      <p v-if="error" role="alert" class="text-rose-500 text-sm">{{ error }}</p>
      <p v-if="loading">Checking account…</p>
      <div
        v-else-if="pending"
        role="status"
        class="p-4 rounded-xl bg-amber-500/10 space-y-2 text-sm"
      >
        <b>Pending verification · {{ pending.reference }}</b>
        <p>
          {{
            pending.method === "Opening"
              ? "Initial opening deposit"
              : "Over-the-counter deposit"
          }}
          · {{ php(pending.amount) }}
        </p>
        <p>
          Present this reference and the exact simulated cash amount at the
          counter. Your balance changes only after approval.
        </p>
      </div>
      <p v-else-if="!eligible" class="text-sm">
        Deposits require an active customer account with approved KYC.
      </p>
      <form v-else @submit.prevent="submit" class="space-y-4">
        <fieldset class="space-y-2 text-sm">
          <legend class="mb-2 font-semibold">Deposit type</legend>
          <label class="block" :class="{ 'opacity-50': !opening }"
            ><input type="radio" :checked="opening" :disabled="!opening" />
            Initial opening deposit</label
          >
          <label class="block" :class="{ 'opacity-50': opening }"
            ><input type="radio" :checked="!opening" :disabled="opening" />
            Over-the-counter deposit</label
          >
        </fieldset>
        <p class="text-xs">
          {{
            opening
              ? "First funding requires at least ₱500."
              : "Account already funded. Use a regular counter deposit."
          }}
          Both require cash verification at the simulated counter.
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            v-for="n in [500, 1000, 5000]"
            :key="n"
            class="flex-1 text-xs rounded-lg bg-slate-500/10 py-3"
            @click="amount = n"
          >
            ₱{{ n }}
          </button>
        </div>
        <label class="block text-sm"
          >Amount (₱)<input
            v-model="amount"
            required
            type="number"
            step="0.01"
            :min="opening ? 500 : 0.01"
            class="mt-2 rounded-xl p-3 w-full bg-slate-100 dark:bg-slate-900"
        /></label>
        <button
          :disabled="bank.apiSyncing"
          class="bg-emerald-500 rounded-xl p-3 text-slate-950 w-full font-semibold disabled:opacity-50"
        >
          Submit deposit request
        </button>
      </form>
      <div class="flex justify-between text-sm">
        <b>Recent requests</b
        ><button
          class="text-emerald-500"
          :disabled="loading || bank.apiSyncing"
          @click="refresh"
        >
          Refresh
        </button>
      </div>
      <article
        v-for="d in bank.deposits"
        :key="d.id"
        class="border-t border-slate-500/20 pt-2 text-xs break-words"
      >
        {{ d.reference }} · {{ php(d.amount) }} · {{ d.status }}
        <p v-if="d.reason">Reason · {{ d.reason }}</p>
        <p v-if="d.receipt" class="break-all">Receipt · {{ d.receipt }}</p>
      </article>
    </section>
  </div>
</template>
