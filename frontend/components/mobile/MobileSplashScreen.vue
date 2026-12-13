<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const emit = defineEmits(['done']);

const EXIT_START_MS = 1150;
const TOTAL_DURATION_MS = 1450;
const SKIP_EXIT_MS = 200;

const isExiting = ref(false);
let exitTimer = 0;
let doneTimer = 0;
let finished = false;

const finish = () => {
  if (finished) return;
  finished = true;
  window.clearTimeout(exitTimer);
  window.clearTimeout(doneTimer);
  emit('done');
};

const skip = () => {
  if (finished || isExiting.value) return;
  window.clearTimeout(exitTimer);
  window.clearTimeout(doneTimer);
  isExiting.value = true;
  doneTimer = window.setTimeout(finish, SKIP_EXIT_MS);
};

const onKeydown = (e) => {
  if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
    skip();
  }
};

onMounted(() => {
  window.addEventListener('keydown', onKeydown);

  exitTimer = window.setTimeout(() => {
    isExiting.value = true;
  }, EXIT_START_MS);

  doneTimer = window.setTimeout(() => {
    finish();
  }, TOTAL_DURATION_MS);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.clearTimeout(exitTimer);
  window.clearTimeout(doneTimer);
});
</script>

<template>
  <div
    role="status"
    aria-live="polite"
    aria-label="Launching SecureBank Mobile"
    @click="skip"
    :class="[
      'splash-overlay fixed inset-0 z-[9999] flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-white font-[\'Outfit\',sans-serif] text-slate-900 dark:bg-slate-950 dark:text-white',
      isExiting ? 'splash-overlay--exit' : ''
    ]"
  >
    <!-- Subtle radial emerald aura behind the emblem (GPU opacity + scale only) -->
    <div
      aria-hidden="true"
      class="splash-glow pointer-events-none absolute h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl dark:bg-emerald-500/25"
    ></div>

    <!-- Center Brand Stack -->
    <div class="relative z-10 flex flex-col items-center">
      <!-- 0.0s–0.45s: Shield / Vault Emblem with spring scale-in & emerald pulse ring -->
      <div class="splash-emblem relative grid h-20 w-20 place-items-center">
        <!-- Expanding emerald pulse ring -->
        <span
          aria-hidden="true"
          class="splash-ring pointer-events-none absolute inset-0 rounded-[1.45rem] border border-emerald-500/45 shadow-[0_0_28px_rgba(16,185,129,0.4)]"
        ></span>

        <!-- Branded Rounded Vault Tile -->
        <div class="relative grid h-20 w-20 place-items-center rounded-[1.45rem] border border-emerald-500/30 bg-gradient-to-b from-slate-900 to-slate-950 shadow-[0_14px_36px_rgba(16,185,129,0.28)] dark:border-emerald-400/25">
          <svg
            viewBox="0 0 120 120"
            class="h-12 w-12"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="sb-splash-shield" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#34d399" />
                <stop offset="55%" stop-color="#10b981" />
                <stop offset="100%" stop-color="#059669" />
              </linearGradient>
              <linearGradient id="sb-splash-dial" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#ecfdf5" />
                <stop offset="100%" stop-color="#a7f3d0" />
              </linearGradient>
            </defs>

            <!-- Outer Emerald Shield -->
            <path
              d="M60 12 L96 27 V58 C96 82 79 100 60 108 C41 100 24 82 24 58 V27 Z"
              fill="url(#sb-splash-shield)"
            />
            <!-- Inner Obsidian Shield Core -->
            <path
              d="M60 21 L88 33 V57.5 C88 77 74.5 91.5 60 99 C45.5 91.5 32 77 32 57.5 V33 Z"
              fill="#020617"
              fill-opacity="0.92"
            />
            <!-- Vault Ring & Locking Spokes -->
            <g class="splash-dial">
              <circle cx="60" cy="58" r="15.5" fill="none" stroke="url(#sb-splash-shield)" stroke-width="4" />
              <circle cx="60" cy="58" r="6" fill="url(#sb-splash-dial)" />
              <g stroke="url(#sb-splash-dial)" stroke-width="2.8" stroke-linecap="round">
                <line x1="60" y1="39" x2="60" y2="47" />
                <line x1="60" y1="69" x2="60" y2="77" />
                <line x1="41" y1="58" x2="49" y2="58" />
                <line x1="71" y1="58" x2="79" y2="58" />
              </g>
            </g>
          </svg>
        </div>
      </div>

      <!-- 0.35s–0.75s: Wordmark slides up alongside thin emerald progress bar -->
      <div class="splash-wordmark mt-5 flex flex-col items-center text-center">
        <div class="flex items-center gap-1.5">
          <span class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Secure<span class="text-emerald-600 dark:text-emerald-400">Bank</span>
          </span>
        </div>
        <span class="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
          Mobile Banking
        </span>

        <!-- GPU-composited scaleX progress bar -->
        <div class="mt-4 h-1 w-36 overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800/90">
          <div class="splash-progress h-full w-full rounded-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 shadow-[0_0_10px_rgba(16,185,129,0.65)]"></div>
        </div>
      </div>
    </div>

    <!-- Subtle early-dismiss hint -->
    <button
      type="button"
      @click.stop="skip"
      class="splash-skip absolute bottom-8 rounded-full px-3 py-1 text-[11px] font-medium tracking-wide text-slate-400 transition-colors hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-500 dark:hover:text-slate-300"
    >
      Tap to skip
    </button>
  </div>
</template>

<style scoped>
.splash-overlay {
  opacity: 1;
  transform: scale(1);
  will-change: transform, opacity;
  transition:
    opacity 300ms cubic-bezier(0.4, 0, 0.2, 1),
    transform 300ms cubic-bezier(0.4, 0, 0.2, 1);
}

/* 1.15s–1.45s: Entire splash fades and scales out smoothly (scale(1.03), opacity: 0) */
.splash-overlay--exit {
  opacity: 0;
  transform: scale(1.03);
  pointer-events: none;
}

/* 0.0s–0.45s: Shield/vault emblem scales in with spring curve */
.splash-emblem {
  will-change: transform, opacity;
  animation: emblem-in 450ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.splash-dial {
  transform-origin: 60px 58px;
  animation: dial-lock 560ms cubic-bezier(0.22, 1, 0.36, 1) 40ms both;
}

.splash-glow {
  will-change: transform, opacity;
  animation: glow-pulse 1150ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.splash-ring {
  will-change: transform, opacity;
  animation: ring-pulse 800ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both;
}

/* 0.35s–0.75s: Wordmark slides up (translateY(10px) -> 0, opacity: 0 -> 1) */
.splash-wordmark {
  will-change: transform, opacity;
  animation: wordmark-up 400ms cubic-bezier(0.22, 1, 0.36, 1) 350ms both;
}

/* 0.35s–1.08s: Thin emerald progress bar fills across via GPU scaleX */
.splash-progress {
  transform-origin: left center;
  will-change: transform;
  animation: progress-fill 730ms cubic-bezier(0.22, 1, 0.36, 1) 350ms both;
}

.splash-skip {
  animation: skip-fade 300ms ease-out 400ms both;
}

@keyframes emblem-in {
  0% {
    opacity: 0;
    transform: scale(0.72) translateY(6px);
  }
  70% {
    opacity: 1;
    transform: scale(1.04) translateY(0);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes dial-lock {
  0% {
    transform: rotate(-36deg) scale(0.88);
  }
  100% {
    transform: rotate(0deg) scale(1);
  }
}

@keyframes glow-pulse {
  0% {
    opacity: 0;
    transform: scale(0.6);
  }
  45% {
    opacity: 1;
    transform: scale(1.08);
  }
  100% {
    opacity: 0.75;
    transform: scale(1);
  }
}

@keyframes ring-pulse {
  0% {
    opacity: 0.85;
    transform: scale(0.92);
  }
  100% {
    opacity: 0;
    transform: scale(1.36);
  }
}

@keyframes wordmark-up {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes progress-fill {
  0% {
    transform: scaleX(0);
  }
  100% {
    transform: scaleX(1);
  }
}

@keyframes skip-fade {
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}
</style>
