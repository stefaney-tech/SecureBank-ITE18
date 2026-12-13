<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  AlertCircle, Camera, Check, Copy, Flashlight, ImageUp,
  RefreshCw, ScanLine, ShieldCheck, Sparkles, Store, User, X, ZoomIn
} from 'lucide-vue-next';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { useAccountStore, MERCHANT_CASHBACK_RATE, MINIMUM_BALANCE } from '~/stores/accountStore';
import { buildQrPayloadUrl, createQrRequestId, parseQrPayload } from '~/utils/qrPayload';

const props = defineProps({
  isOpen: Boolean,
  initialTarget: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['close', 'scanned']);
const accountStore = useAccountStore();

const decodeJsQr = typeof jsQR === 'function' ? jsQR : jsQR?.default;

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500';
const INPUT_CLASS = 'w-full rounded-lg border border-slate-200 bg-slate-100/90 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:border-slate-700/60 dark:bg-slate-900/60 dark:text-white dark:placeholder:text-slate-500';

const TABS = [
  { id: 'scan', label: 'Scan QR' },
  { id: 'my-qr', label: 'My QR' },
];

const SAMPLE_MERCHANT = { name: 'Mercury Drug Store', accountNumber: 'PH-MERCH-8821-00', qrType: 'merchant', amount: '', reqId: '' };
const SAMPLE_PERSONAL = { name: 'Maria Santos', accountNumber: 'PH-4417-0356-18', qrType: 'personal', amount: '', reqId: '' };

const phpFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const tab = ref('scan');
const scannedTarget = ref(null);
const amount = ref('');
const error = ref('');
const receipt = ref(null);
const scanFlash = ref(false);

// Live Camera Scanner State (iPhone 11 Pro Max Safari/PWA + Xiaomi 13 Ultra Chrome/PWA)
const videoEl = ref(null);
const fileInputEl = ref(null);
const cameraState = ref('idle'); // 'idle' | 'starting' | 'active' | 'denied' | 'unsupported'
const cameraErrorMsg = ref('');
const facingMode = ref('environment');
const supportsTorch = ref(false);
const torchOn = ref(false);
const supportsZoom = ref(false);
const zoomRange = ref({ min: 1, max: 1 });
const zoomLevel = ref(1);

let mediaStream = null;
let scanTimer = 0;
let scanCanvas = null;
let scanCtx = null;
let barcodeDetector = null;
let frameParity = 0;

// My QR Generator + Live Receiver State
const myQrMode = ref('personal'); // 'personal' | 'merchant'
const requestAmount = ref('');
const qrDataUrl = ref('');
const activeReqId = ref('');
const incomingPayment = ref(null);
const copiedLink = ref(false);
let pollTimer = 0;
let qrRenderToken = 0;

const fullName = computed(() => `${accountStore.user?.first_name || 'Liam'} ${accountStore.user?.last_name || 'Salcedo'}`.trim());
const myAccountNumber = computed(() => accountStore.account?.account_number || 'PH-8820-1092-44');
const cashbackPct = computed(() => Math.round(MERCHANT_CASHBACK_RATE * 100));

const myQrRecipientName = computed(() =>
  myQrMode.value === 'merchant' ? `${fullName.value} Store` : fullName.value
);
const myQrAccount = computed(() =>
  myAccountNumber.value
);

const currentOrigin = () => {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://securebank.app';
};

const myQrPayloadUrl = computed(() =>
  buildQrPayloadUrl({
    origin: currentOrigin(),
    name: myQrRecipientName.value,
    accountNumber: myQrAccount.value,
    qrType: myQrMode.value,
    amount: requestAmount.value,
    reqId: activeReqId.value,
  })
);

const showConfetti = computed(() => Boolean(receipt.value || incomingPayment.value));

// ================= CAMERA LIFECYCLE & REAL-TIME DECODER =================

const stopCamera = () => {
  if (scanTimer) {
    window.clearTimeout(scanTimer);
    scanTimer = 0;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {}
    });
    mediaStream = null;
  }
  if (videoEl.value) {
    try {
      videoEl.value.pause();
      videoEl.value.srcObject = null;
    } catch {}
  }
  torchOn.value = false;
  supportsTorch.value = false;
  supportsZoom.value = false;
  zoomLevel.value = 1;
  if (cameraState.value === 'active' || cameraState.value === 'starting') {
    cameraState.value = 'idle';
  }
};

const ensureBarcodeDetector = () => {
  if (barcodeDetector !== null) return barcodeDetector;
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      barcodeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      return barcodeDetector;
    } catch {
      barcodeDetector = undefined;
    }
  } else {
    barcodeDetector = undefined;
  }
  return barcodeDetector;
};

const applyDecodedTarget = (rawValue) => {
  const parsed = parseQrPayload(rawValue);
  if (!parsed) return false;

  // Haptic tap on Android (Xiaomi 13 Ultra)
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(45);
    } catch {}
  }

  scanFlash.value = true;
  stopCamera();

  window.setTimeout(() => {
    scanFlash.value = false;
    error.value = '';
    receipt.value = null;
    scannedTarget.value = parsed;
    amount.value = parsed.amount || '';
  }, 160);

  return true;
};

const scanVideoFrame = async () => {
  if (!props.isOpen || tab.value !== 'scan' || scannedTarget.value || receipt.value) {
    stopCamera();
    return;
  }

  const video = videoEl.value;
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    scanTimer = window.setTimeout(scanVideoFrame, 90);
    return;
  }

  // 1. Fast hardware BarcodeDetector pass (Android Chrome on Xiaomi 13 Ultra)
  const detector = ensureBarcodeDetector();
  if (detector) {
    try {
      const hits = await detector.detect(video);
      if (hits && hits.length > 0 && hits[0].rawValue) {
        if (applyDecodedTarget(hits[0].rawValue)) return;
      }
    } catch {
      // Fall through to jsQR canvas decoder
    }
  }

  // 2. Universal jsQR 2D canvas pass (essential for iPhone 11 Pro Max iOS Safari & PWA)
  if (decodeJsQr) {
    try {
      if (!scanCanvas) {
        scanCanvas = document.createElement('canvas');
        scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
      }

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      frameParity = (frameParity + 1) % 2;

      // Alternate between a crisp center square crop (fast focus lock) and full frame
      const targetDim = 440;
      if (frameParity === 0) {
        const side = Math.min(vw, vh) * 0.82;
        const sx = (vw - side) * 0.5;
        const sy = (vh - side) * 0.5;
        scanCanvas.width = targetDim;
        scanCanvas.height = targetDim;
        scanCtx.drawImage(video, sx, sy, side, side, 0, 0, targetDim, targetDim);
      } else {
        const scale = Math.min(1, targetDim / Math.max(vw, vh));
        const cw = Math.max(1, Math.round(vw * scale));
        const ch = Math.max(1, Math.round(vh * scale));
        scanCanvas.width = cw;
        scanCanvas.height = ch;
        scanCtx.drawImage(video, 0, 0, cw, ch);
      }

      const imgData = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
      const code = decodeJsQr(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: 'attemptBoth',
      });
      if (code && code.data) {
        if (applyDecodedTarget(code.data)) return;
      }
    } catch {
      // Ignore transient frame read errors while video stream initializes
    }
  }

  scanTimer = window.setTimeout(scanVideoFrame, 80);
};

const startCamera = async () => {
  if (typeof window === 'undefined') return;
  stopCamera();
  cameraErrorMsg.value = '';

  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    cameraState.value = 'unsupported';
    cameraErrorMsg.value = 'Live camera requires HTTPS or a supported mobile browser. You can still upload/take a QR photo below.';
    return;
  }

  cameraState.value = 'starting';

  try {
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: facingMode.value },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
    } catch {
      // Fallback without resolution constraints for strict WebViews
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: true,
      });
    }

    // Modal might have closed while awaiting user permission prompt
    if (!props.isOpen || tab.value !== 'scan' || scannedTarget.value) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    mediaStream = stream;
    const [track] = stream.getVideoTracks();

    if (track) {
      // Hint continuous autofocus (crucial for Xiaomi 13 Ultra 1-inch main sensor)
      if (typeof track.applyConstraints === 'function') {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      }

      if (typeof track.getCapabilities === 'function') {
        try {
          const caps = track.getCapabilities() || {};
          supportsTorch.value = Boolean(caps.torch);
          if (caps.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max >= 1.8) {
            supportsZoom.value = true;
            zoomRange.value = {
              min: caps.zoom.min || 1,
              max: Math.min(caps.zoom.max, 3),
            };
            zoomLevel.value = 1;
          }
        } catch {}
      }
    }

    await nextTick();
    const video = videoEl.value;
    if (video) {
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.srcObject = stream;
      await video.play();
    }

    cameraState.value = 'active';
    scanTimer = window.setTimeout(scanVideoFrame, 100);
  } catch (err) {
    cameraState.value = 'denied';
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      cameraErrorMsg.value = 'Camera permission denied. Allow camera access in browser settings or scan from a QR photo below.';
    } else {
      cameraErrorMsg.value = 'Could not access camera. You can scan a QR photo or use a quick preset below.';
    }
  }
};

const flipCamera = () => {
  facingMode.value = facingMode.value === 'environment' ? 'user' : 'environment';
  startCamera();
};

const toggleTorch = async () => {
  if (!mediaStream) return;
  const [track] = mediaStream.getVideoTracks();
  if (!track || typeof track.applyConstraints !== 'function') return;
  const next = !torchOn.value;
  try {
    await track.applyConstraints({ advanced: [{ torch: next }] });
    torchOn.value = next;
  } catch {}
};

const toggleZoom = async () => {
  if (!mediaStream || !supportsZoom.value) return;
  const [track] = mediaStream.getVideoTracks();
  if (!track || typeof track.applyConstraints !== 'function') return;
  const targetZoom = zoomLevel.value < 1.5
    ? Math.min(2, zoomRange.value.max)
    : zoomRange.value.min;
  try {
    await track.applyConstraints({ advanced: [{ zoom: targetZoom }] });
    zoomLevel.value = targetZoom;
  } catch {}
};

// Photo / Gallery QR Decoder Fallback (works even if camera permission is blocked)
const triggerPhotoInput = () => {
  error.value = '';
  fileInputEl.value?.click();
};

const handleImageUpload = async (event) => {
  const file = event.target?.files?.[0];
  if (event.target) event.target.value = '';
  if (!file) return;

  error.value = '';

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const detector = ensureBarcodeDetector();
    if (detector) {
      try {
        const hits = await detector.detect(img);
        if (hits && hits.length > 0 && hits[0].rawValue) {
          applyDecodedTarget(hits[0].rawValue);
          return;
        }
      } catch {}
    }

    if (decodeJsQr) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      // Try two scales (900px and 520px) so high-res phone screenshots decode cleanly
      for (const maxDim of [900, 520]) {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = decodeJsQr(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          applyDecodedTarget(code.data);
          return;
        }
      }
    }

    error.value = 'No valid QR code found in that image. Try holding steady with clear lighting.';
  } catch {
    error.value = 'Could not read that image file. Please try another photo.';
  }
};

// ================= REAL QR GENERATOR & LIVE RECEIVER POLLING =================

const stopPolling = () => {
  if (pollTimer) {
    window.clearInterval(pollTimer);
    pollTimer = 0;
  }
};

const startPolling = () => {
  stopPolling();
  if (typeof window === 'undefined' || !activeReqId.value) return;
  const fetcher = globalThis.$fetch;
  if (typeof fetcher !== 'function') return;

  pollTimer = window.setInterval(async () => {
    if (!props.isOpen || tab.value !== 'my-qr' || incomingPayment.value || !activeReqId.value) {
      return;
    }
    try {
      const res = await fetcher(`/api/qr/status?reqId=${encodeURIComponent(activeReqId.value)}`);
      if (res?.ok && res.settled && res.payment) {
        stopPolling();
        accountStore.receiveQrPayment(res.payment);
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate([40, 60, 80]);
          } catch {}
        }
        incomingPayment.value = res.payment;
      }
    } catch {
      // Ignore transient network errors while polling
    }
  }, 1500);
};

const renderRealQr = async () => {
  const token = ++qrRenderToken;
  try {
    const url = await QRCode.toDataURL(myQrPayloadUrl.value, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
    if (token === qrRenderToken) {
      qrDataUrl.value = url;
    }
  } catch {
    qrDataUrl.value = '';
  }
};

const initMyQrSession = () => {
  incomingPayment.value = null;
  copiedLink.value = false;
  activeReqId.value = createQrRequestId();
  renderRealQr();
  startPolling();
};

const resetReceiveAnother = () => {
  requestAmount.value = '';
  initMyQrSession();
};

const copyQrLink = async () => {
  try {
    await navigator.clipboard.writeText(myQrPayloadUrl.value);
    copiedLink.value = true;
    window.setTimeout(() => {
      copiedLink.value = false;
    }, 2000);
  } catch {}
};

// Regenerate QR image live whenever mode or requested amount changes
watch([myQrMode, requestAmount], () => {
  if (!props.isOpen || tab.value !== 'my-qr') return;
  activeReqId.value = createQrRequestId();
  renderRealQr();
  startPolling();
});

// Switch between live camera ('scan') and QR generator ('my-qr')
watch(tab, (nextTab) => {
  error.value = '';
  if (!props.isOpen) return;
  if (nextTab === 'scan') {
    stopPolling();
    incomingPayment.value = null;
    if (!scannedTarget.value && !receipt.value) {
      startCamera();
    }
  } else {
    stopCamera();
    initMyQrSession();
  }
});

watch(
  () => [props.isOpen, props.initialTarget],
  ([open, initTarget]) => {
    if (!open) {
      stopCamera();
      stopPolling();
      return;
    }

    error.value = '';
    receipt.value = null;
    incomingPayment.value = null;
    scanFlash.value = false;

    if (initTarget && (initTarget.name || initTarget.accountNumber)) {
      tab.value = 'scan';
      scannedTarget.value = { ...initTarget };
      amount.value = initTarget.amount || '';
      stopCamera();
      return;
    }

    tab.value = 'scan';
    scannedTarget.value = null;
    amount.value = '';
    startCamera();
  },
  { immediate: true }
);

const simulateScan = (target) => {
  stopCamera();
  error.value = '';
  amount.value = target.amount || '';
  receipt.value = null;
  scannedTarget.value = { ...target };
};

const rescan = () => {
  scannedTarget.value = null;
  amount.value = '';
  error.value = '';
  receipt.value = null;
  startCamera();
};

const handleQrPay = async () => {
  error.value = '';
  const numAmount = parseFloat(amount.value);
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    error.value = 'Payment amount must be greater than 0.';
    return;
  }

  const res = await accountStore.payViaQr({
    recipient: scannedTarget.value.name,
    recipientAccount: scannedTarget.value.accountNumber,
    amount: numAmount,
    qrType: scannedTarget.value.qrType,
    reqId: scannedTarget.value.reqId || '',
  });

  if (!res.ok) {
    error.value = res.error;
    return;
  }

  receipt.value = {
    recipient: scannedTarget.value.name,
    accountNumber: scannedTarget.value.accountNumber,
    qrType: scannedTarget.value.qrType,
    amount: numAmount,
    cashback: Number(res.cashback || 0),
  };
};

const close = () => {
  stopCamera();
  stopPolling();
  tab.value = 'scan';
  scannedTarget.value = null;
  receipt.value = null;
  incomingPayment.value = null;
  error.value = '';
  emit('close');
};

onBeforeUnmount(() => {
  stopCamera();
  stopPolling();
});
</script>

<template>
  <Transition appear name="liquid-backdrop">
    <div
      v-if="isOpen"
      class="liquid-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 dark:bg-slate-950/80"
      @click.self="close"
    >
      <ConfettiBurst v-if="showConfetti" />

      <Transition appear name="liquid-modal">
        <div v-if="isOpen" class="mx-auto flex w-full max-w-md justify-center">
          <div class="mx-auto flex max-h-[88dvh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl backdrop-blur-md transition-colors duration-300 dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl">

            <!-- Modal Header -->
            <div class="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="grid h-7 w-7 place-items-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <ScanLine class="h-4 w-4" />
                </span>
                <h2 class="text-base font-semibold text-slate-900 dark:text-white">QR Pay</h2>
              </div>
              <button
                type="button"
                @click="close"
                class="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X class="h-5 w-5" />
              </button>
            </div>

            <!-- Tabs -->
            <div role="tablist" aria-label="QR views" class="flex shrink-0 gap-6 border-b border-slate-200 px-5 dark:border-slate-800">
              <button
                v-for="t in TABS"
                :key="t.id"
                type="button"
                role="tab"
                :aria-selected="tab === t.id"
                @click="tab = t.id"
                :class="`relative rounded-sm pb-2.5 pt-2.5 text-sm font-medium transition-colors ${FOCUS_RING} ${tab === t.id ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`"
              >
                {{ t.label }}
                <span v-if="tab === t.id" aria-hidden="true" class="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-emerald-500"></span>
              </button>
            </div>

            <!-- Scrollable Modal Body -->
            <div class="overflow-y-auto overscroll-contain">
              <!-- ================= SCAN TAB ================= -->
              <div v-if="tab === 'scan'" class="p-5">
                <!-- Step 1: Real Live Camera Viewfinder -->
                <div v-if="!scannedTarget" class="flex flex-col items-center gap-3.5">
                  <div class="relative aspect-square w-full max-w-[240px] overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-950 shadow-inner dark:border-slate-800">
                    <!-- Live Hardware Video Stream (iOS Safari playsinline + Android autofocus) -->
                    <video
                      ref="videoEl"
                      autoplay
                      muted
                      playsinline
                      webkit-playsinline
                      class="h-full w-full object-cover"
                    ></video>

                    <!-- Emerald Flash when QR Locks On -->
                    <div
                      v-if="scanFlash"
                      class="absolute inset-0 z-20 grid place-items-center bg-emerald-500/35 backdrop-blur-[2px]"
                    >
                      <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 shadow-lg">
                        <Check class="h-4 w-4" /> QR Locked
                      </span>
                    </div>

                    <!-- Starting / Denied / Fallback Overlay -->
                    <div
                      v-if="cameraState !== 'active'"
                      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-slate-950/90 p-4 text-center"
                    >
                      <Camera class="h-7 w-7 text-emerald-400/80" />
                      <p v-if="cameraState === 'starting'" class="text-xs font-medium text-slate-300">
                        Starting camera…
                      </p>
                      <template v-else>
                        <p class="text-[11px] leading-relaxed text-slate-300">
                          {{ cameraErrorMsg || 'Tap below to enable your camera and scan any SecureBank or QRPh code.' }}
                        </p>
                        <button
                          type="button"
                          @click="startCamera"
                          class="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                        >
                          Enable Camera
                        </button>
                      </template>
                    </div>

                    <!-- Viewfinder Corner Brackets & Laser Line -->
                    <span class="pointer-events-none absolute left-3.5 top-3.5 z-10 h-7 w-7 rounded-tl-xl border-l-[2.5px] border-t-[2.5px] border-emerald-400"></span>
                    <span class="pointer-events-none absolute right-3.5 top-3.5 z-10 h-7 w-7 rounded-tr-xl border-r-[2.5px] border-t-[2.5px] border-emerald-400"></span>
                    <span class="pointer-events-none absolute bottom-3.5 left-3.5 z-10 h-7 w-7 rounded-bl-xl border-b-[2.5px] border-l-[2.5px] border-emerald-400"></span>
                    <span class="pointer-events-none absolute bottom-3.5 right-3.5 z-10 h-7 w-7 rounded-br-xl border-b-[2.5px] border-r-[2.5px] border-emerald-400"></span>
                    <span
                      v-if="cameraState === 'active'"
                      aria-hidden="true"
                      class="scan-line pointer-events-none absolute inset-x-5 z-10 h-0.5 rounded-full bg-emerald-400/90 shadow-[0_0_12px_rgba(52,211,153,0.95)]"
                    ></span>

                    <!-- Floating Camera Controls (Zoom for 1" sensor phones, Torch, Flip) -->
                    <div
                      v-if="cameraState === 'active'"
                      class="absolute inset-x-2.5 bottom-2.5 z-20 flex items-center justify-between"
                    >
                      <div class="flex items-center gap-1.5">
                        <button
                          v-if="supportsZoom"
                          type="button"
                          @click="toggleZoom"
                          title="Toggle 2x optical/crop focus"
                          class="inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md transition-colors hover:bg-slate-800"
                        >
                          <ZoomIn class="h-3 w-3 text-emerald-400" />
                          {{ zoomLevel >= 1.5 ? '2x' : '1x' }}
                        </button>
                        <button
                          v-if="supportsTorch"
                          type="button"
                          @click="toggleTorch"
                          :aria-pressed="torchOn"
                          title="Toggle flashlight"
                          :class="`grid h-7 w-7 place-items-center rounded-full backdrop-blur-md transition-colors ${
                            torchOn ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/80 text-white hover:bg-slate-800'
                          }`"
                        >
                          <Flashlight class="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        @click="flipCamera"
                        title="Switch camera"
                        class="grid h-7 w-7 place-items-center rounded-full bg-slate-900/80 text-white backdrop-blur-md transition-colors hover:bg-slate-800"
                      >
                        <RefreshCw class="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div v-if="error" class="flex w-full items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                    <AlertCircle class="h-4 w-4 shrink-0" />
                    <p>{{ error }}</p>
                  </div>

                  <!-- Photo / Screenshot QR Upload Fallback -->
                  <input
                    ref="fileInputEl"
                    type="file"
                    accept="image/*"
                    class="hidden"
                    @change="handleImageUpload"
                  />
                  <button
                    type="button"
                    @click="triggerPhotoInput"
                    :class="`flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/15 dark:text-emerald-300 ${FOCUS_RING}`"
                  >
                    <ImageUp class="h-4 w-4" />
                    Scan from Photo / Gallery
                  </button>

                  <p class="text-center text-[11px] text-slate-500 dark:text-slate-400">
                    Point at another phone's <strong class="font-semibold text-slate-700 dark:text-slate-200">My QR</strong> or a SecureBank demo code. Merchant QR earns <span class="font-semibold text-emerald-600 dark:text-emerald-400">{{ cashbackPct }}% cashback</span>.
                  </p>

                  <!-- Compact Solo Demo Presets -->
                  <div class="w-full border-t border-slate-200/80 pt-3 dark:border-slate-800">
                    <p class="mb-2 text-center text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Quick Demo Presets
                    </p>
                    <div class="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        @click="simulateScan(SAMPLE_MERCHANT)"
                        :class="`flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-2.5 py-2 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`"
                      >
                        <Store aria-hidden="true" class="h-3.5 w-3.5 shrink-0" />
                        Merchant ({{ cashbackPct }}%)
                      </button>
                      <button
                        type="button"
                        @click="simulateScan(SAMPLE_PERSONAL)"
                        :class="`flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800 ${FOCUS_RING}`"
                      >
                        <User aria-hidden="true" class="h-3.5 w-3.5 shrink-0" />
                        Personal (0%)
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Step 2: Payment Form -->
                <form v-else-if="!receipt" @submit.prevent="handleQrPay" class="space-y-4">
                  <div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-semibold text-slate-900 dark:text-white">{{ scannedTarget.name }}</p>
                      <p class="font-mono text-[11px] text-slate-500 dark:text-slate-400">{{ scannedTarget.accountNumber }}</p>
                    </div>
                    <span :class="`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${scannedTarget.qrType === 'merchant' ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-400' : 'bg-slate-200/70 text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'}`">
                      {{ scannedTarget.qrType === 'merchant' ? `Merchant • ${cashbackPct}%` : 'Personal • 0%' }}
                    </span>
                  </div>

                  <div v-if="error" class="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400">
                    <AlertCircle class="h-4 w-4 shrink-0" />
                    <p>{{ error }}</p>
                  </div>

                  <div>
                    <label for="qr-amount" class="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                      <span>Amount</span>
                      <span class="text-slate-400 dark:text-slate-500">Available: {{ phpFormatter.format(Number(accountStore.account?.balance || 0)) }}</span>
                    </label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">₱</span>
                      <input
                        id="qr-amount"
                        type="number"
                        step="0.01"
                        v-model="amount"
                        placeholder="0.00"
                        :class="`${INPUT_CLASS} py-2 pl-8 pr-3 font-mono`"
                      />
                    </div>
                    <p class="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                      Maintaining balance: ₱{{ MINIMUM_BALANCE.toFixed(2) }}
                    </p>
                  </div>

                  <div class="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      @click="rescan"
                      class="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    >
                      Scan Again
                    </button>
                    <button
                      type="submit"
                      :class="`rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`"
                    >
                      Pay Now
                    </button>
                  </div>
                </form>

                <!-- Step 3: Sender Confirmation Receipt -->
                <div v-else class="flex flex-col items-center py-3 text-center">
                  <div class="receipt-badge grid h-14 w-14 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.35)]">
                    <Check aria-hidden="true" class="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">QR Payment Sent</h3>
                  <p class="mt-1.5 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{{ phpFormatter.format(receipt.amount) }}</p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">To {{ receipt.recipient }}</p>
                  <p v-if="receipt.accountNumber" class="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">{{ receipt.accountNumber }}</p>

                  <p v-if="receipt.qrType === 'merchant'" class="mt-3 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
                    +{{ phpFormatter.format(receipt.cashback) }} Merchant Cashback ({{ cashbackPct }}%) Credited
                  </p>
                  <p v-else class="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
                    Personal QR transfer • 0% cashback applied
                  </p>

                  <button
                    type="button"
                    @click="close"
                    :class="`mt-6 w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`"
                  >
                    Done
                  </button>
                </div>
              </div>

              <!-- ================= MY QR TAB (REAL ISO QR + LIVE RECEIVER) ================= -->
              <div v-else class="p-5">
                <!-- Live Incoming Payment Celebration when scanned & paid by the 2nd phone! -->
                <div v-if="incomingPayment" class="flex flex-col items-center py-3 text-center">
                  <div class="receipt-badge grid h-14 w-14 place-items-center rounded-full border border-emerald-400/40 bg-emerald-500/20 shadow-[0_0_22px_rgba(16,185,129,0.4)]">
                    <Sparkles aria-hidden="true" class="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 class="mt-4 text-base font-semibold text-slate-900 dark:text-white">QR Payment Received!</h3>
                  <p class="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{{ phpFormatter.format(Number(incomingPayment.amount)) }}
                  </p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    From {{ incomingPayment.senderName || 'SecureBank User' }}
                  </p>
                  <p class="mt-2 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Credited instantly to your balance
                  </p>

                  <div class="mt-6 flex w-full gap-2">
                    <button
                      type="button"
                      @click="resetReceiveAnother"
                      class="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      Show QR Again
                    </button>
                    <button
                      type="button"
                      @click="close"
                      :class="`flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 ${FOCUS_RING}`"
                    >
                      Done
                    </button>
                  </div>
                </div>

                <!-- Real Scannable QR Display -->
                <div v-else class="flex flex-col items-center gap-3.5">
                  <!-- Personal vs Merchant QR Toggle for 2-Phone Testing -->
                  <div class="grid w-full grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                    <button
                      type="button"
                      @click="myQrMode = 'personal'"
                      :class="`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        myQrMode === 'personal'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                      }`"
                    >
                      <User class="h-3.5 w-3.5 text-emerald-500" />
                      Personal QR
                    </button>
                    <button
                      type="button"
                      :disabled="!accountStore.user.merchant" title="Verified merchant accounts only" @click="myQrMode = 'merchant'"
                      :class="`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        myQrMode === 'merchant'
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                          : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                      }`"
                    >
                      <Store class="h-3.5 w-3.5 text-emerald-500" />
                      Merchant ({{ cashbackPct }}%)
                    </button>
                  </div>

                  <div class="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                    <!-- High-contrast pure-white QR frame so cameras focus instantaneously in dark rooms -->
                    <div class="relative mx-auto aspect-square w-52 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-200/70">
                      <img
                        v-if="qrDataUrl"
                        :src="qrDataUrl"
                        :alt="`QR code for ${myQrRecipientName}`"
                        class="h-full w-full select-none rounded-lg object-contain"
                      />
                      <div v-else class="grid h-full w-full place-items-center text-xs text-slate-400">
                        Generating QR…
                      </div>

                      <!-- Centered Brand Badge (safe inside Level-H 30% error correction) -->
                      <div
                        v-if="qrDataUrl"
                        aria-hidden="true"
                        class="pointer-events-none absolute left-1/2 top-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg border-2 border-white bg-slate-950 shadow-md"
                      >
                        <ShieldCheck class="h-4 w-4 text-emerald-400" />
                      </div>
                    </div>

                    <div class="mt-3.5 text-center">
                      <div class="inline-flex items-center gap-1.5">
                        <p class="text-sm font-semibold text-slate-900 dark:text-white">{{ myQrRecipientName }}</p>
                        <span
                          v-if="myQrMode === 'merchant'"
                          class="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
                        >
                          {{ cashbackPct }}% Cashback
                        </span>
                      </div>
                      <p class="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">{{ myQrAccount }}</p>
                    </div>
                  </div>

                  <!-- Optional Pre-filled Request Amount -->
                  <div class="w-full">
                    <label for="my-qr-amount" class="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <span>Request specific amount <span class="text-slate-400">(optional)</span></span>
                      <button
                        v-if="requestAmount"
                        type="button"
                        @click="requestAmount = ''"
                        class="text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        Clear
                      </button>
                    </label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 dark:text-slate-400">₱</span>
                      <input
                        id="my-qr-amount"
                        type="number"
                        step="0.01"
                        v-model="requestAmount"
                        placeholder="Any amount"
                        :class="`${INPUT_CLASS} py-1.5 pl-7 pr-3 font-mono text-xs`"
                      />
                    </div>
                  </div>

                  <!-- Live Waiting Indicator + Copy Link -->
                  <div class="flex w-full items-center justify-between gap-2 pt-0.5">
                    <span class="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span class="relative flex h-2 w-2">
                        <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                        <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                      </span>
                      Ready to scan from another phone
                    </span>

                    <button
                      type="button"
                      @click="copyQrLink"
                      class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Check v-if="copiedLink" class="h-3 w-3 text-emerald-500" />
                      <Copy v-else class="h-3 w-3" />
                      {{ copiedLink ? 'Copied' : 'Copy Link' }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
@keyframes scanLine {
  0% { top: 14%; }
  50% { top: 84%; }
  100% { top: 14%; }
}
.scan-line {
  animation: scanLine 2.2s ease-in-out infinite;
}
</style>
