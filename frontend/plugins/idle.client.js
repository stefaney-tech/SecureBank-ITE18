import { useAccountStore } from "~/stores/accountStore";
export default defineNuxtPlugin((nuxt) => {
  const bank = useAccountStore(nuxt.$pinia);
  let ending = false,
    checking = false,
    lastPing = 0,

    wasSignedIn = false;
  const deadline = () =>
    Number(document.cookie.match(/(?:^|; )bankDeadline=(\d+)/)?.[1] || 0);
  function end(idle) {
    if (ending) return;
    ending = true;

    bank.endSession(idle);
  }
  function check() {
    if (ending || checking || !bank.user.email) return;
    const until = deadline();
    if (!until) {
      if (wasSignedIn) end(true);
      return;
    }
    wasSignedIn = true;
    if (Date.now() < until) return;
    checking = true;
    document.body.style.visibility = "hidden";
    $fetch("/api/auth/status", { retry: 0 })
      .then((r) => {
        if (!r.ok || r.expiresAt <= Date.now()) return end(true);
        document.body.style.visibility = "";
      })
      .catch(() => end(true))
      .finally(() => {
        checking = false;
      });
  }
  async function touch() {
    if (ending || checking || !bank.user.email || Date.now() >= deadline())
      return check();
    lastPing = Date.now();
    try {
      await $fetch("/api/auth/activity", {
        method: "POST",
        body: {},
        retry: 0,
      });
    } catch (e) {
      if (e.statusCode === 401) end(true);
    }
  }
  function activity(event) {
    if (!event.isTrusted || !bank.user.email || document.hidden) return;
    if (Date.now()-lastPing>=1000 || deadline()-Date.now()<3000) touch()
  }
  for (const name of ["pointerdown", "keydown", "wheel", "touchstart"])
    window.addEventListener(name, activity, { passive: true });
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
    else check();
  });
  setInterval(check, 500);
});
