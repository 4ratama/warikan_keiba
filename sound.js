'use strict';
/* =========================================================
   効果音(音声ファイルは使わず、その場で合成する)
   ========================================================= */
const SFX = (() => {
  let ac = null, out = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('keibaMute') === '1'; } catch { /* 保存できない環境 */ }

  function unlock() { // 最初のタップで音を出せるようにする
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ac) {
      ac = new AC();
      out = ac.createDynamicsCompressor(); out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
  }
  document.addEventListener('pointerdown', unlock, true);

  const ready = () => ac && !muted && ac.state === 'running' && !(typeof R !== 'undefined' && R?.silent);
  function env(node, at, dur, vol) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    node.connect(g); g.connect(out);
  }
  function tone(freq, dur, { type = 'square', vol = 0.12, delay = 0, to } = {}) {
    if (!ready()) return;
    const at = ac.currentTime + delay, o = ac.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    env(o, at, dur, vol); o.start(at); o.stop(at + dur + 0.05);
  }
  function noise(dur, { freq = 1000, to, vol = 0.2, delay = 0, type = 'lowpass' } = {}) {
    if (!ready()) return;
    const at = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur);
    s.connect(f); env(f, at, dur, vol); s.start(at); s.stop(at + dur + 0.05);
  }
  const chord = (notes, step, dur, opt = {}) => notes.forEach((n, i) => tone(n, dur, { ...opt, delay: (opt.delay || 0) + i * step }));

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem('keibaMute', muted ? '1' : '0'); } catch { /* 保存できない環境 */ } return muted; },
    hoof() { [0, 0.07, 0.15].forEach((d, i) => noise(0.06, { freq: 320 + i * 60, vol: 0.22, delay: d })); },
    beep(go) { tone(go ? 1320 : 660, go ? 0.5 : 0.18, { vol: 0.16 }); },
    whoosh(tier) {
      noise(0.45, { freq: 300, to: 5000, vol: 0.18, type: 'bandpass' });
      const n = { blue: [440, 554], red: [523, 659, 784], gold: [659, 831, 988, 1319], rainbow: [523, 659, 784, 1047, 1319, 1568, 2093] }[tier] || [392, 523];
      chord(n, 0.07, 0.22, { delay: 0.12, vol: 0.1 });
    },
    boom() { noise(0.7, { freq: 900, to: 60, vol: 0.6 }); tone(120, 0.6, { type: 'sine', vol: 0.5, to: 35 }); },
    heart() { tone(70, 0.14, { type: 'sine', vol: 0.6, to: 45 }); tone(60, 0.16, { type: 'sine', vol: 0.5, to: 40, delay: 0.2 }); },
    press() { tone(200, 0.25, { vol: 0.2, to: 1600 }); noise(0.2, { freq: 3000, vol: 0.2 }); },
    miss() { tone(300, 0.5, { type: 'sawtooth', vol: 0.1, to: 80 }); },
    shatter() { for (let i = 0; i < 8; i++) noise(0.12, { freq: 3000 + Math.random() * 4000, vol: 0.25, delay: i * 0.025, type: 'highpass' }); },
    herd() { for (let i = 0; i < 26; i++) noise(0.08, { freq: 180 + Math.random() * 220, vol: 0.3, delay: i * 0.08 }); },
    fanfare() {
      chord([523, 523, 523, 659, 784], 0.13, 0.16, { type: 'sawtooth', vol: 0.1 });
      [523, 659, 784, 1047].forEach(n => tone(n, 0.8, { type: 'sawtooth', vol: 0.07, delay: 0.7 }));
    },
  };
})();
