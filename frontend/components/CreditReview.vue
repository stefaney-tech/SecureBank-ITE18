<script setup>
import { useAccountStore } from "~/stores/accountStore";
const bank = useAccountStore(),
  limits = reactive({});
async function review(r, decision) {
  const approvedCreditLimit = limits[r.id] ?? r.recommendedLimit;
  if (
    !confirm(
      decision +
        " • " +
        r.user.fullName +
        (decision === "APPROVED" ? " • ₱" + approvedCreditLimit : "") +
        "?",
    )
  )
    return;
  await bank.notify(
    "v1/admin/credit/" + r.id + "/decision",
    { decision, approvedCreditLimit },
    "PATCH",
  );
}
</script>
<template>
  <section class="rounded-2xl bg-slate-800 text-white p-5 space-y-3 text-sm">
    <h2 class="font-bold">
      Credit applications · {{ bank.credit?.reviews?.length || 0 }}
      <button class="ml-3 text-emerald-300" @click="bank.hydrateFromApi()">
        Refresh
      </button>
    </h2>
    <div
      v-for="r in bank.credit?.reviews"
      :key="r.id"
      class="border-t border-slate-600 pt-3 space-y-2"
    >
      <strong>{{ r.user.fullName }} · {{ r.riskTier }} risk</strong>
      <p>
        {{ r.assessment.employment }} · Income ₱{{ r.assessment.income }} ·
        {{ r.assessment.purpose }}
      </p>
      <p>
        {{ r.assessment.tenure }} days open · ADB ₱{{ r.assessment.adb }} over
        {{ r.assessment.days }} day(s) · {{ r.assessment.transactions }} entries
      </p>
      <p>
        Requested ₱{{ r.requestedLimit }} · Recommended ceiling ₱{{
          r.recommendedLimit
        }}
      </p>
      <label
        >Limit ₱
        <input
          type="number"
          class="bg-slate-950 rounded p-2 w-32"
          :value="limits[r.id] ?? r.recommendedLimit"
          @input="limits[r.id] = $event.target.value"
      /></label>
      <button
        class="p-2 text-emerald-300 disabled:opacity-40"
        :disabled="+r.recommendedLimit < 100"
        @click="review(r, 'APPROVED')"
      >
        Approve
      </button>
      <button class="p-2 text-rose-300" @click="review(r, 'REJECTED')">
        Reject
      </button>
    </div>
  </section>
</template>
