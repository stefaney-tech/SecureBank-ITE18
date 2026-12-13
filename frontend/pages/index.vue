<script setup>
import { computed, ref } from 'vue';
import {
  ArrowRight, BadgeCheck, Check, CreditCard, Image as ImageIcon,
  Lock, Menu, Percent, QrCode, Send, ShieldCheck, Smartphone,
  Sparkles, TrendingUp, Wallet, X
} from 'lucide-vue-next';
import {
  ANNUAL_INTEREST_RATE,
  MERCHANT_CASHBACK_RATE,
  MINIMUM_BALANCE
} from '~/stores/accountStore';

const isMobileMenuOpen = ref(false);

// Interactive Hero Earnings Simulator state
const simBalance = ref(25000);
const simMonthlyQrSpend = ref(8000);

const phpFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const formatPHP = (val) => phpFormatter.format(Number(val) || 0);

const annualRatePct = `${(ANNUAL_INTEREST_RATE * 100).toFixed(1)}%`;
const cashbackRatePct = `${Math.round(MERCHANT_CASHBACK_RATE * 100)}%`;

const meetsMaintaining = computed(() => Number(simBalance.value) >= MINIMUM_BALANCE);
const dailyInterest = computed(() =>
  meetsMaintaining.value ? (Number(simBalance.value) * ANNUAL_INTEREST_RATE) / 365 : 0
);
const yearlyInterest = computed(() =>
  meetsMaintaining.value ? Number(simBalance.value) * ANNUAL_INTEREST_RATE : 0
);
const monthlyCashback = computed(() =>
  Number(simMonthlyQrSpend.value) * MERCHANT_CASHBACK_RATE
);
const totalAnnualValue = computed(() =>
  yearlyInterest.value + monthlyCashback.value * 12
);

/**
 * App-in-Action Showcase Cards:
 * Drop your actual app screenshots into `public/images/` and set `screenshotSrc`
 * (for example: `screenshotSrc: '/images/showcase-savings.png'`).
 * When `screenshotSrc` is empty (''), a stylized built-in phone preview placeholder renders.
 */
const SHOWCASE_CARDS = [
  {
    id: 'grow',
    eyebrow: `${annualRatePct} P.A. • CREDITED DAILY`,
    title: 'Grow Savings Daily',
    description: `Watch your money compound every single day at ${annualRatePct} p.a. with no lock-in periods—just keep the ₱${MINIMUM_BALANCE.toFixed(2)} maintaining balance.`,
    ctaLabel: 'Open Savings',
    to: '/register',
    screenshotSrc: '', // e.g. '/images/showcase-savings.png'
    slotHint: '/images/showcase-savings.png',
  },
  {
    id: 'move',
    eyebrow: 'ALL-IN-ONE MOBILE HUB',
    title: 'Move Money & Pay Bills',
    description: 'Transfer funds, pay Meralco, Maynilad, or PLDT bills, buy Globe/Smart/DITO load, and withdraw cardless from one floating action hub.',
    ctaLabel: 'Launch Mobile App',
    to: '/mobile',
    screenshotSrc: '', // e.g. '/images/showcase-hub.png'
    slotHint: '/images/showcase-hub.png',
  },
  {
    id: 'qr',
    eyebrow: `${cashbackRatePct} MERCHANT REWARDS`,
    title: 'Scan QR & Earn Cashback',
    description: `Earn ${cashbackRatePct} instant cashback automatically credited to your balance whenever you pay verified merchants via QR (0% on personal peer transfers).`,
    ctaLabel: 'Try QR Pay',
    to: '/mobile',
    screenshotSrc: '', // e.g. '/images/showcase-qr.png'
    slotHint: '/images/showcase-qr.png',
  },
  {
    id: 'cards',
    eyebrow: 'VIRTUAL & PHYSICAL DEBIT',
    title: 'Total Card Control',
    description: 'Issue virtual or physical debit cards in seconds, reveal or copy card details on demand, freeze cards instantly, and adjust daily limits live.',
    ctaLabel: 'Explore Cards',
    to: '/mobile/cards',
    screenshotSrc: '', // e.g. '/images/showcase-cards.png'
    slotHint: '/images/showcase-cards.png',
  },
];

const POLICY_PILLARS = [
  {
    icon: Wallet,
    badge: `₱${MINIMUM_BALANCE.toFixed(2)} Floor`,
    title: 'Minimum Maintaining Balance',
    body: `Accounts maintain a transparent ₱${MINIMUM_BALANCE.toFixed(2)} floor. Outgoing transfers, QR payments, withdrawals, bills, and load purchases are automatically protected from dropping below ₱${MINIMUM_BALANCE.toFixed(2)}.`,
  },
  {
    icon: TrendingUp,
    badge: `${annualRatePct} p.a.`,
    title: 'Daily Interest Crediting',
    body: `Balances of ₱${MINIMUM_BALANCE.toFixed(2)} and above accrue daily interest computed cleanly as (Balance × ${annualRatePct}) ÷ 365 and credited straight to your ledger.`,
  },
  {
    icon: QrCode,
    badge: `${cashbackRatePct} Back`,
    title: 'Merchant-Only QR Cashback',
    body: `Verified Merchant QR payments automatically credit ${cashbackRatePct} cashback in a dedicated ledger entry, while Personal peer-to-peer QR transfers run at 0% cashback and zero fees.`,
  },
  {
    icon: BadgeCheck,
    badge: '18+ KYC',
    title: 'Verified Personal Onboarding',
    body: 'Applicants verify 18+ age eligibility, submit a valid Philippine government ID, and confirm Single Personal Account compliance aligned with BSP digital banking standards.',
  },
];
</script>

<template>
  <div class="relative min-h-screen overflow-x-clip bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-500/30 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">

    <!-- ================= AMBIENT LIQUID GLOW BACKGROUND ================= -->
    <div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div class="absolute -left-[12%] -top-[10%] h-[680px] w-[680px] rounded-full bg-emerald-400/20 blur-[130px] dark:bg-emerald-600/20"></div>
      <div class="absolute -bottom-[12%] -right-[10%] h-[760px] w-[760px] rounded-full bg-teal-400/15 blur-[150px] dark:bg-indigo-600/20"></div>
      <div class="absolute left-1/2 top-[35%] h-[520px] w-[860px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-cyan-300/15 blur-[130px] dark:bg-cyan-900/20"></div>
    </div>

    <div class="relative z-10 flex min-h-screen flex-col">

      <!-- ================= FLOATING NAVBAR ================= -->
      <header class="sticky top-0 z-40 px-4 pt-5 sm:px-8">
        <nav class="mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-slate-200/90 bg-white/75 px-5 py-3 shadow-sm backdrop-blur-2xl transition-colors duration-300 sm:px-6 dark:border-white/10 dark:bg-slate-900/65 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
          <NuxtLink to="/" class="flex items-center gap-2 focus:outline-none">
            <ShieldCheck class="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
            <span class="text-lg font-bold tracking-tight text-slate-900 dark:text-white">SecureBank</span>
          </NuxtLink>

          <div class="hidden items-center gap-7 md:flex">
            <a href="#features" class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">App in Action</a>
            <a href="#estimator" class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Earnings Calculator</a>
            <a href="#policies" class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">Rates &amp; Policies</a>
            <NuxtLink to="/mobile" class="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 transition-colors hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300">
              <Smartphone class="h-4 w-4" /> Mobile App
            </NuxtLink>
          </div>

          <div class="flex items-center gap-3">
            <ThemeToggle />
            <div class="hidden items-center gap-3 md:flex">
              <NuxtLink
                to="/login"
                class="rounded-full px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
              >
                Log In
              </NuxtLink>
              <NuxtLink
                to="/register"
                class="rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.35)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_26px_rgba(16,185,129,0.55)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                Open Account
              </NuxtLink>
            </div>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              class="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none md:hidden dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              @click="isMobileMenuOpen = !isMobileMenuOpen"
            >
              <X v-if="isMobileMenuOpen" class="h-5 w-5" />
              <Menu v-else class="h-5 w-5" />
            </button>
          </div>
        </nav>

        <!-- Mobile Dropdown -->
        <div
          v-if="isMobileMenuOpen"
          class="mx-auto mt-3 flex max-w-6xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-slate-900/95"
        >
          <a href="#features" class="text-sm font-medium text-slate-700 dark:text-slate-200" @click="isMobileMenuOpen = false">App in Action</a>
          <a href="#policies" class="text-sm font-medium text-slate-700 dark:text-slate-200" @click="isMobileMenuOpen = false">Rates &amp; Policies</a>
          <NuxtLink to="/mobile" class="text-sm font-medium text-emerald-700 dark:text-emerald-400" @click="isMobileMenuOpen = false">Launch Mobile App</NuxtLink>
          <div class="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 dark:border-white/10">
            <NuxtLink to="/login" class="rounded-full border border-slate-200 py-2 text-center text-sm font-medium text-slate-800 dark:border-white/15 dark:text-white" @click="isMobileMenuOpen = false">Log In</NuxtLink>
            <NuxtLink to="/register" class="rounded-full bg-emerald-500 py-2 text-center text-sm font-semibold text-slate-950" @click="isMobileMenuOpen = false">Open Account</NuxtLink>
          </div>
        </div>
      </header>

      <!-- ================= MAIN CONTENT ================= -->
      <main class="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 pb-24 pt-12 sm:px-8 sm:pt-16">

        <!-- 1. HERO SECTION + INTERACTIVE EARNINGS SIMULATOR -->
        <section class="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <!-- Hero Left Copy -->
          <div class="flex flex-col items-start lg:col-span-7">
            <span class="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <Sparkles class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Philippine Digital Banking • {{ annualRatePct }} p.a. Credited Daily
            </span>

            <h1 class="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1] dark:text-white">
              Smart everyday banking that
              <span class="bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-700 bg-clip-text text-transparent dark:from-emerald-300 dark:via-teal-300 dark:to-emerald-500">
                pays you back daily.
              </span>
            </h1>

            <p class="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Earn <strong class="font-semibold text-slate-900 dark:text-white">{{ annualRatePct }} p.a. interest credited daily</strong>, get
              <strong class="font-semibold text-slate-900 dark:text-white">{{ cashbackRatePct }} instant cashback</strong> on Merchant QR payments, and manage virtual &amp; physical debit cards with a simple
              <strong class="font-semibold text-slate-900 dark:text-white">₱{{ MINIMUM_BALANCE.toFixed(2) }}</strong> maintaining balance.
            </p>

            <!-- Primary CTAs -->
            <div class="mt-8 flex flex-wrap items-center gap-3.5">
              <NuxtLink
                to="/register"
                class="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_32px_rgba(16,185,129,0.55)] focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                Open Free Account <ArrowRight class="h-4 w-4" />
              </NuxtLink>

              <NuxtLink
                to="/mobile"
                class="inline-flex items-center gap-2 rounded-full border border-slate-300/90 bg-white/80 px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur-md transition-colors hover:border-emerald-500/50 hover:bg-white dark:border-white/15 dark:bg-slate-900/70 dark:text-white dark:hover:border-emerald-400/50 dark:hover:bg-slate-800"
              >
                <Smartphone class="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Launch Mobile App
              </NuxtLink>

              <NuxtLink
                to="/login"
                class="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 underline decoration-emerald-500/40 underline-offset-4 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                Web Portal Login
              </NuxtLink>
            </div>

            <!-- 3 Core Rate Metrics Strip -->
            <dl class="mt-10 grid w-full max-w-xl grid-cols-3 gap-3 rounded-2xl border border-slate-200/80 bg-white/75 p-4 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/60">
              <div>
                <dt class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Savings Rate</dt>
                <dd class="mt-1 font-mono text-xl font-bold text-emerald-600 sm:text-2xl dark:text-emerald-400">{{ annualRatePct }}</dd>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Credited daily</p>
              </div>
              <div class="border-x border-slate-200/80 px-3 dark:border-white/10">
                <dt class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Maintaining</dt>
                <dd class="mt-1 font-mono text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">₱{{ MINIMUM_BALANCE }}</dd>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Protected floor</p>
              </div>
              <div class="pl-1">
                <dt class="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Merchant QR</dt>
                <dd class="mt-1 font-mono text-xl font-bold text-emerald-600 sm:text-2xl dark:text-emerald-400">{{ cashbackRatePct }}</dd>
                <p class="text-[11px] text-slate-500 dark:text-slate-400">Instant cashback</p>
              </div>
            </dl>
          </div>

          <!-- Hero Right: Live Daily Interest & QR Cashback Estimator -->
          <div id="estimator" class="lg:col-span-5">
            <div class="relative overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white/85 p-6 shadow-xl backdrop-blur-2xl sm:p-7 dark:border-white/10 dark:bg-slate-900/75 dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Live Policy Estimator</p>
                  <h2 class="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">Calculate Your Rewards</h2>
                </div>
                <span class="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Percent class="h-5 w-5" />
                </span>
              </div>

              <div class="mt-6 space-y-5">
                <!-- Balance Slider -->
                <div>
                  <div class="mb-2 flex items-center justify-between text-xs">
                    <label for="sim-balance" class="font-medium text-slate-600 dark:text-slate-300">Account Balance</label>
                    <span class="font-mono text-sm font-bold text-slate-900 dark:text-white">{{ formatPHP(simBalance) }}</span>
                  </div>
                  <input
                    id="sim-balance"
                    v-model.number="simBalance"
                    type="range"
                    min="0"
                    max="250000"
                    step="500"
                    class="w-full accent-emerald-500"
                  />
                  <p v-if="!meetsMaintaining" class="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    Maintain at least ₱{{ MINIMUM_BALANCE.toFixed(2) }} to earn {{ annualRatePct }} p.a. daily interest.
                  </p>
                </div>

                <!-- Monthly Merchant QR Spend Slider -->
                <div>
                  <div class="mb-2 flex items-center justify-between text-xs">
                    <label for="sim-qr" class="font-medium text-slate-600 dark:text-slate-300">Monthly Merchant QR Spend</label>
                    <span class="font-mono text-sm font-bold text-slate-900 dark:text-white">{{ formatPHP(simMonthlyQrSpend) }}</span>
                  </div>
                  <input
                    id="sim-qr"
                    v-model.number="simMonthlyQrSpend"
                    type="range"
                    min="0"
                    max="50000"
                    step="500"
                    class="w-full accent-emerald-500"
                  />
                </div>

                <!-- Calculated Breakdown -->
                <div class="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.07] p-4 dark:bg-emerald-500/10">
                  <div class="flex items-baseline justify-between">
                    <span class="text-xs font-medium text-slate-600 dark:text-slate-300">Estimated 1-Year Value</span>
                    <span class="font-mono text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
                      +{{ formatPHP(totalAnnualValue) }}
                    </span>
                  </div>
                  <div class="mt-3 grid grid-cols-2 gap-3 border-t border-emerald-500/20 pt-3 text-xs">
                    <div>
                      <p class="text-slate-500 dark:text-slate-400">Daily Interest ({{ annualRatePct }})</p>
                      <p class="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">+{{ formatPHP(dailyInterest) }} / day</p>
                    </div>
                    <div>
                      <p class="text-slate-500 dark:text-slate-400">Merchant QR ({{ cashbackRatePct }})</p>
                      <p class="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">+{{ formatPHP(monthlyCashback) }} / mo</p>
                    </div>
                  </div>
                </div>
              </div>

              <NuxtLink
                to="/register"
                class="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                Lock In {{ annualRatePct }} Daily Interest <ArrowRight class="h-3.5 w-3.5" />
              </NuxtLink>
            </div>
          </div>
        </section>

        <!-- 2. APP IN ACTION — 4 VERTICAL FEATURE CARDS WITH SCREENSHOT PLACEHOLDER FRAMES -->
        <section id="features" class="scroll-mt-24">
          <div class="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p class="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Experience SecureBank</p>
              <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Built for speed on mobile and web
              </h2>
            </div>
            <NuxtLink
              to="/mobile"
              class="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              Open Interactive Mobile Demo <ArrowRight class="h-4 w-4" />
            </NuxtLink>
          </div>

          <div class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <article
              v-for="card in SHOWCASE_CARDS"
              :key="card.id"
              class="group flex flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white/85 shadow-sm backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-xl dark:border-white/10 dark:bg-slate-900/65 dark:shadow-none"
            >
              <!-- Card Top Copy -->
              <div class="flex flex-1 flex-col items-start p-6">
                <span class="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  {{ card.eyebrow }}
                </span>
                <h3 class="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                  {{ card.title }}
                </h3>
                <p class="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {{ card.description }}
                </p>

                <NuxtLink
                  :to="card.to"
                  class="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-4 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-500/30 transition-colors hover:bg-emerald-500 hover:text-slate-950 dark:text-emerald-300 dark:hover:bg-emerald-400 dark:hover:text-slate-950"
                >
                  {{ card.ctaLabel }} <ArrowRight class="h-3.5 w-3.5" />
                </NuxtLink>
              </div>

              <!-- Card Bottom Cropped Phone Bezel Stage (Screenshot Slot) -->
              <div class="relative mt-2 overflow-hidden border-t border-slate-200/80 bg-gradient-to-b from-slate-100 via-slate-200/60 to-slate-200 px-5 pt-5 dark:border-white/10 dark:from-slate-950/70 dark:via-slate-900 dark:to-slate-950">
                <div class="pointer-events-none absolute inset-x-6 top-2 h-24 rounded-full bg-emerald-500/15 blur-2xl"></div>

                <!-- Cropped Smartphone Frame -->
                <div class="relative mx-auto h-56 w-full max-w-[215px] overflow-hidden rounded-t-[2rem] border-x-[5px] border-t-[5px] border-slate-900 bg-slate-950 shadow-2xl transition-transform duration-300 group-hover:translate-y-[-3px] dark:border-slate-700">
                  <!-- Dynamic Island Notch -->
                  <div class="absolute left-1/2 top-2 z-20 h-3.5 w-16 -translate-x-1/2 rounded-full bg-black"></div>

                  <!-- Real Screenshot if `screenshotSrc` is populated -->
                  <img
                    v-if="card.screenshotSrc"
                    :src="card.screenshotSrc"
                    :alt="`${card.title} app screenshot`"
                    class="h-full w-full object-cover object-top"
                  />

                  <!-- Stylized Built-in Screen Placeholder when `screenshotSrc` is empty -->
                  <div v-else class="flex h-full w-full flex-col justify-between bg-gradient-to-b from-slate-900 to-slate-950 px-3.5 pb-3 pt-8 text-white">
                    <!-- Screen 1: Daily Savings Preview -->
                    <div v-if="card.id === 'grow'" class="space-y-2.5">
                      <p class="text-[9px] text-slate-400">Available balance</p>
                      <p class="font-mono text-lg font-bold tracking-tight text-white">₱24,500.00</p>
                      <span class="inline-block rounded-full bg-slate-800 px-2 py-0.5 text-[8px] text-slate-300">
                        Maintaining: ₱500.00
                      </span>
                      <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/15 p-2 text-[9px] text-emerald-300">
                        <div class="flex items-center justify-between">
                          <span>4.0% p.a. • Daily</span>
                          <span class="font-mono font-bold">+₱2.68</span>
                        </div>
                      </div>
                    </div>

                    <!-- Screen 2: Move Money & Floating Hub Preview -->
                    <div v-else-if="card.id === 'move'" class="space-y-2.5">
                      <div class="mx-auto grid h-9 w-9 place-items-center rounded-full bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/40">
                        <Check class="h-4 w-4" />
                      </div>
                      <p class="text-center text-[10px] font-semibold">Transfer &amp; Bills Ready</p>
                      <div class="grid grid-cols-3 gap-1.5 pt-1">
                        <span class="grid h-8 place-items-center rounded-full bg-slate-800/90 text-emerald-400"><Send class="h-3.5 w-3.5" /></span>
                        <span class="grid h-8 place-items-center rounded-full bg-slate-800/90 text-emerald-400"><QrCode class="h-3.5 w-3.5" /></span>
                        <span class="grid h-8 place-items-center rounded-full bg-slate-800/90 text-emerald-400"><Smartphone class="h-3.5 w-3.5" /></span>
                      </div>
                    </div>

                    <!-- Screen 3: Merchant QR Cashback Preview -->
                    <div v-else-if="card.id === 'qr'" class="flex flex-col items-center space-y-2">
                      <div class="grid h-16 w-16 place-items-center rounded-xl border border-emerald-400/50 bg-slate-900">
                        <QrCode class="h-8 w-8 text-emerald-400" />
                      </div>
                      <p class="text-[10px] font-semibold">Mercury Drug Store</p>
                      <span class="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[8px] font-semibold text-emerald-300">
                        +2% Merchant Cashback
                      </span>
                    </div>

                    <!-- Screen 4: Debit Card Control Preview -->
                    <div v-else class="space-y-2">
                      <div class="rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-900 p-2.5 shadow-md">
                        <div class="flex items-center justify-between">
                          <span class="text-[9px] font-bold tracking-wider">SecureBank</span>
                          <CreditCard class="h-3.5 w-3.5 text-white/80" />
                        </div>
                        <p class="mt-3 font-mono text-[10px] tracking-widest">•••• •••• •••• 8024</p>
                      </div>
                      <div class="flex gap-1.5 text-[8px]">
                        <span class="flex-1 rounded-md bg-rose-500/20 py-1 text-center text-rose-300"><Lock class="mr-0.5 inline h-2.5 w-2.5" />Freeze</span>
                        <span class="flex-1 rounded-md bg-slate-800 py-1 text-center text-slate-300">₱50k Limit</span>
                      </div>
                    </div>

                    <!-- Screenshot Drop Slot Indicator -->
                    <div class="mt-2 flex items-center justify-center gap-1 rounded-md border border-dashed border-slate-700/90 bg-slate-900/90 px-2 py-1 text-[8px] text-slate-400">
                      <ImageIcon class="h-2.5 w-2.5 shrink-0 text-emerald-400" />
                      <span class="truncate">{{ card.slotHint }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- 3. CORE BANKING POLICIES & RATES BENTO -->
        <section id="policies" class="scroll-mt-24">
          <div class="max-w-2xl">
            <p class="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Transparent Rules</p>
            <h2 class="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Clear banking policies, enforced in real time
            </h2>
            <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
              No hidden fine print—every SecureBank rule is automated directly in your ledger across web and mobile.
            </p>
          </div>

          <div class="mt-8 grid gap-5 md:grid-cols-2">
            <div
              v-for="item in POLICY_PILLARS"
              :key="item.title"
              class="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white/80 p-6 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-slate-900/60"
            >
              <div class="flex items-center justify-between">
                <span class="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <component :is="item.icon" class="h-5 w-5" />
                </span>
                <span class="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300">
                  {{ item.badge }}
                </span>
              </div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">{{ item.title }}</h3>
              <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{{ item.body }}</p>
            </div>
          </div>
        </section>

        <!-- 4. BOTTOM CTA BANNER -->
        <section class="relative overflow-hidden rounded-[2.25rem] border border-emerald-500/30 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-950 px-6 py-12 text-center text-white shadow-2xl sm:px-12">
          <div aria-hidden="true" class="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl"></div>
          <h2 class="text-2xl font-bold tracking-tight sm:text-3xl">
            Ready to open your SecureBank account?
          </h2>
          <p class="mx-auto mt-3 max-w-lg text-sm text-slate-300">
            Complete quick 18+ KYC verification in under two minutes or jump straight into our interactive mobile and web portals.
          </p>
          <div class="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <NuxtLink
              to="/register"
              class="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              Create Account <ArrowRight class="h-4 w-4" />
            </NuxtLink>
            <NuxtLink
              to="/login"
              class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              Log In to Web Portal
            </NuxtLink>
            <NuxtLink
              to="/mobile"
              class="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-6 py-3 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
            >
              <Smartphone class="h-4 w-4" /> Mobile App
            </NuxtLink>
          </div>
        </section>
      </main>

      <!-- ================= FOOTER ================= -->
      <footer class="border-t border-slate-200/80 bg-white/60 py-8 backdrop-blur-md dark:border-white/10 dark:bg-slate-950/60">
        <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-8 dark:text-slate-400">
          <div class="flex items-center gap-2">
            <ShieldCheck class="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span class="font-semibold text-slate-800 dark:text-slate-200">SecureBank Philippines</span>
            <span>• BSP-Aligned Digital Banking Demo</span>
          </div>
          <div class="flex flex-wrap items-center gap-5">
            <NuxtLink to="/register" class="hover:text-emerald-600 dark:hover:text-emerald-400">Register</NuxtLink>
            <NuxtLink to="/login" class="hover:text-emerald-600 dark:hover:text-emerald-400">Login</NuxtLink>
            <NuxtLink to="/mobile" class="hover:text-emerald-600 dark:hover:text-emerald-400">Mobile App</NuxtLink>
            <NuxtLink to="/dashboard" class="hover:text-emerald-600 dark:hover:text-emerald-400">Dashboard</NuxtLink>
            <NuxtLink to="/admin" class="hover:text-emerald-600 dark:hover:text-emerald-400">Admin Console</NuxtLink>
          </div>
        </div>
      </footer>

    </div>
  </div>
</template>
