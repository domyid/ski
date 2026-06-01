// ============================================================
//  effects.js — Confetti & suara ceria (tanpa file eksternal)
// ============================================================

const canvas = document.getElementById('confettiCanvas');
const ctx = canvas.getContext('2d');
let pieces = [];
let rafId = null;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const COLORS = ['#ffd1e8', '#a0e7e5', '#ffaebc', '#b4f8c8', '#fbe7c6', '#c3b1e1', '#ffd6a5'];

function spawn(count, emojis) {
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.3,
      r: 6 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      emoji: emojis && Math.random() > 0.5 ? emojis[Math.floor(Math.random() * emojis.length)] : null,
      vx: -2 + Math.random() * 4,
      vy: 2 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vr: -0.2 + Math.random() * 0.4,
      life: 1,
    });
  }
}

function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  pieces.forEach((p) => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.08;
    p.rot += p.vr;
    p.life -= 0.006;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(p.life, 0);
    if (p.emoji) {
      ctx.font = `${p.r * 2.4}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText(p.emoji, 0, 0);
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
    }
    ctx.restore();
  });

  pieces = pieces.filter((p) => p.life > 0 && p.y < canvas.height + 40);

  if (pieces.length > 0) {
    rafId = requestAnimationFrame(loop);
  } else {
    cancelAnimationFrame(rafId);
    rafId = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/** Tembakkan confetti. */
export function celebrate(big = false, emojis = null) {
  spawn(big ? 160 : 26, emojis);
  if (!rafId) loop();
}

// ---------- SUARA (Web Audio API) ----------
let audioCtx = null;
function ac() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  return audioCtx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.15) {
  const a = ac();
  if (!a) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(g);
  g.connect(a.destination);
  const t = a.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.start(t);
  osc.stop(t + dur);
}

/** Nada gembira saat jawaban benar. */
export function playCorrect() {
  tone(523.25, 0, 0.16, 'triangle');   // C5
  tone(659.25, 0.08, 0.16, 'triangle'); // E5
  tone(783.99, 0.16, 0.24, 'triangle'); // G5
}

/** Nada lembut saat jawaban kurang tepat (tidak menakutkan). */
export function playWrong() {
  tone(330, 0, 0.18, 'sine', 0.12);
  tone(247, 0.12, 0.26, 'sine', 0.12);
}

/** Fanfare di akhir ujian. */
export function playFinish() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.16));
}
