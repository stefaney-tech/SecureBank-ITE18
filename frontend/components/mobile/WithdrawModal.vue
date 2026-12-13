<script setup>
import { ref, computed, watch, onUnmounted } from "vue";
import { useAccountStore } from "~/stores/accountStore";
const props = defineProps({ isOpen: Boolean });
const emit = defineEmits(["close"]);
const bank = useAccountStore();
const channel = ref("Cardless ATM"),
  amount = ref(""),
  error = ref(""),
  code = ref(""),
  now = ref(Date.now()),
  loading = ref(false);
const atm = computed(() => channel.value === "Cardless ATM");
const requests = computed(() => bank.account.withdrawals || []);
const pending = computed(() =>
  requests.value.find((x) => x.status === "Pending"),
);
const php = (x) =>
  Number(x || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
  });
const date = (x) =>
  new Date(x).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    dateStyle: "medium",
    timeStyle: "short",
  });
let timer;
async function refresh() {
  loading.value = true;
  const r = await bank.hydrateFromApi();
  loading.value = false;
  error.value = r.ok ? "" : r.error;
}
watch(
  () => props.isOpen,
  (open) => {
    clearInterval(timer);
    code.value = "";
    amount.value = "";
    error.value = "";
    if (open) {
      now.value = Date.now();
      timer = setInterval(() => (now.value = Date.now()), 1000);
      refresh();
    }
  },
  { immediate: true },
);
onUnmounted(() => clearInterval(timer));
async function request() {
  const r = await bank.withdrawFunds({
    channel: channel.value,
    amount: String(amount.value),
  });
  if (!r.ok) {
    error.value = r.error;
    return;
  }
  error.value = "";
  code.value = r.code || "";
  amount.value = "";
}
async function cancel() {
  if (!confirm("Cancel this withdrawal and release the reserved funds?"))
    return;
  const r = await bank.send("transactions", {
    action: "cancel_cash",
    reference: pending.value.reference,
  });
  if (!r.ok) {
    error.value = r.error;
    return;
  }
  code.value = "";
  error.value = "";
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
      aria-label="Cash withdrawal"
      class="w-full max-w-sm max-h-[86dvh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white p-6 space-y-4 text-sm"
    >
      <button aria-label="Close" class="float-right" @click="emit('close')">
        ✕
      </button>
      <h2 class="font-bold text-lg">Cash Withdrawal</h2>
      <p class="text-xs text-slate-500 dark:text-slate-400">
        Simulation · No fees · ₱500 maintaining balance
      </p>
      <div class="rounded-xl bg-emerald-500/10 p-3 text-xs">
        Balance {{ php(bank.account.balance) }} · Reserved
        {{ php(bank.account.reserved) }}
        <p class="font-bold mt-1">
          Available to spend {{ php(bank.account.spendable) }}
        </p>
      </div>
      <p v-if="error" class="text-rose-500" role="alert">{{ error }}</p>
      <p v-if="loading">Checking account…</p>
      <template v-else-if="pending">
        <div v-if="now >= Date.parse(pending.expiresAt)">
          Request expired. Refresh to update the balance.
        </div>
        <template v-else>
          <b>Pending collection · {{ pending.reference }}</b>
          <p>
            {{ pending.channel }} · {{ php(pending.amount) }}<br />Expires
            {{ date(pending.expiresAt) }} PHT
          </p>
          <template v-if="pending.channel === 'Cardless ATM'">
            <div v-if="code" class="p-4 bg-emerald-500/10 rounded-xl">
              One-time code
              <strong class="tracking-widest text-xl">{{ code }}</strong>
              <p class="text-xs">
                Note the code before leaving. It is shown only once.
              </p>
            </div>
            <p v-else>
              Use your original code. If you lost it, cancel and request a new
              one.
            </p>
            <NuxtLink
              to="/atm"
              class="block bg-emerald-500 rounded-xl p-3 text-center text-slate-950 font-bold"
              >Open simulated ATM</NuxtLink
            >
          </template>
          <p v-else>
            Present your reference ID at the counter. Funds stay reserved until
            release, cancellation or expiry.
          </p>
          <button
            :disabled="bank.apiSyncing"
            class="text-rose-500"
            @click="cancel"
          >
            Cancel withdrawal
          </button>
        </template>
      </template>
      <form v-else class="space-y-4" @submit.prevent="request">
        <p>Cash-out channel</p>
        <div class="flex gap-2">
          <button
            v-for="x in ['Cardless ATM', 'Over-the-counter']"
            :key="x"
            type="button"
            class="flex-1 rounded-xl border py-3 text-xs font-semibold"
            :class="
              x === channel
                ? 'border-emerald-500 text-emerald-500 bg-emerald-500/10'
                : 'border-slate-500/30'
            "
            @click="channel = x"
          >
            {{ x }}
          </button>
        </div>
        <p class="text-xs">
          {{
            atm
              ? "Valid for 15 minutes. Multiples of ₱100, up to ₱10,000 per request and ₱20,000 per day."
              : "Valid for 24 hours. Minimum ₱100. The administrator confirms cash release."
          }}
        </p>
        <div class="flex gap-2">
          <button
            v-for="n in [500, 1000, 2000, 5000]"
            :key="n"
            type="button"
            class="flex-1 bg-slate-500/10 rounded-lg text-xs py-3"
            @click="amount = n"
          >
            ₱{{ n }}
          </button>
        </div>
        <label class="block"
          >Withdrawal amount<input
            v-model="amount"
            required
            type="number"
            min="100"
            :step="atm ? 100 : 0.01"
            class="block mt-2 w-full rounded-xl p-3 bg-slate-100 dark:bg-slate-900"
            placeholder="₱ 0.00"
        /></label>
        <button
          class="w-full bg-emerald-500 text-slate-950 rounded-xl p-3 font-bold"
          :disabled="bank.apiSyncing"
        >
          {{ atm ? "Generate withdrawal code" : "Request counter withdrawal" }}
        </button>
      </form>
      <div class="flex justify-between text-xs">
        <b>Recent requests</b
        ><button
          class="text-emerald-500"
          :disabled="loading || bank.apiSyncing"
          @click="refresh"
        >
          Refresh
        </button>
      </div>
      <div
        v-for="r in requests"
        :key="r.reference"
        class="text-xs border-t border-slate-500/20 pt-2 break-words"
      >
        {{ r.reference }} · {{ php(r.amount) }} ·
        {{
          now >= Date.parse(r.expiresAt) && r.status === "Pending"
            ? "Expired"
            : r.status
        }}
        <p v-if="r.reason">{{ r.reason }}</p>
      </div>
    </section>
  </div>
</template>
