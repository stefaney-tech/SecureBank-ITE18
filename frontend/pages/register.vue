<script setup>
import { computed, ref } from 'vue';
import {
  AlertCircle, ArrowRight, BadgeCheck, Calendar, CheckCircle2,
  Circle, Eye, FileText, IdCard, Mail, Phone, ShieldCheck, User, X
} from 'lucide-vue-next';
import { useAccountStore, MINIMUM_BALANCE, ANNUAL_INTEREST_RATE } from '~/stores/accountStore';

const accountStore = useAccountStore();

const showPassword = ref(false);
const fullName = ref('');
const phone = ref('');
const email = ref('');
const password = ref('');
const dob = ref('');
const idType = ref('');
const idNumber = ref('');
const maintainingBalanceAck = ref(false);
const personalUseAck = ref(false);
const policyConsent = ref(false);
const policyModalOpen = ref(false);
const error = ref('');

const ID_TYPES = [
  'National ID',
  "Driver's License",
  'Passport',
  'Student/UMID',
];

const annualRateLabel = `${(ANNUAL_INTEREST_RATE * 100).toFixed(1)}% p.a.`;

const age = computed(() => {
  if (!dob.value) return null;
  const birth = new Date(dob.value);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date(Date.now()+8*3600000);
  let years = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birth.getUTCDate())) {
    years -= 1;
  }
  return years;
});

const isAgeValid = computed(() => age.value !== null && age.value >= 18);
const isKycValid = computed(() => Boolean(idType.value) && idNumber.value.trim().length >= 4);
const isPasswordValid = computed(() => /^(?=.*[A-Z])(?=.*\d).{8,}$/.test(password.value));

const policyChecklist = computed(() => [
  {
    id: 'age',
    label: 'Age Requirement (18+ years old)',
    passed: isAgeValid.value,
    detail: dob.value
      ? (isAgeValid.value ? `Verified (${age.value} yrs)` : `Must be at least 18 (currently ${age.value})`)
      : 'Enter date of birth below',
  },
  {
    id: 'kyc',
    label: 'KYC / Valid Government ID',
    passed: isKycValid.value,
    detail: isKycValid.value ? `${idType.value} • ${idNumber.value.trim()}` : 'Select ID type & reference number',
  },
  {
    id: 'balance',
    label: `Maintaining Balance (₱${MINIMUM_BALANCE.toFixed(2)}) & ${annualRateLabel} Daily Interest`,
    passed: maintainingBalanceAck.value,
    detail: maintainingBalanceAck.value ? 'Acknowledged' : 'Confirm policy terms below',
  },
  {
    id: 'personal',
    label: 'Single Personal Account (Non-Merchant, BSP Guidelines)',
    passed: personalUseAck.value,
    detail: personalUseAck.value ? 'Confirmed' : 'Confirm personal use below',
  },
]);

const canSubmit = computed(() =>
  fullName.value.trim().length > 0 &&
  phone.value.trim().length > 0 &&
  email.value.trim().length > 0 &&
  isPasswordValid.value &&
  isAgeValid.value &&
  isKycValid.value &&
  maintainingBalanceAck.value &&
  personalUseAck.value &&
  policyConsent.value
);

const handleCreateAccount = async () => {
  error.value = '';
  if (!fullName.value.trim() || !phone.value.trim() || !email.value.trim()) {
    error.value = 'Please complete your name, phone number, and email address.';
    return;
  }
  if (!isPasswordValid.value) {
    error.value = 'Password must be at least 8 characters with one uppercase letter and one number.';
    return;
  }
  if (!isAgeValid.value) {
    error.value = 'Applicant must be at least 18 years old to open a SecureBank account.';
    return;
  }
  if (!isKycValid.value) {
    error.value = 'Please select a valid government ID type and enter your ID reference number.';
    return;
  }
  if (!maintainingBalanceAck.value || !personalUseAck.value || !policyConsent.value) {
    error.value = 'Please review and accept all SecureBank Account Opening Policies before proceeding.';
    return;
  }

  const r=await accountStore.send('auth/register',{password:password.value,maintainingBalanceAck:maintainingBalanceAck.value,personalUseAck:personalUseAck.value,
    fullName: fullName.value,
    phone: phone.value,
    email: email.value,
    dob: dob.value,
    idType: idType.value,
    idNumber: idNumber.value,
    policyAccepted: policyConsent.value,
  });

  if(!r.ok){error.value=r.error;return}
  navigateTo('/mobile');
};

const handleNavigateToLogin = () => {
  // Navigates to the dedicated login page
  navigateTo('/login');
};

const INPUT_CLASS = 'w-full rounded-xl border border-slate-200 bg-white/80 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 backdrop-blur-md transition-all focus:border-emerald-500/50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500/50 dark:border-white/10 dark:bg-slate-950/60 dark:text-white dark:placeholder:text-white/40 dark:focus:bg-slate-950/80';
const ICON_CLASS = 'h-4 w-4 text-slate-400 dark:text-white/40';
</script>

<template>
  <div class="relative min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-500/30 flex items-center justify-center p-4 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100">

    <!-- ================= DYNAMIC GLOWING BACKGROUND ================= -->
    <div class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div class="absolute -left-[10%] -top-[10%] h-[700px] w-[700px] rounded-full bg-emerald-400/20 blur-[120px] dark:bg-emerald-600/20"></div>
      <div class="absolute -bottom-[10%] -right-[10%] h-[800px] w-[800px] rounded-full bg-indigo-400/15 blur-[150px] dark:bg-indigo-600/20"></div>
      <div class="absolute left-1/2 top-1/2 h-[600px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-[100%] bg-cyan-300/15 blur-[120px] dark:bg-cyan-900/20"></div>
    </div>

    <!-- Theme toggle -->
    <div class="absolute right-4 top-4 z-20">
      <ThemeToggle />
    </div>

    <div class="relative z-10 w-full max-w-2xl">

      <!-- TOP BRANDING -->
      <div class="flex justify-center mb-8">
        <NuxtLink to="/" class="flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-6 py-3 shadow-sm backdrop-blur-2xl transition-transform hover:scale-[1.02] dark:border-white/10 dark:bg-white/[0.03] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
          <ShieldCheck class="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
          <span class="text-lg font-bold tracking-tight text-slate-900 drop-shadow-md dark:text-white">SecureBank</span>
        </NuxtLink>
      </div>

      <!-- MAIN REGISTER CARD -->
      <div class="relative overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white/70 px-6 py-12 shadow-lg backdrop-blur-2xl sm:px-12 dark:border-white/10 dark:bg-slate-900/40 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]">

        <div class="text-center mb-10">
          <h1 class="bg-gradient-to-br from-emerald-400 to-emerald-700 bg-clip-text text-3xl font-bold tracking-tight text-transparent drop-shadow-sm sm:text-4xl dark:from-emerald-300 dark:to-emerald-600">
            Create an Account
          </h1>
          <p class="mt-3 text-sm text-slate-600 dark:text-white/60">
            Join SecureBank today and take control of your finances.
          </p>
        </div>

        <form class="space-y-5" @submit.prevent="handleCreateAccount">

          <div v-if="error" class="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
            <AlertCircle class="h-4 w-4 shrink-0" />
            <p>{{ error }}</p>
          </div>

          <!-- Full Name & Phone Row -->
          <div class="flex flex-col gap-5 sm:flex-row">
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <User :class="ICON_CLASS" />
              </div>
              <input v-model="fullName" type="text" placeholder="Full Name" :class="`${INPUT_CLASS} pl-11 pr-4`" />
            </div>
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <Phone :class="ICON_CLASS" />
              </div>
              <input v-model="phone" type="tel" placeholder="Phone Number" :class="`${INPUT_CLASS} pl-11 pr-4`" />
            </div>
          </div>

          <!-- Email & Date of Birth Row -->
          <div class="flex flex-col gap-5 sm:flex-row">
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <Mail :class="ICON_CLASS" />
              </div>
              <input v-model="email" type="email" placeholder="Email Address" :class="`${INPUT_CLASS} pl-11 pr-4`" />
            </div>
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <Calendar :class="ICON_CLASS" />
              </div>
              <input
                v-model="dob"
                type="date"
                aria-label="Date of Birth"
                :class="`${INPUT_CLASS} pl-11 pr-4`"
              />
            </div>
          </div>

          <!-- Password Field -->
          <div class="relative">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="Create Password"
              :class="`${INPUT_CLASS} pl-5 pr-11`"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 transition-colors hover:text-slate-700 dark:text-white/40 dark:hover:text-white/70"
            >
              <Eye class="h-4 w-4" />
            </button>
          </div>

          <!-- Password Hint -->
          <p class="text-xs text-slate-500 px-2 dark:text-white/40">
            Must be at least 8 characters, with one uppercase letter and one number.
          </p>

          <!-- KYC / Valid Government ID -->
          <div class="flex flex-col gap-5 sm:flex-row">
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <IdCard :class="ICON_CLASS" />
              </div>
              <select
                v-model="idType"
                aria-label="Valid Government ID Type"
                :class="`${INPUT_CLASS} pl-11 pr-4`"
              >
                <option value="" disabled>Select Government ID Type</option>
                <option v-for="type in ID_TYPES" :key="type" :value="type">{{ type }}</option>
              </select>
            </div>
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <BadgeCheck :class="ICON_CLASS" />
              </div>
              <input
                v-model="idNumber"
                type="text"
                placeholder="ID Reference Number"
                :class="`${INPUT_CLASS} pl-11 pr-4 font-mono`"
              />
            </div>
          </div>

          <!-- Account Opening Eligibility & Policy Card -->
          <section class="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 dark:border-white/10 dark:bg-slate-950/50">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/10">
              <div class="flex items-center gap-2">
                <ShieldCheck class="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Account Opening Eligibility &amp; Policy
                </h2>
              </div>
              <button
                type="button"
                @click="policyModalOpen = true"
                class="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 underline decoration-emerald-500/40 underline-offset-4 transition-colors hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                <FileText class="h-3.5 w-3.5" />
                Read Full Account Opening Terms &amp; Privacy Policy
              </button>
            </div>

            <!-- Interactive Checklist -->
            <ul class="mt-3.5 space-y-2.5">
              <li
                v-for="item in policyChecklist"
                :key="item.id"
                class="flex items-start justify-between gap-3 text-xs"
              >
                <div class="flex items-start gap-2">
                  <CheckCircle2
                    v-if="item.passed"
                    class="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                  />
                  <Circle
                    v-else
                    class="mt-0.5 h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600"
                  />
                  <span :class="item.passed ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'">
                    {{ item.label }}
                  </span>
                </div>
                <span
                  :class="`shrink-0 text-[11px] ${item.passed ? 'font-medium text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`"
                >
                  {{ item.detail }}
                </span>
              </li>
            </ul>

            <!-- Policy Acknowledgements -->
            <div class="mt-4 space-y-2.5 border-t border-slate-200 pt-3.5 dark:border-white/10">
              <label class="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  v-model="maintainingBalanceAck"
                  type="checkbox"
                  class="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-900"
                />
                <span>
                  I understand the <strong class="font-semibold text-slate-900 dark:text-white">₱{{ MINIMUM_BALANCE.toFixed(2) }} minimum maintaining balance</strong> policy and <strong class="font-semibold text-slate-900 dark:text-white">{{ annualRateLabel }}</strong> daily-credited interest terms.
                </span>
              </label>

              <label class="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  v-model="personalUseAck"
                  type="checkbox"
                  class="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-900"
                />
                <span>
                  I confirm this is a <strong class="font-semibold text-slate-900 dark:text-white">Single Personal Account</strong> for non-merchant use only, subject to BSP digital banking guidelines.
                </span>
              </label>
            </div>
          </section>

          <!-- Mandatory Policy Consent Checkbox -->
          <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-xs text-slate-700 dark:bg-emerald-500/10 dark:text-slate-200">
            <input
              v-model="policyConsent"
              type="checkbox"
              class="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-900"
            />
            <span class="font-medium">
              I confirm I meet all eligibility requirements and agree to the SecureBank Account Policy
            </span>
          </label>

          <!-- Action Buttons -->
          <div class="pt-2 space-y-4">
            <button
              type="submit"
              :disabled="!canSubmit"
              class="w-full flex items-center justify-center gap-2 rounded-full bg-emerald-500 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all hover:bg-emerald-400 hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-slate-50 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none dark:focus:ring-offset-slate-950"
            >
              Create Account <ArrowRight class="h-4 w-4" />
            </button>

            <div class="text-center mt-6">
              <span class="text-sm text-slate-500 dark:text-white/50">Already have an account? </span>
              <button
                type="button"
                @click="handleNavigateToLogin"
                class="text-sm font-medium text-emerald-700 hover:text-emerald-600 underline decoration-emerald-500/30 underline-offset-4 transition-colors dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Log in here
              </button>
            </div>
          </div>

        </form>
      </div>
    </div>

    <!-- Account Opening Terms & Privacy Policy Modal -->
    <div
      v-if="policyModalOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Account Opening Terms and Privacy Policy"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm dark:bg-slate-950/80"
      @click.self="policyModalOpen = false"
    >
      <div class="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div class="flex items-center gap-2">
            <ShieldCheck class="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h3 class="text-base font-semibold text-slate-900 dark:text-white">
              Account Opening Terms &amp; Privacy Policy
            </h3>
          </div>
          <button
            type="button"
            @click="policyModalOpen = false"
            class="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="max-h-[65vh] space-y-4 overflow-y-auto px-6 py-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <div>
            <h4 class="font-semibold text-slate-900 dark:text-white">1. Age Eligibility</h4>
            <p class="mt-1">Applicants must be at least 18 years of age at the time of registration. Date of birth is verified during onboarding.</p>
          </div>
          <div>
            <h4 class="font-semibold text-slate-900 dark:text-white">2. KYC &amp; Government ID Verification</h4>
            <p class="mt-1">In compliance with Know-Your-Customer (KYC) regulations, applicants must provide a valid government-issued ID (National ID, Driver's License, Passport, or Student/UMID) and its reference number.</p>
          </div>
          <div>
            <h4 class="font-semibold text-slate-900 dark:text-white">3. Maintaining Balance &amp; Interest Terms</h4>
            <p class="mt-1">Accounts require a minimum maintaining balance of ₱{{ MINIMUM_BALANCE.toFixed(2) }}. Eligible balances earn {{ annualRateLabel }} interest, computed and credited daily. Outgoing transfers and QR payments that would drop the balance below ₱{{ MINIMUM_BALANCE.toFixed(2) }} are blocked.</p>
          </div>
          <div>
            <h4 class="font-semibold text-slate-900 dark:text-white">4. Single Personal Account &amp; BSP Compliance</h4>
            <p class="mt-1">Each user may hold one personal savings account for non-merchant use only, governed by Bangko Sentral ng Pilipinas (BSP) digital banking guidelines and SecureBank's Data Privacy Policy.</p>
          </div>
        </div>

        <div class="flex justify-end border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button
            type="button"
            @click="policyModalOpen = false"
            class="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
