// 학생 화면
const app = $('#app');
let code = (new URLSearchParams(location.search).get('c') || '').replace(/\D/g, '').slice(0, 6);
let peer, conn, lastPong = 0, retryT, timeT, tries = 0, color = 0, view = null, key = '';
const send = m => { if (!conn?.open) return false; conn.send(m); return true; };
const show = (html, cls = '') => { app.className = cls; app.innerHTML = html; };
const ID = (() => {
  let i = sessionStorage.getItem('monster.id');
  if (!i) { i = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('monster.id', i); }
  return i;
})();

/* ---------- 접속 ---------- */
function connect() {
  clearTimeout(retryT); try { peer?.destroy(); } catch { } conn = null;
  const p = peer = new Peer();
  const again = () => { if (p !== peer) return; peer = null; try { p.destroy(); } catch { } conn = null; tries++; offline(); retryT = setTimeout(connect, 2500); };
  const giveUp = setTimeout(again, 12000);
  p.on('open', () => {
    const c = p.connect(PEER_PREFIX + code, { serialization: 'json', reliable: true });
    c.on('open', () => {
      clearTimeout(giveUp); if (p !== peer) return;
      conn = c; tries = 0; lastPong = Date.now(); document.body.classList.remove('off'); c.send({ t: 'hello', id: ID });
    });
    c.on('data', m => { if (p === peer) { lastPong = Date.now(); onMsg(m); } });
    c.on('close', () => { clearTimeout(giveUp); again(); });
  });
  p.on('error', e => { if (conn?.open && e.type === 'network') return; clearTimeout(giveUp); again(); });
}
setInterval(() => { if (!conn?.open) return; send({ t: 'ping' }); if (Date.now() - lastPong > 12000) connect(); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && peer && code.length === 6) conn?.open ? send({ t: 'ping' }) : connect(); });
function offline() {
  if (view) return document.body.classList.add('off'); // 놀이 중에는 화면을 그대로 두고 알려만 줘요
  show(`<div class="mid"><h1>방을 찾고 있어요</h1><p>${tries > 1 ? '선생님 화면이 열려 있는지, 방 번호가 맞는지 확인해 주세요.' : '잠깐만 기다려 주세요.'}</p>${tries > 1 ? '<button class="btn">방 번호 다시 쓰기</button>' : ''}</div>`);
  const b = $('.btn'); if (b) b.onclick = () => { const p = peer; peer = null; clearTimeout(retryT); p?.destroy(); askCode(); };
}
function askCode() {
  show('<form class="mid"><img class="boss" src="img/smug.webp" alt="" width="640" height="640"><h1 class="logo">한글 파괴 몬스터</h1><label for="c">큰 화면에 있는 방 번호를 써요</label><input id="c" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn" disabled>들어가기</button></form>');
  const i = $('#c'); i.oninput = () => { i.value = i.value.replace(/\D/g, ''); $('.btn').disabled = i.value.length !== 6; };
  $('form').onsubmit = e => { e.preventDefault(); if (i.value.length !== 6) return; code = i.value; history.replaceState(null, '', '?c=' + code); tries = 0; offline(); connect(); };
}
function onMsg(m) {
  if (m.t === 'full') { const p = peer; peer = null; conn = null; p?.destroy(); show('<div class="mid"><h1>자리가 꽉 찼어요</h1><p>이 방에는 40명까지 들어올 수 있어요.</p></div>'); }
  else if (m.t === 'me') { color = m.color; document.body.style.setProperty('--me', PENCILS[color]); }
  else if (m.t === 'view') draw(m.view);
}

/* ---------- 화면 ---------- */
function draw(v) {
  timer(v);
  const k = JSON.stringify([v.v, v.n, v.id, v.msg, v.s, v.kind, v.win, v.ch]);
  if (k === key) return; // 다시 연결됐을 때 풀던 문제가 처음으로 돌아가지 않게
  key = k; view = v; scrollTo(0, 0);
  if (v.v === 'wait') rest(v.msg, v.msg === '곧 시작해요' ? `내 연필은 ${PENCIL_NAMES[color]}색이에요` : '');
  else if (v.v === 'done') v.kind === 'ask' ? done(v.s) : rest('골랐어요', '큰 화면을 봐요');
  else if (v.v === 'q') question(v);
  else if (v.v === 'pick') pick(v);
  else if (v.v === 'judge') judge(v);
  else if (v.v === 'tap') tapping(v);
  else if (v.v === 'end') v.ch ? gift(v.ch) : rest(v.win ? '물리쳤어요!' : '몬스터가 버텼어요', v.win ? '참 잘했어요' : '다음에는 꼭 잡아요');
}
function timer(v) {
  clearInterval(timeT); const b = document.body; b.classList.toggle('timed', !!v.ms); if (!v.ms) return;
  const end = Date.now() + v.ms, all = v.ms, f = () => b.style.setProperty('--k', Math.max(0, (end - Date.now()) / all));
  f(); timeT = setInterval(f, 250);
}
const rest = (a, b = '') => { timer({}); show(`<div class="mid">${pencil(color, 'mine')}<h1>${esc(a)}</h1>${b ? `<p>${esc(b)}</p>` : ''}</div>`); };
const done = s => { timer({}); show(`<div class="mid">${pencil(color, s ? 'mine up' : 'mine')}<h1>${s === 1 ? '맞았어요! 공격 준비 끝' : s ? '고쳤어요! 공격 준비 끝' : '다음 말에서 또 도전해요'}</h1><p>${s ? '선생님이 누르면 내 연필이 날아가요' : '바른 말은 큰 화면에서 같이 봐요'}</p></div>`); };
const note = t => { const n = $('#note'); n.textContent = t; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); };

/* ---------- 문제 ---------- */
function question(v) {
  const q = byId(v.id); if (!q) return rest('화면을 새로 고쳐 주세요', '새 문제가 들어왔어요');
  const L = +q.id[0], ws = words(q.s, q.w);
  let miss = 0;                                        // 한 번 틀리면 힌트, 두 번 틀리면 이번 공격은 쉬어요
  let spot = ws.map((w, i) => i).filter(i => ws[i].hit); // 지금 고치는 어절
  const live = () => view === v;                       // 시간이 끝나 화면이 바뀌었으면 아무것도 안 해요
  // 둘 중에 고르는 1~2학년은 한 번 틀리면 답이 보이니까 다시 쏘는 힘을 조금 더 줄여요
  const fin = s => { if (!live()) return; if (!send({ t: 'ans', n: v.n, s })) { key = ''; return; } key = ''; done(s); };
  const right = () => setTimeout(() => fin(!miss ? 1 : L === 1 ? .4 : .6), 450);
  const wrong = () => { miss++; if (miss >= 2) setTimeout(() => fin(0), 600); else note(q.hint); };
  const sentence = () => ws.map((w, i) => `<span class="w${spot.includes(i) ? ' hit' : ''}">${esc(w.t)}</span>`).join(' ');

  function choose() {
    show(`<p class="ask">바른 말을 골라요</p><p class="sent">${sentence()}</p><p id="note" role="status"></p><div class="opts">${shuffle([q.r, ...q.o]).map(o => `<button class="opt">${esc(o)}</button>`).join('')}</div>`, 'q');
    if (miss) note(q.hint);
    const all = $$('.opt'), stop = () => all.forEach(x => x.disabled = true);
    all.forEach(b => b.onclick = () => {
      if (b.textContent === q.r) { stop(); b.classList.add('ok'); right(); }
      else { b.disabled = true; b.classList.add('no'); if (miss) stop(); wrong(); }
    });
  }
  function write(alt) { // alt: 다른 곳을 고쳐도 맞는 경우 [고칠 말, [정답들]]
    show(`<p class="ask">표시한 곳을 바르게 고쳐 써요</p><p class="sent">${sentence()}</p><form class="write"><input id="t" aria-label="바르게 고친 말" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40"><button class="btn">고치기</button></form><p id="note" role="status"></p>`, 'q');
    if (miss) note(q.hint);
    const t = $('#t'), btn = $('.btn'); t.focus();
    $('form').onsubmit = e => {
      e.preventDefault(); if (!t.value.trim() || btn.disabled) return;
      const ok = rightAnswer(q, t.value, alt);
      t.classList.toggle('ok', ok); t.classList.toggle('no', !ok);
      if (ok || miss) t.disabled = btn.disabled = true;
      if (ok) right(); else { wrong(); if (!t.disabled) t.select(); }
    };
    t.oninput = () => t.classList.remove('no');
  }
  const fix = alt => live() && (L === 2 ? choose() : write(alt));

  if (L === 1) return choose();
  show(`<p class="ask">이상한 곳을 눌러요</p><p class="sent pick">${ws.map((w, i) => `<button class="w" data-i="${i}">${esc(w.t)}</button>`).join('')}</p><p id="note" role="status"></p>`, 'q');
  const bs = $$('.sent button');
  bs.forEach((b, i) => b.onclick = () => {
    const alt = q.alt?.find(([w]) => ws[i].t.includes(w));
    if (ws[i].hit || alt) {
      bs.forEach(x => x.disabled = true); b.classList.add('hit');
      if (!ws[i].hit) spot = [i];
      return setTimeout(() => fix(ws[i].hit ? null : alt), 300);
    }
    b.disabled = true; b.classList.add('no');
    if (!miss) { miss = 1; note(q.hint); } // 곳을 못 찾아도 고칠 기회는 남아요
    else { bs.forEach((x, j) => { x.disabled = true; if (ws[j].hit) x.classList.add('hit'); }); note('표시된 곳이 이상해요'); setTimeout(() => fix(), 1000); }
  });
}

/* ---------- 필살기 ---------- */
function pick(v) {
  show(`<p class="ask">${v.full ? '어떻게 망가뜨릴까요?' : '선생님에게 쏠 틀린 말을 골라요'}</p>${v.full ? `<p class="sent small">${esc(v.full)}</p>` : ''}<div class="opts long">${v.cands.map(c => `<button class="opt">${esc(c.s)}</button>`).join('')}</div>`, 'q');
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'pick', n: v.n, i })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}
function judge(v) {
  show(`<p class="ask">선생님이 맞게 고쳤나요?</p><p class="sent">${esc(v.full)}</p>${v.also.length ? `<p>'${v.also.map(esc).join("', '")}'도 맞아요</p>` : ''}<div class="opts"><button class="opt">맞게 고쳤어요</button><button class="opt">못 고쳤어요</button></div>`, 'q');
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'judge', n: v.n, ok: i === 0 })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}

/* ---------- 뿅망치: 마구 누르기 ---------- */
let tapN = 0, tapC = 0, tapT;
function tapping(v) {
  if (tapN !== v.n) { tapN = v.n; tapC = 0; }
  show('<button class="smash" id="tap"><img src="img/hammer.webp" alt=""><b>마구 눌러요!</b><i aria-hidden="true"></i></button>', 'tapping');
  const b = $('#tap'), i = $('i', b), up = () => { b.style.setProperty('--s', Math.min(1.5, .7 + tapC * .02)); i.textContent = tapC || ''; };
  const hit = () => { if (view !== v) return; tapC++; up(); b.classList.toggle('a'); b.classList.toggle('b', !b.classList.contains('a')); navigator.vibrate?.(12); };
  b.onpointerdown = e => { e.preventDefault(); hit(); }; // 여러 손가락으로 눌러도 다 세요
  b.onkeydown = e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hit(); } };
  up(); clearInterval(tapT); let sent = 0;
  tapT = setInterval(() => { if (view !== v) return clearInterval(tapT); if (tapC !== sent && send({ t: 'tap', n: v.n, c: tapC })) sent = tapC; }, 150);
}
const gift = ch => { timer({}); show(`<div class="mid"><p>내가 떼어 낸 글자</p><div class="gift" aria-hidden="true">${esc(ch)}</div><h1>물리쳤어요!</h1><p>참 잘했어요</p></div>`); };

addEventListener('pagehide', () => peer?.destroy());
addEventListener('pageshow', e => { if (e.persisted && code.length === 6) connect(); });
keepAwake(); if (code.length === 6) { offline(); connect(); } else askCode();
