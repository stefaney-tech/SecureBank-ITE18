<script setup>
import { ref } from "vue";
import {
  Eye,
  EyeOff,
  Loader2,
  Menu,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-vue-next";
import { useAccountStore } from "~/stores/accountStore";

const isLoading = ref(false);
const accountStore = useAccountStore();

const email = ref("liam@bank.local");
const password = ref("");
const showPassword = ref(false);
const isMobileMenuOpen = ref(false);

const error = ref(
  useRoute().query.reason === "idle"
    ? "Session expired. For your security, you were signed out after 10 minutes of inactivity. Please log in again."
    : "",
);
const handleSubmit = async () => {
  isLoading.value = true;
  const r = await accountStore.send("auth/login", {
    email: email.value,
    password: password.value,
    deviceId:
      localStorage.bankDevice ||
      (localStorage.bankDevice = crypto.randomUUID()),
  });
  isLoading.value = false;
  if (!r.ok) {
    error.value = r.error;
    return;
  }
  // Optional host integration supplies a previously authorized push token.
  if (typeof window.secureBankPushToken === "function") {
    try {
      const token = await window.secureBankPushToken();
      if (token)
        await accountStore.send("v1/notifications/device-token", {
          deviceToken: token,
          platform: "WEB",
        });
    } catch {
      console.warn("Push registration unavailable");
    }
  }
  await navigateTo(r.role === "ADMIN" ? "/admin" : "/mobile");
};
const handleNavigateToRegister = () => {
  navigateTo("/register");
};
</script>

<template>
  <div
    class="relative min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-500/30 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100"
  >
    <!-- ================= DYNAMIC GLOWING BACKGROUND ================= -->
    <div class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div
        class="absolute -left-[10%] -top-[10%] h-[700px] w-[700px] rounded-full bg-emerald-400/20 blur-[120px] dark:bg-emerald-600/20"
      ></div>
      <div
        class="absolute -bottom-[10%] -right-[10%] h-[800px] w-[800px] rounded-full bg-indigo-400/15 blur-[150px] dark:bg-indigo-600/20"
      ></div>
      <div
        class="absolute left-1/2 top-1/2 h-[600px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-cyan-300/15 blur-[120px] dark:bg-cyan-900/20"
      ></div>
    </div>

    <div class="relative z-10 flex min-h-screen flex-col">
      <!-- FLOATING NAVBAR (LIQUID GLASS) -->
      <div class="px-4 pt-6 sm:px-8">
        <nav
          class="mx-auto flex w-full max-w-6xl items-center justify-between rounded-full border border-slate-200 bg-white/70 px-6 py-3 shadow-sm backdrop-blur-2xl dark:border-white/10 dark:bg-white/[0.03] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]"
        >
          <NuxtLink to="/" class="flex items-center gap-2 focus:outline-none">
            <ShieldCheck
              class="h-6 w-6 text-emerald-600 dark:text-emerald-400"
            />
            <span
              class="text-lg font-bold tracking-tight text-slate-900 drop-shadow-md dark:text-white"
              >SecureBank</span
            >
          </NuxtLink>

          <div class="hidden items-center gap-8 md:flex">
            <NuxtLink
              to="/"
              class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-white/70 dark:hover:text-white"
              >Home</NuxtLink
            >
            <NuxtLink
              to="/#features"
              class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-white/70 dark:hover:text-white"
              >Features</NuxtLink
            >
            <NuxtLink
              to="/#policies"
              class="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-white/70 dark:hover:text-white"
              >Rates &amp; Policies</NuxtLink
            >
            <NuxtLink
              to="/mobile"
              class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600 dark:text-white/70 dark:hover:text-emerald-400"
            >
              <Smartphone class="h-4 w-4" /> Mobile App
            </NuxtLink>
          </div>

          <div class="flex items-center gap-4">
            <ThemeToggle />
            <div class="hidden items-center gap-4 md:flex">
              <NuxtLink
                to="/register"
                class="rounded-full bg-emerald-500 px-6 py-2 text-sm font-semibold text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_25px_rgba(16,185,129,0.6)] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-50 dark:focus:ring-offset-slate-900"
              >
                Open Account
              </NuxtLink>
            </div>

            <button
              type="button"
              aria-label="Toggle menu"
              class="text-slate-600 hover:text-slate-900 focus:outline-none dark:text-white/70 dark:hover:text-white md:hidden"
              @click="isMobileMenuOpen = !isMobileMenuOpen"
            >
              <X v-if="isMobileMenuOpen" class="h-6 w-6" />
              <Menu v-else class="h-6 w-6" />
            </button>
          </div>
        </nav>

        <!-- Mobile Menu Dropdown -->
        <div
          v-if="isMobileMenuOpen"
          class="mx-auto mt-3 flex max-w-6xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90 md:hidden"
        >
          <NuxtLink
            to="/"
            class="text-sm font-medium text-slate-700 hover:text-emerald-600 dark:text-slate-200"
            @click="isMobileMenuOpen = false"
            >Home</NuxtLink
          >
          <NuxtLink
            to="/mobile"
            class="text-sm font-medium text-slate-700 hover:text-emerald-600 dark:text-slate-200"
            @click="isMobileMenuOpen = false"
            >Mobile App</NuxtLink
          >
          <NuxtLink
            to="/register"
            class="rounded-full bg-emerald-500 py-2.5 text-center text-sm font-semibold text-slate-950"
            @click="isMobileMenuOpen = false"
            >Open Account</NuxtLink
          >
        </div>
      </div>

      <!-- HERO & LOGIN SECTION -->
      <main class="mx-auto w-full max-w-5xl flex-1 px-4 py-16 sm:py-24">
        <!-- THE MAIN LIQUID GLASS CARD -->
        <div
          class="relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white/70 px-6 py-16 shadow-lg backdrop-blur-2xl sm:px-12 sm:py-20 dark:border-white/10 dark:bg-slate-900/40 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]"
        >
          <!-- Subtle Dot Pattern overlay (top right) -->
          <div
            class="absolute right-0 top-0 -z-10 h-64 w-64 opacity-20"
            style="
              background-image: radial-gradient(
                rgba(16, 185, 129, 0.4) 1.5px,
                transparent 1.5px
              );
              background-size: 16px 16px;
              mask-image: radial-gradient(circle, black, transparent);
            "
          ></div>

          <div class="mx-auto max-w-lg text-center">
            <h1
              class="bg-gradient-to-br from-emerald-400 to-emerald-700 bg-clip-text pb-2 text-4xl font-bold leading-normal tracking-tight text-transparent drop-shadow-sm sm:text-5xl dark:from-emerald-300 dark:to-emerald-600"
            >
              Login
            </h1>
            <p class="mt-4 text-sm text-slate-600 dark:text-white/70">
              Welcome back! Log in to access your SecureBank Mobile App.
            </p>
          </div>

          <div class="mx-auto mt-12 max-w-2xl">
            <form
              @submit.prevent="handleSubmit"
              class="flex flex-col items-center space-y-6"
            >
              <!-- Inputs (Side by side on desktop) -->
              <div class="flex w-full flex-col gap-4 sm:flex-row">
                <div class="flex-1">
                  <input
                    type="email"
                    required
                    v-model="email"
                    placeholder="Enter your Email"
                    class="w-full rounded-xl border border-slate-200 bg-white/80 px-5 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-md transition-all focus:border-emerald-500/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500/50 dark:border-white/10 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-white/40 dark:focus:bg-slate-950/80"
                  />
                </div>
                <div class="relative flex-1">
                  <input
                    :type="showPassword ? 'text' : 'password'"
                    required
                    v-model="password"
                    placeholder="Enter your Password"
                    class="w-full rounded-xl border border-slate-200 bg-white/80 py-3.5 pl-5 pr-11 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-md transition-all focus:border-emerald-500/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500/50 dark:border-white/10 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-white/40 dark:focus:bg-slate-950/80"
                  />
                  <button
                    type="button"
                    :aria-label="
                      showPassword ? 'Hide password' : 'Show password'
                    "
                    @click="showPassword = !showPassword"
                    class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-700 dark:text-white/40 dark:hover:text-white/70"
                  >
                    <EyeOff v-if="showPassword" class="h-4 w-4" />
                    <Eye v-else class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p role="alert" class="text-rose-500">{{ error }}</p>

              <div class="w-full max-w-sm space-y-4">
                <button
                  type="submit"
                  class="flex h-[50px] w-full items-center justify-center rounded-full bg-emerald-500 text-sm font-bold uppercase tracking-widest text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-50 dark:focus:ring-offset-slate-950"
                >
                  Login
                </button>
                <button
                  type="button"
                  @click="handleNavigateToRegister"
                  class="w-full rounded-full border border-slate-200 bg-white py-3.5 text-sm font-medium text-slate-900 backdrop-blur-md transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:ring-offset-2 focus:ring-offset-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 dark:focus:ring-white/20 dark:focus:ring-offset-slate-950"
                >
                  Sign Up
                </button>
              </div>

              <p class="text-xs text-slate-500">
                Classroom demo · Use fictional credentials only. Contact the
                demo host for access.
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>

    <!-- Full-Screen Loading Overlay -->
    <div
      v-if="isLoading"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50/80 backdrop-blur-sm transition-all dark:bg-slate-950/80"
    >
      <Loader2
        class="h-10 w-10 animate-spin text-emerald-600 dark:text-emerald-500"
      />
      <p
        class="mt-4 font-mono text-sm font-medium tracking-widest text-emerald-600 animate-pulse dark:text-emerald-500"
      >
        AUTHENTICATING...
      </p>
    </div>
  </div>
</template>
