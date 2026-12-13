import { defineStore } from "pinia";

export const MINIMUM_BALANCE = 500;
export const ANNUAL_INTEREST_RATE = 0.04;
export const MERCHANT_CASHBACK_RATE = 0.02;
export const useAccountStore = defineStore("account", {
  state: () => ({
    user: { first_name: "", last_name: "" },
    account: { balance: "0" },
    loan: {},
    credit: { facility: null, application: null, reviews: [] },
    kyc: {},
    loans: [],
    cards: [],
    transactions: [],
    customers: [],
    auditLogs: [],
    pendingApprovals: [],
    deposits: [],
    kycSubmissions: [],
    apiConnected: false,
    apiSyncing: false,
    lastSyncedAt: null,
  }),
  actions: {
    async hydrateFromApi(fetcher = $fetch) {
      try {
        const { ok, ...state } = await fetcher("/api/account");
        this.$patch({
          ...state,
          apiConnected: true,
          lastSyncedAt: new Date().toISOString(),
        });
        return { ok };
      } catch (e) {
        this.apiConnected = false;
        return {
          ok: false,
          timeout: e.data?.code === "ERR_SESSION_TIMEOUT",
          error: e.data?.message || e.message,
        };
      }
    },
    async send(path, body, method = "POST") {
      if (this.apiSyncing)
        return { ok: false, error: "Please wait for the current request." };
      this.apiSyncing = true;
      try {
        const result = await $fetch("/api/" + path, { method, body, retry: 0 });
        if (result.state)
          this.$patch({
            ...result.state,
            apiConnected: true,
            lastSyncedAt: new Date().toISOString(),
          });
        return result;
      } catch (e) {
        if (e.statusCode === 401 && !path.startsWith("auth/"))
          this.endSession(e.data?.code === "ERR_SESSION_TIMEOUT");
        return {
          ok: false,
          error: e.data?.message || "Request failed. Refresh before retrying.",
        };
      } finally {
        this.apiSyncing = false;
      }
    },
    async notify(...args) {
      const r = await this.send(...args);
      if (!r.ok) alert(r.error);
      return r;
    },
    endSession(idle = false) {
      if (import.meta.client) {
        document.body.style.visibility = "hidden";
        this.$reset();
        location.replace(idle ? "/login?reason=idle" : "/login");
      }
    },
    async logout() {
      if ((await this.notify("auth/logout", {})).ok) this.endSession(false);
    },
    transferFunds(b) {
      return this.send("transactions", { ...b, action: "transfer" });
    },
    depositFunds(amount, method) {
      return this.send("transactions", { amount, method, action: "deposit" });
    },
    withdrawFunds(b) {
      return this.send("transactions", { ...b, action: "withdraw" });
    },
    payBill(b) {
      return this.send("transactions", { ...b, action: "pay_bill" });
    },
    buyLoad(b) {
      return this.send("transactions", { ...b, action: "buy_load" });
    },
    payViaQr(b) {
      return this.send("transactions", { ...b, action: "qr_payment" });
    },
    receiveQrPayment() {
      return this.hydrateFromApi();
    },
    creditDailyInterest() {
      return this.send("transactions", { action: "daily_interest" });
    },
    requestCard(b) {
      return this.notify("cards/issue", b);
    },
    toggleCardFreeze(id) {
      return this.notify(
        "cards/" + id + "/freeze",
        { frozen: this.cards.find((c) => c.id === id)?.status !== "Frozen" },
        "PATCH",
      );
    },
    updateCardLimits(b) {
      return this.notify(
        "cards/" + b.cardId + "/limits",
        { ...b, action: "limits" },
        "PATCH",
      );
    },
    activateCard(b) {
      return this.send(
        "cards/" + b.cardId + "/activate",
        { ...b, action: "activate" },
        "PATCH",
      );
    },
    toggleCustomerStatus(id) {
      return this.notify("admin/action", { action: "freeze", id });
    },
    resolveKyc(id, decision) {
      return this.notify("admin/action", { action: "kyc", id, decision });
    },
    resolveApproval(id, decision) {
      return this.notify("admin/action", { action: "review", id, decision });
    },
  },
});
