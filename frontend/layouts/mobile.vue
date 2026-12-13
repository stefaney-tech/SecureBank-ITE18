<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  ArrowDownToLine,
  Banknote,
  CreditCard,
  FileText,
  Home,
  LayoutGrid,
  Moon,
  Plus,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
} from "lucide-vue-next";
import { useAccountStore } from "~/stores/accountStore";
import { parseQrFromQuery } from "~/utils/qrPayload";
import MobileSplashScreen from "~/components/mobile/MobileSplashScreen.vue";

const SPLASH_STORAGE_KEY = "sb_mobile_splash_seen";

const nuxtApp = useNuxtApp();
const route = useRoute();
const router = useRouter();
const accountStore = useAccountStore();
const { theme, toggleTheme, syncFromDocument } = useTheme();

// Keep SSR + initial client hydration matched (true) for zero-flash cold launches;
// on subsequent client-side route transitions, skip immediately if already seen in this session.
const shouldSkipInitialSplash =
  import.meta.client &&
  !nuxtApp.isHydrating &&
  route.query.splash !== "1" &&
  (() => {
    try {
      return window.sessionStorage.getItem(SPLASH_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  })();

const showSplash = ref(!shouldSkipInitialSplash);
const splashKey = ref(0);

const handleSplashDone = () => {
  showSplash.value = false;
};

const replaySplash = () => {
  try {
    window.sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
  } catch {}
  splashKey.value += 1;
  showSplash.value = true;
};

const hubOpen = ref(false);
const hubDepositOpen = ref(false);
const hubTransferOpen = ref(false);
const hubQrOpen = ref(false);
const deepLinkQrTarget = ref(null);
const hubWithdrawOpen = ref(false);
const hubBillsOpen = ref(false);
const hubLoadOpen = ref(false);

const consumeQrDeepLink = () => {
  const parsed = parseQrFromQuery(route.query);
  if (!parsed) return false;
  showSplash.value = false;
  hubOpen.value = false;
  deepLinkQrTarget.value = parsed;
  hubQrOpen.value = true;
  router.replace({ path: route.path, query: {} }).catch(() => {});
  return true;
};

const phpFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const formattedBalance = computed(() =>
  phpFormatter.format(Number(accountStore.account?.spendable ?? 0)),
);

const onKeydown = (e) => {
  if (e.key === "Escape" && hubOpen.value) {
    hubOpen.value = false;
  }
};

useHead({
  htmlAttrs: { class: "mobile-shell-lock" },
  bodyAttrs: { class: "mobile-shell-lock" },
});

onMounted(() => {
  syncFromDocument();
  document.documentElement.classList.add("mobile-shell-lock");
  document.body.classList.add("mobile-shell-lock");
  window.addEventListener("keydown", onKeydown);

  const openedFromQr = consumeQrDeepLink();

  try {
    const forceReplay = route.query.splash === "1";
    const seen = window.sessionStorage.getItem(SPLASH_STORAGE_KEY) === "1";
    if (openedFromQr || (seen && !forceReplay)) {
      showSplash.value = false;
    } else {
      window.sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
    }
  } catch {}
});

watch(
  () => route.query.qr,
  (val) => {
    if (val === "1") {
      consumeQrDeepLink();
    }
  },
);

onBeforeUnmount(() => {
  clearTimeout(slideTimer);
  document.documentElement.classList.remove("mobile-shell-lock");
  document.body.classList.remove("mobile-shell-lock");
  window.removeEventListener("keydown", onKeydown);
});

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500";
const THEME_TOGGLE_CLASS = `flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-600 shadow-sm backdrop-blur-md transition-all duration-300 hover:text-slate-900 active:scale-90 dark:border-slate-700/60 dark:bg-slate-900/60 dark:text-slate-300 dark:shadow-none dark:hover:text-white ${FOCUS_RING}`;

const TABS = [
  { id: "home", label: "Home", icon: Home, to: "/mobile" },
  { id: "cards", label: "Cards", icon: CreditCard, to: "/mobile/cards" },
  { id: "loans", label: "Loans", icon: FileText, to: "/mobile/loans" },
];

const QUICK_SHORTCUTS = [
  { id: "deposit", label: "Deposit", hint: "Counter", icon: ArrowDownToLine },
  { id: "transfer", label: "Send Money", hint: "Transfer", icon: Send },
  { id: "qr", label: "Pay with QR", hint: "2% Cashback", icon: QrCode },
  { id: "withdraw", label: "Withdraw", hint: "ATM or counter", icon: Banknote },
  { id: "bills", label: "Pay Bills", hint: "Zero Fee", icon: ReceiptText },
  { id: "load", label: "Buy Load", hint: "E-Load & Data", icon: Smartphone },
];

const triggerShortcut = (id) => {
  hubOpen.value = false;
  if (id === "deposit") hubDepositOpen.value = true;
  else if (id === "transfer") hubTransferOpen.value = true;
  else if (id === "qr") hubQrOpen.value = true;
  else if (id === "withdraw") hubWithdrawOpen.value = true;
  else if (id === "bills") hubBillsOpen.value = true;
  else if (id === "load") hubLoadOpen.value = true;
};

const isDark = computed(() => theme.value === "dark");
const isActive = (to) => route.path === to;
const activeIndex = computed(() => TABS.findIndex((tab) => isActive(tab.to)));
const trackIndex = computed(() => Math.max(activeIndex.value, 0));

const isSliding = ref(false);
let slideTimer = null;

watch(
  trackIndex,
  () => {
    isSliding.value = true;
    clearTimeout(slideTimer);
    slideTimer = setTimeout(() => {
      isSliding.value = false;
    }, 520);
  },
  { flush: "sync" },
);

const getPaneStyle = (index) => {
  const offset = index - trackIndex.value;
  if (offset === 0 && !isSliding.value) {
    return {
      transform: "none",
      visibility: "visible",
      pointerEvents: "auto",
    };
  }
  return {
    transform: `translateX(${offset * 100}%)`,
    visibility: isSliding.value || offset === 0 ? "visible" : "hidden",
    pointerEvents: offset === 0 ? "auto" : "none",
  };
};
</script>

<template>
  <div
    class="fixed inset-0 overflow-hidden overscroll-none bg-slate-100 font-['Outfit',sans-serif] text-slate-900 antialiased transition-colors duration-300 dark:bg-slate-900 dark:text-slate-100"
  >
    <!-- Branded launch splash (~1.4s); plays once per session or on live-demo replay -->
    <MobileSplashScreen
      v-if="showSplash"
      :key="splashKey"
      @done="handleSplashDone"
    />

    <div
      class="mobile-app relative mx-auto flex h-full w-full max-w-md flex-col overflow-hidden border-x border-slate-200 bg-slate-50 transition-colors duration-300 dark:border-slate-800 dark:bg-slate-950"
    >
      <!-- Placed at the top of the phone frame so client Teleports resolve immediately -->
      <div id="mobile-modal-root"></div>

      <!-- ================= AMBIENT GLOW ================= -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <div
          class="animate-lava-1 absolute -left-24 -top-16 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/[0.14]"
        ></div>
        <div
          class="animate-lava-2 absolute -bottom-16 -right-20 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl dark:bg-teal-400/[0.11]"
        ></div>
        <div
          class="animate-lava-3 absolute left-1/2 top-1/2 h-96 w-96 rounded-full bg-emerald-300/15 blur-3xl dark:bg-emerald-400/[0.08]"
        ></div>
      </div>

      <!-- ================= HEADER ================= -->
      <header
        class="relative z-10 flex items-center justify-between border-b border-slate-200/80 bg-white/75 px-4 py-3 backdrop-blur-md transition-colors duration-300 dark:border-white/[0.07] dark:bg-slate-900/60"
      >
        <button
          type="button"
          @click="replaySplash"
          title="Replay launch splash"
          aria-label="SecureBank Mobile — tap to replay launch splash"
          :class="`group flex items-center gap-2 rounded-md text-left transition-transform active:scale-95 ${FOCUS_RING}`"
        >
          <ShieldCheck
            aria-hidden="true"
            class="h-5 w-5 text-emerald-600 transition-transform duration-200 group-hover:scale-105 dark:text-emerald-500"
          />
          <span
            class="text-sm font-bold tracking-tight text-slate-900 dark:text-white"
            >SecureBank Mobile</span
          >
        </button>
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="toggleTheme"
            :aria-label="
              isDark ? 'Switch to light mode' : 'Switch to dark mode'
            "
            :title="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
            :class="THEME_TOGGLE_CLASS"
          >
            <span class="relative block h-3.5 w-3.5">
              <Sun
                aria-hidden="true"
                :class="`absolute inset-0 h-3.5 w-3.5 transition-all duration-300 ${isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'}`"
              />
              <Moon
                aria-hidden="true"
                :class="`absolute inset-0 h-3.5 w-3.5 transition-all duration-300 ${isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'}`"
              />
            </span>
          </button>
          <NuxtLink
            to="/dashboard"
            :class="`rounded-sm text-[11px] text-slate-500 transition-colors hover:text-slate-700 dark:hover:text-slate-300 ${FOCUS_RING}`"
          >
            Web Portal
          </NuxtLink>
        </div>
      </header>

      <!-- ================= SCREEN TRACK ================= -->
      <!-- All three screens stay mounted; active pane drops CSS transform at rest for native mobile compositor scrolling -->
      <main class="relative z-10 min-h-0 flex-1 overflow-hidden">
        <section
          :aria-hidden="trackIndex !== 0"
          :style="getPaneStyle(0)"
          class="mobile-scroll-pane absolute inset-0 overflow-y-auto overflow-x-hidden p-4 pb-36 touch-pan-y transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          <MobileHomeScreen />
        </section>
        <section
          :aria-hidden="trackIndex !== 1"
          :style="getPaneStyle(1)"
          class="mobile-scroll-pane absolute inset-0 overflow-y-auto overflow-x-hidden p-4 pb-36 touch-manipulation transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          <MobileCardsScreen />
        </section>
        <section
          :aria-hidden="trackIndex !== 2"
          :style="getPaneStyle(2)"
          class="mobile-scroll-pane absolute inset-0 overflow-y-auto overflow-x-hidden p-4 pb-36 touch-pan-y transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        >
          <MobileLoansScreen />
        </section>

        <!-- Route pages stay mounted as empty shells so /mobile, /mobile/cards, /mobile/loans still resolve -->
        <div class="hidden"><slot /></div>
      </main>

      <!-- ================= BOTTOM NAV ================= -->
      <!-- fixed already establishes the containing block for the absolute tracker -->
      <nav
        aria-label="Mobile primary"
        class="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 overflow-x-clip rounded-t-2xl border-t border-slate-200/80 bg-white/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(15,23,42,0.06)] backdrop-blur-md transition-colors duration-300 dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-none"
      >
        <!-- Shared sliding tracker: glowing orb on the top edge over an emerald light pool -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute left-0 top-0 h-full w-1/3 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          :class="activeIndex < 0 ? 'opacity-0' : 'opacity-100'"
          :style="{ transform: `translateX(${trackIndex * 100}%)` }"
        >
          <!-- Glow layer clipped to the nav's rounded top corners -->
          <div class="absolute inset-0 overflow-hidden rounded-t-2xl">
            <div
              class="absolute left-1/2 top-0 h-16 w-24 -translate-x-1/2 rounded-full bg-emerald-500/20 blur-xl dark:bg-emerald-500/30"
            ></div>
            <div
              class="absolute left-1/2 top-0 h-10 w-14 -translate-x-1/2 rounded-full bg-emerald-400/25 blur-md"
            ></div>
          </div>
          <!-- Orb sits on the top border, outside the clip so it isn't cut off -->
          <span
            class="absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.95)]"
          ></span>
        </div>

        <ul class="grid grid-cols-3">
          <li v-for="tab in TABS" :key="tab.id">
            <NuxtLink
              :to="tab.to"
              :aria-current="isActive(tab.to) ? 'page' : undefined"
              :class="`group flex flex-col items-center gap-1 rounded-lg py-3 text-[11px] font-medium transition-all duration-200 ${FOCUS_RING} ${isActive(tab.to) ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`"
            >
              <component
                :is="tab.icon"
                aria-hidden="true"
                :class="`h-5 w-5 transition-all duration-200 ${isActive(tab.to) ? 'text-emerald-600 drop-shadow-[0_0_8px_rgba(16,185,129,0.75)] dark:text-emerald-500' : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'}`"
              />
              {{ tab.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <!-- ================= FULL-SCREEN QUICK-ACTION HUB OVERLAY ================= -->
      <Transition name="hub-overlay">
        <div
          v-if="hubOpen"
          role="dialog"
          aria-modal="true"
          aria-label="Quick banking actions"
          class="fixed inset-y-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 flex-col justify-between overflow-hidden bg-slate-50/90 px-6 pb-36 pt-12 text-slate-900 backdrop-blur-xl transition-colors duration-300 dark:bg-slate-950/90 dark:text-white"
          @click="hubOpen = false"
        >
          <!-- Ambient teal/emerald radial bloom inside overlay -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              class="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/15 blur-3xl dark:bg-emerald-500/20"
            ></div>
            <div
              class="absolute bottom-16 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-teal-300/15 blur-2xl dark:bg-teal-400/20"
            ></div>
          </div>

          <!-- Top Balance Pill -->
          <div
            class="hub-header relative z-10 flex flex-col items-center text-center"
          >
            <span
              class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-white/85 px-3.5 py-1 text-xs font-medium text-emerald-700 shadow-sm backdrop-blur-md dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <ShieldCheck
                aria-hidden="true"
                class="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
              />
              Available:
              <strong
                class="font-semibold tabular-nums text-slate-900 dark:text-white"
                >{{ formattedBalance }}</strong
              >
            </span>
          </div>

          <!-- 3x2 Circular Emerald/Teal Action Grid -->
          <div
            class="relative z-10 my-auto grid grid-cols-3 gap-x-4 gap-y-7 py-4"
          >
            <button
              v-for="(item, index) in QUICK_SHORTCUTS"
              :key="item.id"
              type="button"
              :style="{ '--stagger': index }"
              @click.stop="triggerShortcut(item.id)"
              :class="`hub-item group flex flex-col items-center gap-2 text-center ${FOCUS_RING}`"
            >
              <span
                class="relative grid h-16 w-16 place-items-center rounded-full border border-emerald-500/25 bg-white/95 p-[1.5px] shadow-md shadow-emerald-900/10 transition-transform duration-200 group-hover:scale-105 group-active:scale-95 dark:border-transparent dark:bg-gradient-to-br dark:from-emerald-400 dark:via-teal-500 dark:to-emerald-600 dark:shadow-[0_10px_26px_rgba(16,185,129,0.35)]"
              >
                <span
                  class="grid h-full w-full place-items-center rounded-full bg-white text-emerald-600 transition-colors duration-200 group-hover:bg-emerald-50 group-hover:text-emerald-700 dark:bg-slate-950/75 dark:text-emerald-300 dark:backdrop-blur-sm dark:group-hover:bg-emerald-500/20 dark:group-hover:text-white"
                >
                  <component
                    :is="item.icon"
                    aria-hidden="true"
                    class="h-6 w-6"
                  />
                </span>
              </span>
              <span class="flex flex-col">
                <span
                  class="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-300"
                  >{{ item.label }}</span
                >
                <span class="text-[10px] text-slate-500 dark:text-slate-400">{{
                  item.hint
                }}</span>
              </span>
            </button>
          </div>

          <!-- Bottom dismiss hint above the morphed center orb -->
          <p
            class="relative z-10 text-center text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400"
          >
            Tap orb below or backdrop to close
          </p>
        </div>
      </Transition>

      <!-- ================= GOTYME-INSPIRED FLOATING CENTER HUB ORB ================= -->
      <!-- Positioned cleanly above the 3-tab bottom dock so Home, Cards, and Loans stay 100% unobstructed -->
      <div class="fixed bottom-[4.35rem] left-1/2 z-[45] -translate-x-1/2">
        <button
          type="button"
          :aria-expanded="hubOpen"
          :aria-label="
            hubOpen ? 'Close quick banking menu' : 'Open quick banking menu'
          "
          @click="hubOpen = !hubOpen"
          :class="`pointer-events-auto group relative grid h-14 w-14 place-items-center rounded-full border border-emerald-500/40 bg-white/95 p-[2px] shadow-lg shadow-emerald-900/10 backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.22,1.35,0.36,1)] active:scale-90 dark:border-transparent dark:bg-gradient-to-tr dark:from-emerald-400 dark:via-teal-300 dark:to-cyan-400 dark:p-[2.5px] ${
            hubOpen
              ? 'scale-105 ring-2 ring-emerald-500/30 dark:ring-0 dark:shadow-[0_0_32px_rgba(45,212,191,0.75)]'
              : 'hover:scale-105 hover:border-emerald-500/60 dark:shadow-[0_8px_24px_rgba(16,185,129,0.45)] dark:hover:shadow-[0_10px_30px_rgba(16,185,129,0.65)]'
          } ${FOCUS_RING}`"
        >
          <!-- Subtle outer breathing aura when closed -->
          <span
            v-if="!hubOpen"
            aria-hidden="true"
            class="orb-halo pointer-events-none absolute -inset-1 rounded-full bg-emerald-400/20 blur-md dark:bg-gradient-to-tr dark:from-emerald-400/35 dark:to-teal-300/35"
          ></span>

          <!-- Inner frosted white (light) / obsidian (dark) core -->
          <span
            :class="`relative flex h-full w-full flex-col items-center justify-center rounded-full transition-colors duration-300 ${
              hubOpen
                ? 'bg-white text-slate-800 dark:bg-slate-950 dark:text-emerald-300'
                : 'bg-white/95 text-emerald-600 dark:bg-slate-900 dark:text-white'
            }`"
          >
            <!-- Morphing / rotating icon stack -->
            <span class="relative grid h-6 w-6 place-items-center">
              <LayoutGrid
                aria-hidden="true"
                :class="`absolute h-5 w-5 text-emerald-600 transition-all duration-300 ease-[cubic-bezier(0.22,1.35,0.36,1)] dark:text-emerald-400 ${
                  hubOpen
                    ? 'rotate-90 scale-0 opacity-0'
                    : 'rotate-0 scale-100 opacity-100'
                }`"
              />
              <Plus
                aria-hidden="true"
                :class="`absolute h-6 w-6 text-slate-800 transition-all duration-300 ease-[cubic-bezier(0.22,1.35,0.36,1)] dark:text-teal-300 ${
                  hubOpen
                    ? 'rotate-[135deg] scale-100 opacity-100'
                    : 'rotate-0 scale-0 opacity-0'
                }`"
              />
            </span>
          </span>
        </button>
      </div>

      <!-- Hub-triggered Banking Modals -->
      <DepositModal :is-open="hubDepositOpen" @close="hubDepositOpen = false" />
      <TransferModal
        :is-open="hubTransferOpen"
        :current-balance="accountStore.account.balance"
        @close="hubTransferOpen = false"
      />
      <QrScannerModal
        :is-open="hubQrOpen"
        :initial-target="deepLinkQrTarget"
        @close="
          hubQrOpen = false;
          deepLinkQrTarget = null;
        "
      />
      <MobileWithdrawModal
        :is-open="hubWithdrawOpen"
        @close="hubWithdrawOpen = false"
      />
      <MobilePayBillsModal
        :is-open="hubBillsOpen"
        @close="hubBillsOpen = false"
      />
      <MobileBuyLoadModal :is-open="hubLoadOpen" @close="hubLoadOpen = false" />
    </div>
  </div>
</template>

<style scoped>
.animate-lava-1 {
  animation: lava-1 14s ease-in-out infinite alternate;
}
.animate-lava-2 {
  animation: lava-2 18s ease-in-out infinite alternate;
}
.animate-lava-3 {
  animation: lava-3 22s ease-in-out infinite alternate;
}

/* Emerald core: top-left drifting toward center-right */
@keyframes lava-1 {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  33% {
    transform: translate3d(90px, 60px, 0) scale(1.1);
  }
  66% {
    transform: translate3d(160px, 150px, 0) scale(0.92);
  }
  100% {
    transform: translate3d(200px, 220px, 0) scale(1.05);
  }
}

/* Teal accent: bottom-right drifting up toward center-left */
@keyframes lava-2 {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  33% {
    transform: translate3d(-80px, -70px, 0) scale(0.9);
  }
  66% {
    transform: translate3d(-150px, -160px, 0) scale(1.12);
  }
  100% {
    transform: translate3d(-200px, -210px, 0) scale(1);
  }
}

/* Mint undertone: morphs through the middle of the screen */
@keyframes lava-3 {
  0% {
    transform: translate3d(-50%, -50%, 0) scale(0.85);
  }
  33% {
    transform: translate3d(-40%, -60%, 0) scale(1.2);
  }
  66% {
    transform: translate3d(-60%, -40%, 0) scale(0.85);
  }
  100% {
    transform: translate3d(-50%, -50%, 0) scale(1.2);
  }
}

/* GoTyme-inspired center orb subtle breathing halo */
.orb-halo {
  animation: orb-pulse 3s ease-in-out infinite;
}
@keyframes orb-pulse {
  0%,
  100% {
    transform: scale(0.96);
    opacity: 0.55;
  }
  50% {
    transform: scale(1.08);
    opacity: 0.9;
  }
}

/* Full-screen quick-action overlay & staggered circular buttons */
.hub-overlay-enter-active {
  transition: opacity 260ms ease-out;
}
.hub-overlay-leave-active {
  transition: opacity 200ms ease-in;
}
.hub-overlay-enter-from,
.hub-overlay-leave-to {
  opacity: 0;
}

.hub-overlay-enter-active .hub-header {
  transition:
    opacity 280ms ease-out 40ms,
    transform 320ms cubic-bezier(0.16, 1, 0.3, 1) 40ms;
}
.hub-overlay-enter-from .hub-header {
  opacity: 0;
  transform: translateY(-10px);
}

.hub-overlay-enter-active .hub-item {
  transition:
    opacity 280ms ease-out calc(var(--stagger, 0) * 45ms + 50ms),
    transform 360ms cubic-bezier(0.22, 1.35, 0.36, 1)
      calc(var(--stagger, 0) * 45ms + 50ms);
}
.hub-overlay-leave-active .hub-item {
  transition:
    opacity 150ms ease-in,
    transform 150ms ease-in;
}
.hub-overlay-enter-from .hub-item {
  opacity: 0;
  transform: translateY(22px) scale(0.78);
}
.hub-overlay-leave-to .hub-item {
  opacity: 0;
  transform: translateY(10px) scale(0.9);
}
</style>
