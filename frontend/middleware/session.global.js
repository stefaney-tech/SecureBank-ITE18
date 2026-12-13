import { useAccountStore } from "~/stores/accountStore";
export default defineNuxtRouteMiddleware(async (to) => {
  if (!/^\/(mobile|dashboard|admin|loans)(\/|$)/.test(to.path)) return;
  const store = useAccountStore();
  const result = await store.hydrateFromApi(useRequestFetch());
  if (!result.ok) {
    store.$reset();
    return navigateTo(result.timeout ? "/login?reason=idle" : "/login");
  }
  if (to.path === "/admin" && store.user.role !== "ADMIN")
    return navigateTo("/dashboard");
});
