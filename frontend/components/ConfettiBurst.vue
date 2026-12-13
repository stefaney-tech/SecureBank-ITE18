<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

const COLORS = [
  '#10b981', // emerald-500
  '#059669', // emerald-600
  '#34d399', // emerald-400
  '#14b8a6', // teal-500
  '#2dd4bf', // teal-400
  '#f59e0b', // amber-500
  '#fbbf24', // amber-400
  '#38bdf8', // sky-400
];

const SHAPES = ['ribbon', 'square', 'circle'];

const canvasEl = ref(null);
const isVisible = ref(true);

let rafId = 0;
let waveTimer = 0;
let particles = [];
let lastWidth = 0;
let lastHeight = 0;
let lastDpr = 0;

const rand = (min, max) => min + Math.random() * (max - min);

const getViewportBox = () => {
  const vv = window.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0) {
    return {
      width: Math.round(vv.width),
      height: Math.round(vv.height),
      top: Math.round(vv.offsetTop || 0),
      left: Math.round(vv.offsetLeft || 0),
    };
  }
  return {
    width: window.innerWidth || document.documentElement.clientWidth || 375,
    height: window.innerHeight || document.documentElement.clientHeight || 667,
    top: 0,
    left: 0,
  };
};

const syncCanvasSize = (canvas, ctx) => {
  const box = getViewportBox();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.style.top = `${box.top}px`;
  canvas.style.left = `${box.left}px`;
  canvas.style.width = `${box.width}px`;
  canvas.style.height = `${box.height}px`;

  if (box.width !== lastWidth || box.height !== lastHeight || dpr !== lastDpr) {
    lastWidth = box.width;
    lastHeight = box.height;
    lastDpr = dpr;
    canvas.width = Math.max(1, Math.floor(box.width * dpr));
    canvas.height = Math.max(1, Math.floor(box.height * dpr));
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return box;
};

const createBurst = (originX, originY, count, angleMin, angleMax, speedMin, speedMax) => {
  for (let i = 0; i < count; i += 1) {
    const angle = rand(angleMin, angleMax);
    const speed = rand(speedMin, speedMax);
    const shape = SHAPES[i % SHAPES.length];
    particles.push({
      x: originX + rand(-12, 12),
      y: originY + rand(-12, 12),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - rand(1.5, 4.2),
      w: shape === 'ribbon' ? rand(9, 13) : rand(6.5, 9),
      h: shape === 'ribbon' ? rand(4.5, 6.5) : rand(6.5, 9),
      r: rand(3.5, 5),
      shape,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: rand(0, Math.PI * 2),
      rotationSpeed: rand(-0.18, 0.18),
      tilt: rand(0, Math.PI * 2),
      tiltSpeed: rand(0.12, 0.28),
      wobble: rand(0, Math.PI * 2),
      wobbleSpeed: rand(0.07, 0.15),
      life: 0,
      maxLife: rand(85, 130), // ~1.4s - 2.1s at 60fps
    });
  }
};

const startConfetti = () => {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dismiss mobile virtual keyboard focus cleanly if an input was just submitted
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    const tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      document.activeElement.blur();
    }
  }

  const box = syncCanvasSize(canvas, ctx);

  // Wave 1: immediate center burst right over the receipt checkmark badge
  createBurst(box.width * 0.5, box.height * 0.4, 56, 0, Math.PI * 2, 4.5, 12.5);

  // Wave 2: side celebratory cannons after 160ms (also catches post-keyboard viewport settle on phones)
  waveTimer = window.setTimeout(() => {
    waveTimer = 0;
    const nextBox = getViewportBox();
    createBurst(nextBox.width * 0.18, nextBox.height * 0.56, 24, -Math.PI * 0.48, -Math.PI * 0.15, 7, 13.5);
    createBurst(nextBox.width * 0.82, nextBox.height * 0.56, 24, -Math.PI * 0.85, -Math.PI * 0.52, 7, 13.5);
  }, 160);

  let lastTime = performance.now();

  const tick = (now) => {
    const dt = Math.min(Math.max((now - lastTime) / 16.6667, 0.25), 2.5);
    lastTime = now;

    const currentBox = syncCanvasSize(canvas, ctx);
    ctx.clearRect(0, 0, currentBox.width, currentBox.height);

    const drag = Math.pow(0.962, dt);
    let aliveCount = 0;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      aliveCount += 1;

      p.vx *= drag;
      p.vy = p.vy * drag + 0.24 * dt;
      p.wobble += p.wobbleSpeed * dt;
      p.x += p.vx * dt + Math.sin(p.wobble) * 0.65 * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;
      p.tilt += p.tiltSpeed * dt;

      const fadeStart = p.maxLife * 0.68;
      const alpha = p.life > fadeStart
        ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
        : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.scale(1, Math.max(0.22, Math.abs(Math.cos(p.tilt))));
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      }

      ctx.restore();
    }

    if (aliveCount > 0 || waveTimer !== 0) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      isVisible.value = false;
    }
  };

  rafId = window.requestAnimationFrame(tick);
};

onMounted(() => {
  // Wait one animation frame so Teleport target & modal transition settle cleanly on mobile browsers
  rafId = window.requestAnimationFrame(() => {
    startConfetti();
  });
});

onBeforeUnmount(() => {
  if (rafId) window.cancelAnimationFrame(rafId);
  if (waveTimer) window.clearTimeout(waveTimer);
  particles = [];
});
</script>

<template>
  <Teleport to="body">
    <canvas
      v-if="isVisible"
      ref="canvasEl"
      aria-hidden="true"
      style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2147483647;"
    ></canvas>
  </Teleport>
</template>
