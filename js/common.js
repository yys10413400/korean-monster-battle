// 선생님 화면과 학생 화면이 함께 쓰는 것들
const PEER_PREFIX = 'hangeul-monster-';
const PENCILS = ['#E23B2E', '#2E7DD7', '#F2A900', '#2C9C69', '#8A55C7', '#F0719B', '#1FA3B5', '#A8663A'];
const PENCIL_NAMES = ['빨간', '파란', '노란', '초록', '보라', '분홍', '청록', '갈'];
const LEVELS = { 1: { grade: '1~2학년', how: '둘 중에 고르기', sec: 30 }, 2: { grade: '3~4학년', how: '틀린 곳 찾고 고르기', sec: 25 }, 3: { grade: '5~6학년', how: '틀린 곳 찾고 직접 쓰기', sec: 30 } };

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const ALL = Object.values(BANK).flat();
const byId = id => ALL.find(q => q.id === id);

// 문장을 어절로 나누고, 주어진 말과 겹치는 어절에 표시해요
function words(s, parts = []) {
  const spans = parts.map(w => [s.indexOf(w), s.indexOf(w) + w.length]).filter(([a]) => a >= 0);
  return [...s.matchAll(/\S+/g)].map(m => ({ t: m[0], a: m.index, b: m.index + m[0].length, hit: spans.some(([a, b]) => m.index < b && m.index + m[0].length > a) }));
}
// 직접 쓴 답이 맞는지 봐요. 고칠 말만 써도, 옆말까지 이어 써도, 문장을 다 써도 맞아요
const norm = s => String(s).normalize('NFC').trim().replace(/[.!?,~]+$/, '').replace(/\s+/g, ' ').trim();
const flat = s => norm(s).replace(/[\s,.]/g, '');
function rightAnswer(q, text, alt) { // alt: 다른 곳을 고쳐도 맞는 경우 [고칠 말, [정답들]]
  const same = q.strict && !alt ? norm : flat, t = same(text), w = alt ? alt[0] : q.w[0]; // 띄어쓰기 문제만 띄어쓰기까지 봐요
  return (alt ? alt[1] : q.a).some(x => t.includes(same(x)) && same(q.s.replace(w, x)).includes(t) || t === same(x));
}
// 두 문장에서 서로 다른 어절만 찾아요 (고친 문장에서 바뀐 곳에 색을 칠할 때)
function changed(full, from) {
  const A = full.split(' '), B = from.split(' ');
  let i = 0, j = 0;
  while (i < A.length && i < B.length && A[i] === B[i]) i++;
  while (j < A.length - i && j < B.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
  return A.map((t, k) => ({ t, hit: k >= i && k < A.length - j && !B.includes(t) }));
}
const pencilSVG = (c, cls = '') => `<svg class="pencil ${cls}" viewBox="0 0 24 120" aria-hidden="true"><path d="M12 0 22 26H2Z" fill="#F6DDB8"/><path d="M12 0l4 10.5H8Z" fill="${c}"/><path d="M2 26h20v74H2Z" fill="${c}"/><path d="M9 26h6v74H9Z" fill="#fff" opacity=".28"/><path d="M2 100h20v7H2Z" fill="#C9D1D6"/><path d="M2 107h20v6a7 7 0 0 1-7 7H9a7 7 0 0 1-7-7Z" fill="#F39DB0"/></svg>`;

async function keepAwake() {
  const on = async () => { try { if (document.visibilityState === 'visible') await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', on); on();
}
