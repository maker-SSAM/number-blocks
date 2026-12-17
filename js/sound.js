/* 수모형 — 짧은 효과음(소리 파일 없이 브라우저에서 만든다) */
(function () {
  'use strict';
  const NB = (window.NB = window.NB || {});
  let ctx = null;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, t0, dur, type, vol, freqEnd) {
    const c = ac();
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    const t = c.currentTime + t0;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  const S = { on: true };
  S.play = function (kind) {
    if (!S.on || !kind) return;
    switch (kind) {
      case 'put': tone(660, 0, 0.09, 'triangle', 0.09); break;
      case 'move': tone(440, 0, 0.16, 'sine', 0.08, 700); break;
      case 'group': [523, 659, 784].forEach((f, i) => tone(f, i * 0.08, 0.16, 'triangle', 0.09)); break;
      case 'ungroup': [1047, 932, 831, 740, 659].forEach((f, i) => tone(f, i * 0.045, 0.09, 'triangle', 0.06)); break;
      case 'deal': for (let i = 0; i < 4; i++) tone(620 + i * 50, i * 0.07, 0.06, 'triangle', 0.06); break;
      case 'good': tone(784, 0, 0.2, 'sine', 0.11); tone(1047, 0.15, 0.35, 'sine', 0.11); break;
      case 'hint': tone(392, 0, 0.18, 'sine', 0.07, 330); break;
      case 'remove': tone(420, 0, 0.12, 'sine', 0.06, 260); break;
    }
  };
  S.unlock = function () { if (S.on) ac(); };
  NB.Sound = S;
})();
