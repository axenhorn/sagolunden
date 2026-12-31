// Soft synthesized fairy sounds via Web Audio — no audio files.
// Pentatonic plings that rise with each cascade step.

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, gainPeak: number, type: OscillatorType = "sine") {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ac.currentTime + start;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// C major pentatonic ladder
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];

export const sfx = {
  select() {
    tone(880, 0, 0.12, 0.05);
  },
  swap() {
    tone(659.25, 0, 0.1, 0.04);
    tone(783.99, 0.05, 0.12, 0.04);
  },
  invalid() {
    tone(220, 0, 0.16, 0.05, "triangle");
    tone(196, 0.08, 0.18, 0.04, "triangle");
  },
  /** cascadeStep 1-based; bigger matches ring more notes */
  match(cascadeStep: number, size: number) {
    const base = Math.min(cascadeStep - 1, 5);
    const notes = Math.min(2 + Math.floor(size / 3), 5);
    for (let i = 0; i < notes; i++) {
      const freq = SCALE[Math.min(base + i, SCALE.length - 1)] ?? 880;
      tone(freq, i * 0.045, 0.42, 0.09);
      tone(freq * 2, i * 0.045, 0.2, 0.02);
    }
  },
  specialBorn() {
    [1046.5, 1318.51, 1567.98].forEach((f, i) => tone(f, i * 0.07, 0.5, 0.08));
  },
  blast() {
    tone(392, 0, 0.35, 0.1, "triangle");
    tone(587.33, 0.03, 0.4, 0.08);
    tone(880, 0.08, 0.45, 0.07);
    tone(1174.66, 0.14, 0.5, 0.05);
  },
  rainbow() {
    SCALE.forEach((f, i) => tone(f, i * 0.05, 0.6, 0.06));
  },
  thorn() {
    tone(329.63, 0, 0.2, 0.06, "triangle");
    tone(493.88, 0.06, 0.3, 0.05);
  },
  frost() {
    tone(1567.98, 0, 0.25, 0.05);
    tone(2093, 0.05, 0.3, 0.035);
  },
  key() {
    [783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => tone(f, i * 0.09, 0.55, 0.08));
  },
  shuffle() {
    [659.25, 587.33, 783.99, 880].forEach((f, i) => tone(f, i * 0.08, 0.3, 0.05));
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((f, i) =>
      tone(f, i * 0.13, 0.7, 0.09),
    );
  },
  lose() {
    [587.33, 523.25, 440, 392].forEach((f, i) => tone(f, i * 0.18, 0.55, 0.06, "triangle"));
  },
  /** One soft pentatonic tone per bonus move ticked down, rising each
   *  time but capped, so a long countdown never turns squeaky. */
  bonusTick(index: number) {
    const step = Math.min(index, 5);
    const freq = SCALE[2 + step] ?? 880;
    tone(freq, 0, 0.45, 0.06);
    tone(freq * 2, 0.02, 0.22, 0.015);
  },
  star(index: number) {
    tone(SCALE[4 + index] ?? 1046.5, 0, 0.6, 0.1);
    tone((SCALE[4 + index] ?? 1046.5) * 2, 0.02, 0.35, 0.03);
  },
  buy() {
    [880, 1174.66, 1567.98].forEach((f, i) => tone(f, i * 0.08, 0.5, 0.07));
  },
  gift() {
    [659.25, 880, 1046.5].forEach((f, i) => tone(f, i * 0.1, 0.55, 0.08));
  },
};

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // haptics are a bonus, never a requirement
  }
}
