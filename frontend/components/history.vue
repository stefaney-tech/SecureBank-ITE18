<script setup>
import { computed, ref } from 'vue';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Search } from 'lucide-vue-next';
import { useAccountStore } from '~/stores/accountStore';

const accountStore = useAccountStore();

const filterMode = ref('all');
const searchQuery = ref('');

const signedPhpFormatter = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  signDisplay: 'exceptZero',
});
const dateFormatter = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: 'numeric',
  minute: '2-digit',
});

const filteredTransactions = computed(() => {
  const needle = searchQuery.value.trim().toLowerCase();
  return [...accountStore.transactions]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .filter((tx) => {
      const isCredit = Number(tx.amount) > 0;
      if (filterMode.value === 'credit' && !isCredit) return false;
      if (filterMode.value === 'debit' && isCredit) return false;
      if (!needle) return true;
      return (
        tx.description.toLowerCase().includes(needle) ||
        tx.type.toLowerCase().includes(needle)
      );
    });
});
</script>

<template>
  <div class="flex w-full flex-col gap-6 animate-in fade-in duration-300">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg font-semibold text-slate-900 dark:text-white">Transaction History</h1>
        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Live ledger synced via <span class="font-mono">/api/transactions</span>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="relative">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search ledger..."
            class="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </label>

        <div class="flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
          <button
            v-for="opt in [{ id: 'all', label: 'All' }, { id: 'credit', label: 'Credits' }, { id: 'debit', label: 'Debits' }]"
            :key="opt.id"
            type="button"
            @click="filterMode = opt.id"
            :class="`rounded-md px-2.5 py-1 font-medium transition-colors ${
              filterMode === opt.id
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`"
          >
            {{ opt.label }}
          </button>
        </div>

        <button
          type="button"
          :disabled="accountStore.apiSyncing"
          @click="accountStore.hydrateFromApi()"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:shadow-none dark:hover:bg-slate-700"
        >
          <RefreshCw :class="`h-3.5 w-3.5 ${accountStore.apiSyncing ? 'animate-spin' : ''}`" />
          Sync API
        </button>
      </div>
    </header>

    <div class="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700/60 dark:bg-slate-800 dark:shadow-lg">
      <p v-if="filteredTransactions.length === 0" class="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
        No transactions match your filter.
      </p>

      <div v-else class="space-y-3">
        <div
          v-for="txn in filteredTransactions"
          :key="txn.id"
          class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:bg-slate-100 dark:border-slate-700/50 dark:bg-slate-800/50 dark:hover:bg-slate-700/30"
        >
          <div class="flex min-w-0 items-center gap-4">
            <div
              :class="`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                Number(txn.amount) > 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`"
            >
              <ArrowDownLeft v-if="Number(txn.amount) > 0" class="h-4 w-4" />
              <ArrowUpRight v-else class="h-4 w-4" />
            </div>

            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-slate-900 dark:text-white">{{ txn.description }}</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ dateFormatter.format(new Date(txn.created_at)) }} • <span class="font-mono uppercase">{{ txn.type.replace(/_/g, ' ') }}</span>
              </p>
            </div>
          </div>

          <div class="shrink-0 pl-3 text-right">
            <p
              :class="`font-mono text-sm font-semibold ${
                Number(txn.amount) > 0
                  ? 'text-emerald-600 dark:text-emerald-500'
                  : 'text-slate-900 dark:text-slate-100'
              }`"
            >
              {{ signedPhpFormatter.format(Number(txn.amount)) }}
            </p>
            <p class="mt-1 text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">{{ txn.status }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
