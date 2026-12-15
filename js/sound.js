// 소리와 몬스터 목소리
const Sound = (() => {
  let ac, mute = load('monster.mute', false), voice = null;
  const pick = () => { voice = window.speechSynthesis?.getVoices().find(v => v.lang.startsWith('ko')) || null; };
  pick(); window.speechSynthesis?.addEventListener?.('voiceschanged', pick);
  const ctx = () => { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; };
  function tone(f, to, d, type = 'square', v = .12, at = 0) {
    if (mute) return;
    const a = ctx(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d);
  }
  function noise(d, v = .25) {
    if (mute) return;
    const a = ctx(), b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
    const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = v; s.buffer = b;
    s.connect(f).connect(g).connect(a.destination); s.start();
  }
  return {
    join: () => tone(520, 780, .12, 'triangle', .1),
    ready: () => tone(900, 700, .05, 'triangle', .05),
    throw: () => { for (let i = 0; i < 5; i++) tone(500 + i * 60, 1300, .16, 'sine', .05, i * .07); },
    hit: () => { noise(.4); tone(240, 50, .4, 'sawtooth', .13); },
    gulp: () => { tone(150, 320, .16, 'sine', .2); tone(320, 90, .25, 'sine', .2, .17); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .32, 'triangle', .14, i * .15)),
    flee: () => tone(700, 120, .9, 'triangle', .12),
    tick: () => tone(1100, 1000, .04, 'square', .03),
    say(text) { // 낮고 굵은 목소리. 한국어 목소리가 없는 컴퓨터에서는 입만 움직여요
      if (mute || !window.speechSynthesis) return;
      speechSynthesis.cancel(); if (!voice) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR'; u.voice = voice; u.pitch = .35; u.rate = .85; speechSynthesis.speak(u);
    },
    hush: () => window.speechSynthesis?.cancel(),
    get mute() { return mute; },
    set mute(v) { mute = v; store('monster.mute', v); if (v) window.speechSynthesis?.cancel(); },
  };
})();
