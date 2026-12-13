<script setup>
import { computed, ref } from "vue";
import {
  AlertCircle,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  SlidersHorizontal,
  Snowflake,
  Unlock,
  X,
} from "lucide-vue-next";
import { useAccountStore } from "~/stores/accountStore";

// Bring in your global state
const accountStore = useAccountStore();

const CARD_CLASS =
  "rounded-[2rem] border border-slate-200 bg-white shadow-sm dark:border-slate-700/60 dark:bg-slate-800 dark:shadow-lg";
const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-slate-100/90 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-900/60 dark:text-white dark:placeholder:text-slate-500";
const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500";

const selectedCardId = ref(accountStore.cards[0]?.id ?? 1);
const showDetails = ref(false);
const copied = ref(false);

// Request Debit Card Modal
const requestModalOpen = ref(false);
const newCardType = ref("Virtual");
const newCardLabel = ref("");
const newOnlineLimit = ref(50000);
const newAtmLimit = ref(0);

// Edit Limits Modal
const limitsModalOpen = ref(false);
const editOnlineLimit = ref(50000);
const editAtmLimit = ref(20000);

// Activate Physical Card Modal
const activateModalOpen = ref(false);
const activationCode = ref("");
const activationError = ref("");

const selectedCard = computed(
  () =>
    accountStore.cards.find((c) => c.id === selectedCardId.value) ??
    accountStore.cards[0],
);

const cardholderName = computed(
  () =>
    `${accountStore.user.first_name.toUpperCase()} ${accountStore.user.last_name.toUpperCase()}`,
);

const revealed = ref("");
const cardNumberGroups = computed(() =>
  showDetails.value && revealed.value
    ? revealed.value.match(/.{4}/g)
    : [
        "****",
        "****",
        "****",
        selectedCard.value?.cardNumber?.slice(-4) || "****",
      ],
);
const balanceLabel = computed(() =>
  selectedCard.value?.fundingType === "CREDIT"
    ? "Available credit"
    : "Spendable savings",
);
const balanceText = computed(() =>
  Number(
    (selectedCard.value?.fundingType === "CREDIT"
      ? accountStore.credit?.facility?.availableCredit
      : accountStore.account.spendable) ?? 0,
  ).toLocaleString("en-PH", { style: "currency", currency: "PHP" }),
);
const onlinePct = computed(() => {
  const limit = selectedCard.value?.dailyOnlineLimit || 1;
  return Math.min(
    100,
    Math.round(((selectedCard.value?.spentToday?.online || 0) / limit) * 100),
  );
});

const atmPct = computed(() => {
  const limit = selectedCard.value?.dailyAtmLimit || 1;
  return Math.min(
    100,
    Math.round(((selectedCard.value?.spentToday?.atm || 0) / limit) * 100),
  );
});

const formatCompactPHP = (value) => {
  const num = Number(value) || 0;
  if (num >= 1000 && num % 1000 === 0) return `₱${num / 1000}k`;
  return `₱${num.toLocaleString("en-PH")}`;
};

const selectCard = (id) => {
  hide();
  selectedCardId.value = id;
};
const copyCardNumber = async () => {
  if (!revealed.value || !showDetails.value) return;
  const version = generation;
  try {
    await navigator.clipboard.writeText(revealed.value);
  } catch {
    alert("Clipboard unavailable. Select the displayed number to copy it.");
    return;
  }
  if (version !== generation) return;
  copied.value = true;
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => (copied.value = false), 1800);
};
const toggleFreeze = () => {
  if (!selectedCard.value) return;
  accountStore.toggleCardFreeze(selectedCard.value.id);
};

const openLimitsModal = () => {
  if (!selectedCard.value) return;
  editOnlineLimit.value = selectedCard.value.dailyOnlineLimit;
  editAtmLimit.value = selectedCard.value.dailyAtmLimit;
  limitsModalOpen.value = true;
};

const saveLimits = async () => {
  if (!selectedCard.value) return;
  const saved = await accountStore.updateCardLimits({
    cardId: selectedCard.value.id,
    dailyOnlineLimit: editOnlineLimit.value,
    dailyAtmLimit: editAtmLimit.value,
  });
  if (saved.ok) limitsModalOpen.value = false;
};

const openRequestModal = () => {
  newCardType.value = "Virtual";
  newCardLabel.value = "";
  newOnlineLimit.value = 50000;
  newAtmLimit.value = 0;
  requestModalOpen.value = true;
};

const submitRequestCard = async () => {
  const created = await accountStore.requestCard({
    type: newCardType.value,
    label: newCardLabel.value,
    dailyOnlineLimit: newOnlineLimit.value,
    dailyAtmLimit: newAtmLimit.value,
  });
  if (!created.ok) return;
  selectedCardId.value = created.id;
  showDetails.value = false;
  requestModalOpen.value = false;
};

const openActivateModal = () => {
  activationCode.value = "";
  activationError.value = "";
  activateModalOpen.value = true;
};

const submitActivation = async () => {
  activationError.value = "";
  if (!selectedCard.value) return;
  const res = await accountStore.activateCard({
    cardId: selectedCard.value.id,
    verificationCode: activationCode.value,
  });
  if (!res.ok) {
    activationError.value = res.error;
    return;
  }
  activateModalOpen.value = false;
};
const expiry = ref(""),
  secret = ref(""),
  ask = ref(false);
const route = useRoute();
let hideTimer,
  copyTimer,
  generation = 0;
function hide() {
  generation++;
  clearTimeout(hideTimer);
  clearTimeout(copyTimer);
  ask.value = false;
  secret.value = "";
  expiry.value = "";
  revealed.value = "";
  copied.value = false;
  showDetails.value = false;
}
watch(
  [
    () => selectedCard.value?.id,
    () => selectedCard.value?.status,
    () => route.fullPath,
  ],
  hide,
  { flush: "sync" },
);
function visibility() {
  if (document.hidden) hide();
}
onMounted(() => {
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", hide);
});
onDeactivated(hide);
onUnmounted(() => {
  hide();
  document.removeEventListener("visibilitychange", visibility);
  window.removeEventListener("pagehide", hide);
});
async function reveal() {
  if (!selectedCard.value || accountStore.apiSyncing) return;
  const id = selectedCard.value.id,
    version = ++generation;
  const pending = accountStore.notify("cards/" + id + "/details", {
    password: secret.value,
  });
  secret.value = "";
  const r = await pending;
  if (
    version !== generation ||
    !ask.value ||
    !r.ok ||
    selectedCard.value?.id !== id ||
    document.hidden
  )
    return;
  if (
    !/^\d{16}$/.test(r.cardNumber) ||
    !r.cardNumber.endsWith(selectedCard.value.cardNumber.slice(-4)) ||
    !r.expiry
  ) {
    hide();
    alert("Card details unavailable. Check the updated backend build.");
    return;
  }
  expiry.value = r.expiry;
  revealed.value = r.cardNumber;
  showDetails.value = true;
  ask.value = false;
  hideTimer = setTimeout(hide, 30000);
}
</script>

<template>
  <div class="flex w-full flex-col gap-6 animate-in fade-in duration-300">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-white">
          Card Management
        </h1>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Manage your virtual and physical cards
        </p>
      </div>
      <span
        class="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      >
        {{ accountStore.cards.length }}
        {{ accountStore.cards.length === 1 ? "Card" : "Cards" }}
      </span>
    </header>
    <p v-if="accountStore.kyc.status !== 'Verified'">
      Your debit card will be available after KYC approval.
    </p>
    <template v-else>
      <div
        v-if="selectedCard"
        class="flex flex-wrap justify-between items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm"
      >
        <span>{{ balanceLabel }}</span
        ><strong class="text-emerald-700 dark:text-emerald-300">{{
          balanceText
        }}</strong>
      </div>
      <div class="flex flex-col w-full min-w-0 gap-2" aria-label="Select card">
        <button
          v-for="card in accountStore.cards"
          :key="card.id"
          type="button"
          :aria-pressed="selectedCard?.id === card.id"
          @click="selectCard(card.id)"
          :class="`flex min-w-0 w-full text-left items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${FOCUS_RING} ${
            selectedCard?.id === card.id
              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800'
          }`"
        >
          <span
            :class="`shrink-0 h-2 w-2 rounded-full ${
              card.status === 'Active'
                ? 'bg-emerald-500'
                : card.status === 'Frozen'
                  ? 'bg-sky-400'
                  : 'bg-amber-400'
            }`"
          ></span>
          <span class="min-w-0 flex-1 break-words">{{ card.label }}</span>
          <span class="font-mono text-[11px] opacity-70"
            >••{{ card.cardNumber.slice(-4) }}</span
          >
          <span
            class="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] dark:bg-slate-700/70"
            >{{ card.type }}</span
          >
        </button>
      </div>

      <div class="grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-3">
        <!-- VIRTUAL / PHYSICAL CARD DISPLAY -->
        <div
          :class="`${CARD_CLASS} min-w-0 p-4 xl:col-span-2 flex flex-col items-center justify-center`"
        >
          <!-- The card face stays rich emerald when Active, or frosted slate when Frozen -->
          <div
            :class="`sb-face relative w-full max-w-md rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xl border border-white/20 transition-all duration-300 ${
              selectedCard?.status === 'Frozen' ? 'grayscale opacity-90' : ''
            }`"
          >
            <div
              :class="`absolute inset-0 z-0 transition-colors duration-300 ${
                selectedCard?.status === 'Frozen'
                  ? 'bg-gradient-to-br from-slate-500 via-slate-700 to-slate-900 opacity-95'
                  : 'bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-900 opacity-90'
              }`"
            ></div>

            <!-- Frosted overlay badge when Frozen or Pending Activation -->
            <div
              v-if="selectedCard?.status === 'Frozen'"
              class="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/25 backdrop-blur-[2px] pointer-events-none"
            >
              <span
                class="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-slate-900/70 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-sky-200 shadow-lg"
              >
                <Snowflake class="h-3.5 w-3.5" /> Frozen
              </span>
            </div>
            <div
              v-else-if="selectedCard?.status === 'Pending Activation'"
              class="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/25 backdrop-blur-[2px] pointer-events-none"
            >
              <span
                class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-slate-900/75 px-3.5 py-1 text-xs font-semibold uppercase tracking-widest text-amber-300 shadow-lg"
              >
                <KeyRound class="h-3.5 w-3.5" /> Pending Activation
              </span>
            </div>

            <div class="relative z-10 flex justify-between items-start w-full">
              <div>
                <span
                  class="text-xl font-bold tracking-widest text-white drop-shadow-md"
                  >SecureBank</span
                >
                <p
                  class="text-[10px] uppercase tracking-widest text-white/75 mt-0.5"
                >
                  {{ selectedCard?.fundingType }} • {{ selectedCard?.type }}
                </p>
              </div>
              <CreditCard class="h-8 w-8 text-white/80" />
            </div>

            <div class="relative z-10 w-full mt-auto pt-4">
              <div class="sb-digits">
                <span v-for="(group, idx) in cardNumberGroups" :key="idx">{{
                  group
                }}</span>
              </div>
              <div class="sb-fields">
                <div>
                  <small>Cardholder</small><strong>{{ cardholderName }}</strong>
                </div>
                <div>
                  <small>Expires</small
                  ><strong>{{ showDetails ? expiry : "••/••" }}</strong>
                </div>
              </div>
            </div>
          </div>
          <div
            v-if="showDetails"
            class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs w-full max-w-md"
          >
            <span>Demo number · hides after 30s</span>
            <button
              type="button"
              class="text-emerald-700 dark:text-emerald-300"
              @click="copyCardNumber"
            >
              {{ copied ? "Copied" : "Copy number" }}
            </button>
          </div>
          <form
            v-if="ask"
            @submit.prevent="reveal"
            @keydown.esc="hide"
            class="mt-4 w-full max-w-md rounded-xl bg-slate-900 p-4 space-y-3 text-white text-sm"
          >
            <label
              >Confirm your password to reveal the demo number and expiry.
              <input
                aria-label="Confirm password"
                type="password"
                autocomplete="current-password"
                required
                v-model="secret"
                class="block mt-2 bg-slate-950 p-3 rounded w-full"
            /></label>
            <button
              :disabled="accountStore.apiSyncing"
              class="text-emerald-300 mr-4"
            >
              Verify</button
            ><button type="button" @click="hide">Cancel</button>
          </form>
          <div class="mt-4 flex flex-wrap gap-3 w-full max-w-md">
            <button
              v-if="selectedCard?.status === 'Pending Activation'"
              type="button"
              @click="openActivateModal"
              :class="`flex-1 flex items-center justify-center gap-2 rounded-xl bg-amber-500/15 border border-amber-500/30 py-3 text-sm font-medium text-amber-700 hover:bg-amber-500/25 transition-colors dark:text-amber-300 ${FOCUS_RING}`"
            >
              <KeyRound class="h-4 w-4" /> Activate Card
            </button>

            <button
              v-else
              type="button"
              @click="toggleFreeze"
              :class="`flex-1 flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium transition-colors ${FOCUS_RING} ${
                selectedCard?.status === 'Frozen'
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/20 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400'
              }`"
            >
              <Unlock
                v-if="selectedCard?.status === 'Frozen'"
                class="h-4 w-4"
              />
              <Lock v-else class="h-4 w-4" />
              {{
                selectedCard?.status === "Frozen"
                  ? "Unfreeze Card"
                  : "Freeze Card"
              }}
            </button>

            <button
              type="button"
              @click="showDetails || ask ? hide() : (ask = true)"
              :class="`flex-1 flex items-center justify-center gap-2 rounded-xl bg-slate-100 border border-slate-200 py-3 text-sm font-medium text-slate-900 hover:bg-slate-200 transition-colors dark:bg-white/5 dark:border-slate-600 dark:text-white dark:hover:bg-white/10 ${FOCUS_RING}`"
            >
              <Eye v-if="showDetails" class="h-4 w-4" />
              <EyeOff v-else class="h-4 w-4" />
              {{
                showDetails ? "Hide Details" : ask ? "Cancel" : "Show Details"
              }}
            </button>
          </div>
        </div>

        <!-- CARD SETTINGS -->
        <div class="flex flex-col gap-6">
          <div :class="`${CARD_CLASS} p-6`">
            <div class="flex items-center justify-between mb-4">
              <h3
                class="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Spending Limits
              </h3>
              <button
                type="button"
                @click="openLimitsModal"
                :class="`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10 transition-colors dark:text-emerald-400 ${FOCUS_RING}`"
              >
                <SlidersHorizontal class="h-3.5 w-3.5" />
                Edit Limits
              </button>
            </div>
            <div class="space-y-4">
              <div>
                <div class="flex justify-between text-xs mb-2">
                  <span class="text-slate-500 dark:text-slate-400"
                    >Online Purchases</span
                  >
                  <span
                    class="text-emerald-700 dark:text-emerald-400 font-mono"
                  >
                    {{ formatCompactPHP(selectedCard?.spentToday?.online) }} /
                    {{ formatCompactPHP(selectedCard?.dailyOnlineLimit) }}
                  </span>
                </div>
                <div
                  class="w-full bg-slate-200 dark:bg-slate-700/50 rounded-full h-1.5 overflow-hidden"
                >
                  <div
                    class="bg-emerald-500 h-1.5 rounded-full transition-all duration-300"
                    :style="{ width: `${onlinePct}%` }"
                  ></div>
                </div>
              </div>
              <div>
                <div class="flex justify-between text-xs mb-2">
                  <span class="text-slate-500 dark:text-slate-400"
                    >ATM Withdrawals</span
                  >
                  <span
                    class="text-emerald-700 dark:text-emerald-400 font-mono"
                  >
                    {{ formatCompactPHP(selectedCard?.spentToday?.atm) }} /
                    {{ formatCompactPHP(selectedCard?.dailyAtmLimit) }}
                  </span>
                </div>
                <div
                  class="w-full bg-slate-200 dark:bg-slate-700/50 rounded-full h-1.5 overflow-hidden"
                >
                  <div
                    class="bg-emerald-500 h-1.5 rounded-full transition-all duration-300"
                    :style="{ width: `${atmPct}%` }"
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            @click="openRequestModal"
            :class="`flex items-center justify-center gap-2 w-full rounded-[1.5rem] border border-dashed border-slate-300 bg-slate-50 p-6 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-all dark:border-slate-600 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-white ${FOCUS_RING}`"
          >
            <Plus class="h-5 w-5" />
            <span class="font-medium text-sm">Request Debit Card</span>
          </button>
        </div>
      </div>

      <!-- MODALS (Teleported to body so mobile & desktop center cleanly) -->
      <Teleport to="body">
        <!-- Request Debit Card Modal -->
        <div
          v-if="requestModalOpen"
          role="dialog"
          aria-modal="true"
          aria-label="Request Debit Card"
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
          @click.self="requestModalOpen = false"
        >
          <div
            class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800"
          >
            <div
              class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60"
            >
              <h2
                class="text-base font-semibold text-slate-900 dark:text-white"
              >
                Request Debit Card
              </h2>
              <button
                type="button"
                @click="requestModalOpen = false"
                class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X class="h-5 w-5" />
              </button>
            </div>
            <form @submit.prevent="submitRequestCard" class="space-y-4 p-6">
              <div>
                <label
                  class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >Card Type</label
                >
                <div class="grid grid-cols-2 gap-2">
                  <button
                    v-for="typeOption in ['Virtual', 'Physical']"
                    :key="typeOption"
                    type="button"
                    @click="
                      newCardType = typeOption;
                      newAtmLimit = typeOption === 'Virtual' ? 0 : 20000;
                    "
                    :class="`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                      newCardType === typeOption
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300'
                    }`"
                  >
                    {{ typeOption }} Debit
                  </button>
                </div>
                <p
                  class="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500"
                >
                  {{
                    newCardType === "Physical"
                      ? "Physical cards start as Pending Activation until activated."
                      : "Virtual cards are active immediately for online use."
                  }}
                </p>
              </div>

              <div>
                <label
                  for="card-nickname"
                  class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >Card Nickname</label
                >
                <input
                  id="card-nickname"
                  v-model="newCardLabel"
                  type="text"
                  placeholder="e.g. Online Shopping or Travel"
                  :class="INPUT_CLASS"
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label
                    for="req-online-limit"
                    class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >Online Limit (₱)</label
                  >
                  <input
                    id="req-online-limit"
                    v-model.number="newOnlineLimit"
                    type="number"
                    min="1000"
                    step="1000"
                    :class="`${INPUT_CLASS} font-mono`"
                  />
                </div>
                <div>
                  <label
                    for="req-atm-limit"
                    class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                    >ATM Limit (₱)</label
                  >
                  <input
                    id="req-atm-limit"
                    :disabled="newCardType === 'Virtual'"
                    v-model.number="newAtmLimit"
                    type="number"
                    min="1000"
                    step="1000"
                    :class="`${INPUT_CLASS} font-mono`"
                  />
                </div>
              </div>

              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  @click="requestModalOpen = false"
                  class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Issue Card
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Edit Spending Limits Modal -->
        <div
          v-if="limitsModalOpen"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Spending Limits"
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
          @click.self="limitsModalOpen = false"
        >
          <div
            class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800"
          >
            <div
              class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60"
            >
              <h2
                class="text-base font-semibold text-slate-900 dark:text-white"
              >
                Edit Spending Limits
              </h2>
              <button
                type="button"
                @click="limitsModalOpen = false"
                class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X class="h-5 w-5" />
              </button>
            </div>
            <form @submit.prevent="saveLimits" class="space-y-5 p-6">
              <div>
                <div class="flex justify-between text-xs font-medium mb-2">
                  <label
                    for="online-limit-range"
                    class="text-slate-600 dark:text-slate-300"
                    >Daily Online Purchases</label
                  >
                  <span class="font-mono text-emerald-700 dark:text-emerald-400"
                    >₱{{
                      Number(editOnlineLimit).toLocaleString("en-PH")
                    }}</span
                  >
                </div>
                <input
                  id="online-limit-range"
                  v-model.number="editOnlineLimit"
                  type="range"
                  min="0"
                  max="50000"
                  step="100"
                  class="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div class="flex justify-between text-xs font-medium mb-2">
                  <label
                    for="atm-limit-range"
                    class="text-slate-600 dark:text-slate-300"
                    >Daily ATM Withdrawals</label
                  >
                  <span class="font-mono text-emerald-700 dark:text-emerald-400"
                    >₱{{ Number(editAtmLimit).toLocaleString("en-PH") }}</span
                  >
                </div>
                <input
                  id="atm-limit-range"
                  v-model.number="editAtmLimit"
                  type="range"
                  min="0"
                  max="20000"
                  step="100"
                  :disabled="selectedCard?.type === 'Virtual'"
                  class="w-full accent-emerald-500"
                />
              </div>

              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  @click="limitsModalOpen = false"
                  class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Save Limits
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Activate Physical Card Modal -->
        <div
          v-if="activateModalOpen"
          role="dialog"
          aria-modal="true"
          aria-label="Activate Physical Card"
          class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm dark:bg-slate-950/80"
          @click.self="activateModalOpen = false"
        >
          <div
            class="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-slate-800"
          >
            <div
              class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700/60"
            >
              <h2
                class="text-base font-semibold text-slate-900 dark:text-white"
              >
                Activate Physical Card
              </h2>
              <button
                type="button"
                @click="activateModalOpen = false"
                class="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X class="h-5 w-5" />
              </button>
            </div>
            <form @submit.prevent="submitActivation" class="space-y-4 p-6">
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Enter the last 4 digits of your physical card (<span
                  class="font-mono font-semibold text-slate-700 dark:text-slate-200"
                  >{{ selectedCard?.cardNumber.slice(-4) }}</span
                >) to activate.
              </p>
              <div
                v-if="activationError"
                class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400"
              >
                <AlertCircle class="h-4 w-4 shrink-0" />
                <p>{{ activationError }}</p>
              </div>
              <div>
                <label
                  for="activation-pin"
                  class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >Last 4 digits (demo)</label
                >
                <input
                  id="activation-pin"
                  v-model="activationCode"
                  type="text"
                  maxlength="4"
                  placeholder="e.g. 1234"
                  :class="`${INPUT_CLASS} font-mono tracking-widest`"
                />
              </div>
              <div class="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  @click="activateModalOpen = false"
                  class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Activate Now
                </button>
              </div>
            </form>
          </div>
        </div>
      </Teleport>
    </template>
  </div>
</template>

<style scoped>
.sb-face {
  container-type: inline-size;
  aspect-ratio: 1.586;
  min-height: 180px;
  padding: clamp(12px, 4vw, 22px);
  height: auto;
}
.sb-digits {
  display: flex;
  justify-content: space-between;
  gap: 4px;
  font: 500 clamp(12px, 6cqw, 24px) monospace;
  letter-spacing: 0.06em;
  color: white;
}
.sb-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  color: white;
  margin-top: 12px;
}
.sb-fields small,
.sb-fields strong {
  display: block;
}
.sb-fields small {
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-size: 10px;
  color: #dcfce7;
}
.sb-fields strong {
  font-size: clamp(11px, 4cqw, 15px);
  overflow-wrap: anywhere;
}
</style>
