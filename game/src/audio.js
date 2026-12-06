// WebAudio synth: engine hum tied to thrust, laser zaps, scan pings, warp
// sweep and a slow ambient pad. No audio files, everything generated.

let ctx = null, master = null, engineOsc = null, engineGain = null, padNodes = [];

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 42;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 220;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt).connect(engineGain).connect(master);
    engineOsc.start();
    // Ambient pad: two detuned triangles through a slow filter LFO.
    const padGain = ctx.createGain(); padGain.gain.value = 0.045;
    const padFilt = ctx.createBiquadFilter(); padFilt.type = 'lowpass'; padFilt.frequency.value = 640;
    padFilt.connect(padGain).connect(master);
    for (const f of [110, 164.8, 220.5]) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      o.connect(padFilt); o.start(); padNodes.push(o);
    }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(padFilt.frequency); lfo.start();
  } catch { ctx = null; }
}

export function setEngine(level, boost) {
  if (!ctx || !engineGain) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(Math.min(0.16, level * 0.13), t, 0.12);
  engineOsc.frequency.setTargetAtTime(42 + level * 46 + (boost ? 38 : 0), t, 0.15);
}

function tone(freqA, freqB, dur, type = 'sine', vol = 0.2) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freqA, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  laser() { tone(1420, 240, 0.16, 'square', 0.07); },
  enemyLaser() { tone(720, 180, 0.2, 'sawtooth', 0.05); },
  hit() { tone(180, 60, 0.22, 'sawtooth', 0.16); },
  boom() { tone(120, 28, 0.7, 'sawtooth', 0.3); tone(64, 24, 0.9, 'triangle', 0.3); },
  scan() { tone(880, 1320, 0.35, 'sine', 0.14); setTimeout(() => tone(1320, 1760, 0.3, 'sine', 0.1), 140); },
  pickup() { tone(660, 990, 0.14, 'triangle', 0.16); },
  coin() { tone(1180, 1560, 0.12, 'triangle', 0.14); },
  dock() { tone(392, 392, 0.18, 'sine', 0.16); setTimeout(() => tone(523, 523, 0.22, 'sine', 0.16), 160); },
  warp() { tone(90, 1400, 1.5, 'sawtooth', 0.12); tone(60, 900, 1.5, 'triangle', 0.16); },
  mission() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.3, 'triangle', 0.16), i * 130)); },
  alarm() { tone(980, 980, 0.14, 'square', 0.08); setTimeout(() => tone(980, 980, 0.14, 'square', 0.08), 200); },
};
