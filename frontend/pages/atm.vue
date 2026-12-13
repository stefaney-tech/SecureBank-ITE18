<script setup>
import { useAccountStore } from "~/stores/accountStore";
const bank = useAccountStore();
const ready = ref(false),
  reference = ref(""),
  code = ref(""),
  amount = ref(""),
  error = ref(""),
  receipt = ref("");
onMounted(async () => {
  const r = await bank.hydrateFromApi();
  if (!r.ok) return navigateTo(r.timeout ? "/login?reason=idle" : "/login");
  ready.value = true;
});
async function redeem() {
  const r = await bank.send("transactions", {
    action: "redeem_cash",
    reference: reference.value.trim(),
    code: code.value,
    amount: String(amount.value),
  });
  code.value = "";
  if (!r.ok) {
    error.value = r.error;
    return;
  }
  receipt.value = r.receipt;
}
</script>
<template>
  <main
    class="min-h-screen grid place-items-center p-5 bg-slate-950 text-white"
  >
    <section class="max-w-sm w-full rounded-3xl bg-slate-800 p-6 space-y-5">
      <p class="text-xs font-bold uppercase tracking-widest text-emerald-400">
        SecureBank · Simulation
      </p>
      <h1 class="font-bold text-xl">Cardless ATM</h1>
      <p v-if="!ready">Checking session…</p>
      <div v-else-if="receipt" class="space-y-2">
        <b>Simulated cash dispensed</b>
        <p>₱{{ amount }} · {{ reference }}</p>
        <p class="break-all text-xs">{{ receipt }}</p>
      </div>
      <form v-else class="space-y-4" @submit.prevent="redeem">
        <p class="text-sm text-slate-300">
          Use the same signed-in account that requested the code.
        </p>
        <label
          >Withdrawal reference<input
            v-model="reference"
            placeholder="WDR-000001"
            required
        /></label>
        <label
          >One-time code<input
            v-model="code"
            type="password"
            inputmode="numeric"
            pattern="[0-9]{6}"
            maxlength="6"
            autocomplete="off"
            required
        /></label>
        <label
          >Amount (₱)<input
            v-model="amount"
            type="number"
            min="100"
            step="100"
            required
        /></label>
        <p role="alert" class="text-rose-400">{{ error }}</p>
        <button
          class="bg-emerald-500 text-slate-950 font-bold w-full p-3 rounded-xl"
          :disabled="bank.apiSyncing"
        >
          Verify and simulate cash release
        </button>
      </form>
      <NuxtLink to="/mobile" class="block text-center text-emerald-400"
        >Return to mobile banking</NuxtLink
      >
    </section>
  </main>
</template>
<style scoped>
label {
  display: block;
  font-size: 14px;
}
input {
  display: block;
  background: #0f172a;
  padding: 12px;
  border-radius: 12px;
  width: 100%;
  margin-top: 6px;
}
</style>
