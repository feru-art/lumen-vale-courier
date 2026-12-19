// audio-engine.js — engine hum, stall horn and mission chimes from WebAudio
// oscillators only. Nothing loads, nothing downloads; sound starts on the
// pilot's first click or key, as browsers require.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = ctx.currentTime + when;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock: ensure,
    setEngine(throttle, speed) {
      if (!ctx) return;
      engine.frequency.value = 52 + throttle * 88 + speed * 0.22;
      engineGain.gain.value = muted ? 0 : 0.028 + throttle * 0.05;
    },
    stallHorn() { tone(880, 0.16, 'square', 0.05); },
    chime() { tone(784, 0.22); tone(1175, 0.34, 'sine', 0.12, 0.13); },
    thud() { tone(72, 0.4, 'triangle', 0.22); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
  };
}
