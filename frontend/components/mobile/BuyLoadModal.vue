<script setup>
import { computed, ref, watch } from 'vue';
import { AlertCircle, Check, Smartphone, X } from 'lucide-vue-next';
import { useAccountStore, MINIMUM_BALANCE } from '~/stores/accountStore';

const props = defineProps({
  isOpen: Boolean,
});

const emit = defineEmits(['close']);
const accountStore = useAccountStore();

const NETWORKS = [
  {
    id: 'Globe',
    promos: [
      { name: 'Regular 50', desc: '₱50 airtime load', amount: 50 },
      { name: 'Go+99', desc: '8GB all-access + Unli Texts (7d)', amount: 99 },
      { name: 'GoEXTRA149', desc: '10GB + Unli All-Net Calls (7d)', amount: 149 },
      { name: 'Regular 300', desc: '₱300 airtime load', amount: 300 },
    ],
  },
  {
    id: 'Smart',
    promos: [
      { name: 'Regular 50', desc: '₱50 airtime load', amount: 50 },
      { name: 'Power All 99', desc: '8GB data + Unli TikTok (7d)', amount: 99 },
      { name: 'Magic Data 199', desc: '6GB non-expiring data', amount: 199 },
      { name: 'Regular 300', desc: '₱300 airtime load', amount: 300 },
    ],
  },
  {
    id: 'DITO',
    promos: [
      { name: 'Regular 50', desc: '₱50 airtime load', amount: 50 },
      { name: 'Level-Up 99', desc: '7GB data + Unli DITO calls (30d)', amount: 99 },
      { name: 'Level-Up 199', desc: '16GB data + 300 min calls (30d)', amount: 199 },
      { name: 'Regular 300', desc: '₱300 airtime load', amount: 300 },
    ],
  },
];

const exactFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const selectedNetworkId = ref('Globe');
const mobileNumber = ref('');
const selectedPromo = ref(NETWORKS[0].promos[1]);
const customAmount = ref('99');
const error = ref('');
const isConfirmed = ref(false);
const receipt = ref(null);

const currentNetwork = computed(() =>
  NETWORKS.find((n) => n.id === selectedNetworkId.value) ?? NETWORKS[0]
);

watch(() => props.isOpen, (open) => {
  if (!open) return;
  selectedNetworkId.value = 'Globe';
  mobileNumber.value = accountStore.user?.phone_number || '09171234567';
  selectedPromo.value = NETWORKS[0].promos[1];
  customAmount.value = String(NETWORKS[0].promos[1].amount);
  error.value = '';
  isConfirmed.value = false;
  receipt.value = null;
});

const selectNetwork = (netId) => {
  selectedNetworkId.value = netId;
  const net = NETWORKS.find((n) => n.id === netId) ?? NETWORKS[0];
  selectedPromo.value = net.promos[1];
  customAmount.value = String(net.promos[1].amount);
  error.value = '';
};

const choosePromo = (promo) => {
  selectedPromo.value = promo;
  customAmount.value = String(promo.amount);
  error.value = '';
};

const onCustomAmountInput = () => {
  const num = Number(customAmount.value);
  const matching = currentNetwork.value.promos.find((p) => p.amount === num);
  selectedPromo.value = matching ?? null;
};

const close = () => {
  error.value = '';
  emit('close');
};

const handleSubmit = async () => {
  error.value = '';
  const cleanPhone = mobileNumber.value.trim();
  const numAmount = parseFloat(customAmount.value);

  if (cleanPhone.length < 10) {
    error.value = 'Please enter a valid 11-digit PH mobile number (e.g. 09171234567).';
    return;
  }
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    error.value = 'Load amount must be greater than 0.';
    return;
  }

  const promoName = selectedPromo.value?.name || 'Regular Load';
  const res = await accountStore.buyLoad({
    network: selectedNetworkId.value,
    mobileNumber: cleanPhone,
    promoName,
    amount: numAmount,
  });

  if (!res.ok) {
    error.value = res.error;
    return;
  }

  receipt.value = {
    network: selectedNetworkId.value,
    mobileNumber: cleanPhone,
    promoName,
    amount: numAmount,
  };
  isConfirmed.value = true;
};
</script>

<template>
  <Transition appear name="liquid-backdrop">
    <div
      v-if="isOpen"
      class="liquid-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm dark:bg-slate-950/80"
      @click.self="close"
    >
      <ConfettiBurst v-if="isConfirmed" />
      <Transition appear name="liquid-modal">
        <div v-if="isOpen" class="mx-auto flex w-full max-w-md justify-center">
          <div class="mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl backdrop-blur-md transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl">
            <Transition mode="out-in" name="fade-scale">
              <div v-if="!isConfirmed" key="form">
                <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                  <div class="flex items-center gap-2.5">
                    <span class="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Smartphone class="h-4 w-4" />
                    </span>
                    <div>
                      <h2 class="text-base font-semibold text-slate-900 dark:text-white">Buy Mobile Load</h2>
                      <p class="text-[11px] text-slate-500 dark:text-slate-400">Instant e-load &amp; data promos</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    @click="close"
                    class="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X class="h-5 w-5" />
                  </button>
                </div>

                <form @submit.prevent="handleSubmit" class="space-y-4 p-6">
                  <div v-if="error" class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                    <AlertCircle class="h-4 w-4 shrink-0" />
                    <p>{{ error }}</p>
                  </div>

                  <!-- Network Selector -->
                  <div>
                    <p class="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">Select Network</p>
                    <div class="grid grid-cols-3 gap-2">
                      <button
                        v-for="net in NETWORKS"
                        :key="net.id"
                        type="button"
                        @click="selectNetwork(net.id)"
                        :class="`rounded-xl border py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                          selectedNetworkId === net.id
                            ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/30 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                        }`"
                      >
                        {{ net.id }}
                      </button>
                    </div>
                  </div>

                  <!-- Mobile Number -->
                  <div>
                    <label for="load-mobile" class="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Recipient Mobile Number
                    </label>
                    <input
                      id="load-mobile"
                      v-model="mobileNumber"
                      type="tel"
                      placeholder="0917 123 4567"
                      class="w-full rounded-lg border border-slate-200 bg-slate-100/90 px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                    />
                  </div>

                  <!-- Promos Grid -->
                  <div>
                    <p class="mb-2 text-xs font-medium text-slate-600 dark:text-slate-300">{{ selectedNetworkId }} Promos &amp; Load</p>
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        v-for="promo in currentNetwork.promos"
                        :key="promo.name"
                        type="button"
                        @click="choosePromo(promo)"
                        :class="`rounded-xl border p-2.5 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                          selectedPromo?.name === promo.name
                            ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/30 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
                        }`"
                      >
                        <div class="flex items-center justify-between gap-1">
                          <span class="truncate text-xs font-semibold">{{ promo.name }}</span>
                          <span class="shrink-0 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">₱{{ promo.amount }}</span>
                        </div>
                        <p class="mt-0.5 line-clamp-1 text-[10px] opacity-75">{{ promo.desc }}</p>
                      </button>
                    </div>
                  </div>

                  <!-- Custom Amount -->
                  <div>
                    <label for="load-amount" class="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                      <span>Amount</span>
                      <span class="text-[11px] text-slate-400 dark:text-slate-500">Maintaining: ₱{{ MINIMUM_BALANCE.toFixed(2) }}</span>
                    </label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">₱</span>
                      <input
                        id="load-amount"
                        v-model="customAmount"
                        @input="onCustomAmountInput"
                        type="number"
                        step="1"
                        placeholder="0"
                        class="w-full rounded-lg border border-slate-200 bg-slate-100/90 py-2 pl-8 pr-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div class="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      @click="close"
                      class="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      class="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      Buy Load
                    </button>
                  </div>
                </form>
              </div>

              <div v-else key="receipt" class="flex flex-col items-center px-6 py-8 text-center">
                <div class="grid h-16 w-16 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/20 shadow-[0_0_24px_rgba(16,185,129,0.4)]">
                  <Check aria-hidden="true" class="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 class="mt-4 text-lg font-semibold text-slate-900 dark:text-white">Load Sent!</h2>
                <p class="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                  {{ exactFormatter.format(receipt.amount) }}
                </p>
                <p class="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {{ receipt.network }} • {{ receipt.promoName }}
                </p>
                <p class="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">To {{ receipt.mobileNumber }}</p>
                <button
                  type="button"
                  @click="close"
                  class="mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  Done
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>
