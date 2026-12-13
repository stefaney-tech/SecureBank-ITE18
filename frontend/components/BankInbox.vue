<script setup>
import { Bell } from "lucide-vue-next";
import { useAccountStore } from "~/stores/accountStore";
const bank = useAccountStore(),
  open = ref(false),
  data = ref([]),
  meta = ref({}),
  page = ref(1),
  error = ref("");
let timer,
  seq = 0;
async function load(p = page.value) {
  const id = ++seq;
  try {
    const r = await $fetch("/api/v1/notifications", {
      query: { page: p, limit: 8 },
      retry: 0,
    });
    if (id !== seq) return;
    page.value = p;
    meta.value = r.meta;
    data.value = r.data;
    error.value = "";
  } catch (e) {
    if (e.statusCode === 401) bank.endSession(true);
    else error.value = "Inbox unavailable";
  }
}
async function read(id) {
  const r = await bank.notify(
    "v1/notifications/" + (id ? id + "/read" : "read-all"),
    {},
    "PATCH",
  );
  if (r.ok) await load();
}
onMounted(() => {
  load();
  timer = setInterval(() => {
    if (!document.hidden) load();
  }, 30000);
});
onUnmounted(() => clearInterval(timer));
</script>
<template>
  <button
    aria-label="Notifications"
    class="mr-2"
    @click="
      open = !open;
      load(1);
    "
  >
    <Bell class="inline w-4 h-4" /> {{ meta.unreadCount || 0 }}
  </button>
  <section
    v-if="open"
    class="fixed right-2 top-8 max-h-[72vh] overflow-y-auto rounded-2xl shadow-xl bg-slate-900 text-white text-sm p-4 w-[min(94vw,390px)] border border-slate-600"
    @keydown.esc="open = false"
  >
    <div class="flex justify-between mb-3">
      <strong>Notifications</strong
      ><button class="text-emerald-300" @click="read()">Mark all read</button
      ><button @click="open = false">Close</button>
    </div>
    <p v-if="error">{{ error }}</p>
    <p v-else-if="!data.length">No notifications yet.</p>
    <button
      v-for="n in data"
      :key="n.id"
      class="block w-full border-t border-slate-700 py-3 text-left"
      @click="read(n.id)"
    >
      <strong :class="n.isRead ? 'text-slate-300' : 'text-emerald-300'">{{
        n.title
      }}</strong>
      <p>{{ n.body }}</p>
      <p class="break-all text-xs text-slate-400">
        {{ n.referenceId }} ·
        {{
          new Date(n.createdAt).toLocaleString("en-PH", {
            timeZone: "Asia/Manila",
          })
        }}
        PHT
      </p>
    </button>
    <div class="flex justify-between">
      <button v-if="page > 1" @click="load(page - 1)">Previous</button
      ><button v-if="page < meta.totalPages" @click="load(page + 1)">
        Next
      </button>
    </div>
  </section>
</template>
