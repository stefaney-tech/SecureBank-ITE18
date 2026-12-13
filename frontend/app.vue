<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useAccountStore } from "~/stores/accountStore";

const route = useRoute();
const accountStore = useAccountStore();

const { theme, initTheme } = useTheme();
initTheme();

useHead({
  htmlAttrs: {
    class: computed(() => (theme.value === "dark" ? "dark" : "")),
  },
});

// Tabs share one mounted track, so switching between them must not trigger any route transition
const MOBILE_TABS = ["/mobile", "/mobile/cards", "/mobile/loans"];
const isMobileTabSwitch = ref(false);

watch(
  () => route.path,
  (to, from) => {
    isMobileTabSwitch.value =
      MOBILE_TABS.includes(to) && MOBILE_TABS.includes(from);
  },
  { flush: "sync" },
);

const pageTransition = computed(() =>
  isMobileTabSwitch.value ? false : { name: "page", mode: "out-in" },
);
</script>

<template>
  <div
    class="relative min-h-screen bg-slate-50 text-slate-900 transition-colors duration-300 overflow-x-clip dark:bg-slate-950 dark:text-slate-100"
  >
    <!-- NuxtLayout applies the layout declared by each page (e.g. 'mobile'); pages without one render as-is -->
    <div
      v-if="
        accountStore.user.email &&
        !['/', '/login', '/register'].includes(route.path)
      "
      class="fixed right-2 top-0 z-[200] rounded bg-slate-800 px-2 text-[11px] text-white"
    >
      <BankInbox :key="accountStore.user.id" /><span
        v-if="accountStore.kyc.status !== 'Verified'"
        >KYC {{ accountStore.kyc.status }} · </span
      ><button @click="accountStore.logout()">Sign out</button>
    </div>
    <NuxtLayout>
      <!-- NuxtPage acts as a window that automatically shows whatever page you navigate to -->
      <NuxtPage :transition="pageTransition" />
    </NuxtLayout>
  </div>
</template>

<style>
/* Nuxt uses these specific class names automatically for page transitions */
.page-enter-active,
.page-leave-active {
  transition:
    opacity 0.15s ease-out,
    transform 0.15s ease-out;
}

.page-enter-from,
.page-leave-to {
  opacity: 0;
  transform: translateY(15px);
}
</style>
