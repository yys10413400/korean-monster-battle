// 학생 화면
const app = $('#app');
let code = (new URLSearchParams(location.search).get('c') || '').replace(/\D/g, '').slice(0, 6);
let conn, lastPong = 0, retryT, timeT, tries = 0, why = '', color = 0, view = null, key = '';
const send = m => { if (!conn?.open) return false; conn.send(m); return true; };
const show = (html, cls = '') => { app.className = cls; app.innerHTML = html; };
const ID = (() => {
  let i = sessionStorage.getItem('monster.id');
  if (!i) { i = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('monster.id', i); }
  return i;
})();

// 태블릿에서는 글자와 단추를 화면에 맞춰 키워요. 글자판이 올라와 높이만 줄었을 때는 그대로 둬요
let fw = 0, fh = 0;
function fitScreen() {
  const w = innerWidth, h = innerHeight; if (w === fw && h <= fh) return; fw = w; fh = h;
  const px = Math.min(w, h) < 560 ? 16 : w > h ? Math.min(w * .022, h * .037) : Math.min(w * .033, h * .026);
  document.documentElement.style.fontSize = Math.max(1, Math.min(2.8, px / 16)) * 100 + '%';
}
addEventListener('resize', fitScreen); fitScreen();

/* ---------- 접속 ---------- */
// 먼저 Firebase를 거쳐 들어가 보고, 안 되면 기기끼리 바로 이어 봐요
let link = null, direct1st = false; // direct1st: 저장소 길로는 들어갔는데 선생님이 대답이 없어서, 이번에는 바로 이어 봐요
function leave() { const l = link; link = null; conn = null; clearTimeout(retryT); l?.stop.forEach(f => { try { f(); } catch { } }); }
function connect() {
  leave(); const L = link = { stop: [] }, live = () => link === L;
  const again = w => { if (!live()) return; leave(); why = w || ''; tries++; offline(); retryT = setTimeout(connect, 2500); };
  const use = c => {
    if (!live()) return c.close();
    conn = c; tries = 0; why = ''; lastPong = Date.now(); document.body.classList.remove('off');
    let heard = false; c.on('data', m => { if (live()) { heard = true; lastPong = Date.now(); onMsg(m); } });
    if (c.relay) { const w = setTimeout(() => { if (live() && !heard) { direct1st = true; connect(); } }, 7000); L.stop.push(() => clearTimeout(w)); }
    c.on('close', () => again()); c.start?.(); c.send({ t: 'hello', id: ID });
  };
  if (direct1st) { direct1st = false; return direct(L, live, again, use); }
  let late = false; const t = setTimeout(() => { late = true; direct(L, live, again, use); }, 9000);
  L.stop.push(() => clearTimeout(t));
  Relay.join(code).then(c => { clearTimeout(t); if (late || !live()) return c.close(); L.stop.push(() => c.close()); use(c); },
    () => { clearTimeout(t); if (!late && live()) direct(L, live, again, use); });
}
function direct(L, live, again, use) {
  const p = new Peer(NET); let met = false, bad = '';
  const giveUp = setTimeout(() => again(met ? 'blocked' : 'net'), 12000);
  L.stop.push(() => { clearTimeout(giveUp); p.destroy(); });
  p.on('open', () => {
    if (met || !live()) return; met = true;
    const c = p.connect(PEER_PREFIX + code, { serialization: 'json', reliable: true });
    c.on('open', () => { clearTimeout(giveUp); use(c); });
    c.on('error', () => { if (!conn) bad = 'blocked'; });
    c.on('close', () => again(bad));
  });
  p.on('error', e => { if (conn?.open && e.type === 'network') return; again({ 'peer-unavailable': 'room', webrtc: 'blocked' }[e.type] || bad || 'net'); });
}
setInterval(() => { if (!conn?.open) return; send({ t: 'ping' }); if (Date.now() - lastPong > 12000) connect(); }, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && link && code.length === 6) conn?.open ? send({ t: 'ping' }) : connect(); });
const WHY = { // 왜 못 들어가는지. 계속 다시 해 보면서 보여 줘요
  room: ['이 번호의 방이 없어요', '큰 화면에 지금 나온 방 번호와 같은지 봐요.'],
  blocked: ['방은 찾았는데 길이 막혔어요', '이 와이파이가 기기끼리 연결하는 것을 막고 있어요. 선생님께 알려 주세요.'],
  net: ['인터넷에 연결이 안 돼요', '와이파이가 켜져 있는지 봐요.'],
};
function offline() {
  if (view) return document.body.classList.add('off'); // 놀이 중에는 화면을 그대로 두고 알려만 줘요
  const [a, b2] = tries && WHY[why] || ['방을 찾고 있어요', '잠깐만 기다려 주세요.'];
  show(`<div class="mid"><h1>${a}</h1><p>${b2}</p>${tries ? `<p>지금 찾는 방 번호 <b class="num">${code}</b></p>` : ''}${tries ? '<button class="btn">방 번호 다시 쓰기</button>' : ''}</div>`);
  const b = $('.btn'); if (b) b.onclick = () => { leave(); askCode(); };
}
function askCode() {
  show('<form class="mid"><h1 class="logo">한글 파괴 몬스터</h1><label for="c">큰 화면에 있는 방 번호를 써요</label><input id="c" inputmode="numeric" maxlength="6" autocomplete="off"><button class="btn" disabled>들어가기</button></form><div class="cup" aria-hidden="true">' + PENCILS.map((_, i) => pencil(i)).join('') + '</div>', 'door');
  const i = $('#c'); i.oninput = () => { i.value = i.value.replace(/\D/g, ''); $('.btn').disabled = i.value.length !== 6; };
  $('form').onsubmit = e => { e.preventDefault(); if (i.value.length !== 6) return; code = i.value; history.replaceState(null, '', '?c=' + code); tries = 0; offline(); connect(); };
}
function onMsg(m) {
  if (m.t === 'full') { leave(); show('<div class="mid"><h1>자리가 꽉 찼어요</h1><p>이 방에는 40명까지 들어올 수 있어요.</p></div>'); }
  else if (m.t === 'me') { color = PENCILS[m.color] ? +m.color : 0; document.body.dataset.c = color; document.body.style.setProperty('--bg', FIELDS[color]); $('meta[name=theme-color]').content = FIELDS[color]; }
  else if (m.t === 'view') draw(m.view);
}

/* ---------- 화면 ---------- */
function draw(v) {
  timer(v);
  const k = JSON.stringify([v.v, v.n, v.id, v.msg, v.s, v.kind, v.win, v.ch]);
  if (k === key) return; // 다시 연결됐을 때 풀던 문제가 처음으로 돌아가지 않게
  key = k; view = v; scrollTo(0, 0);
  const go = v.fire && armed; armed = false;
  if (go) fire(v.msg);
  else if (v.v === 'wait') rest(v.msg, v.msg === '곧 시작해요' ? `내 연필은 ${PENCIL_NAMES[color]}색이에요` : '');
  else if (v.v === 'done') v.kind === 'ask' ? done(v.s, v.n) : rest('골랐어요', '큰 화면을 봐요');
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
// 내 연필이 화면 아래에 꽂혀 있는 화면. 장전하면 올라오고, 선생님이 공격하면 위로 날아가요
const bay = (a, b, cls = '', more = '') => { timer({}); show(`<h1>${esc(a)}</h1><p id="sub">${esc(b)}</p>${more}${pencil(color, 'mine')}`, 'bay ' + cls); };
const rest = (a, b = '') => bay(a, b);
let armed = false, loadedN = 0; // armed: 맞혀서 이번 공격에 내 연필이 날아가요
const READY = ['장전 완료!', '선생님이 공격하면 날아가요'];
function done(s, n) {
  armed = !!s;
  if (!s) return bay('다음 말에서 또 도전해요', '바른 말은 큰 화면에서 같이 봐요');
  if (loadedN === n) return bay(...READY, 'loaded');
  // 답은 이미 보냈어요. 장전은 기다리는 동안 하는 손놀이라서 안 해도 공격에 들어가요
  bay(s === 1 ? '정답!' : '고쳤어요!', '연필을 위로 밀어서 장전해요', 'ready', '<button class="pull" id="pull" aria-label="연필 장전하기"><svg viewBox="0 0 40 60" aria-hidden="true"><path d="M5 26 20 9l15 17M5 50l15-17 15 17"/></svg></button>');
  const b = $('#pull'), p = $('.mine'); let y0 = null, d = 0;
  const move = v => { d = v; p.style.setProperty('--d', d + 'px'); };
  const lock = () => {
    if (!b.isConnected) return; loadedN = n; b.remove(); p.style.removeProperty('--d');
    app.className = 'bay loaded'; $('h1', app).textContent = READY[0]; $('#sub').textContent = READY[1]; navigator.vibrate?.([20, 40, 60]);
  };
  b.onpointerdown = e => { y0 = e.clientY; b.setPointerCapture(e.pointerId); app.classList.add('drag'); };
  b.onpointermove = e => { if (y0 !== null) move(Math.max(-innerHeight * .34, Math.min(20, e.clientY - y0))); };
  b.onpointerup = b.onpointercancel = () => { if (y0 === null) return; y0 = null; app.classList.remove('drag'); d < -60 ? lock() : move(0); };
  b.onclick = e => { if (!e.detail) lock(); }; // 키보드나 화면 읽기 기능으로 누를 때
}
const fire = t => { bay('발사!', t, 'loaded'); void app.offsetWidth; app.classList.add('fire'); navigator.vibrate?.(80); };
const note = t => { const n = $('#note'); n.textContent = t; n.classList.remove('pop', 'tip'); void n.offsetWidth; n.classList.add('pop'); };

// 짧은 문장은 아주 크게, 긴 문장도 어절이 잘리지 않게
const sizes = s => `style="--f:${s.length <= 11 ? 3.5 : s.length <= 16 ? 3 : 2.5}rem;--w:${Math.max(...s.split(' ').map(w => w.length))}"`;

// 보기는 되도록 한 줄에. 문장처럼 긴 보기는 두 줄로 써요
const opts = a => { const n = Math.max(...a.map(t => t.length)); return `<div class="opts${n > 9 ? ' long' : a.length === 2 || n <= 4 ? ' side' : ''}" style="--n:${n};--c:${a.length}">${a.map(t => `<button class="opt">${esc(t)}</button>`).join('')}</div>`; };

/* ---------- 문제 ---------- */
// 지금 할 일이 몇 번째인지. 찾기, 고치기 두 단계일 때만 보여요
const steps = n => `<ol class="steps" aria-label="할 일"><li class="${n === 1 ? 'now' : 'ok'}">찾기</li><li class="${n === 2 ? 'now' : ''}">고치기</li></ol>`;
const TIP = '<p id="note" class="tip" role="status">한 번 틀려도 다시 할 수 있어요</p>';
function question(v) {
  const q = byId(v.id); if (!q) return rest('화면을 새로 고쳐 주세요', '새 문제가 들어왔어요');
  const L = +q.id[0], ws = words(q.s, q.w);
  let miss = 0, found = false;                         // 한 번 틀리면 힌트, 두 번 틀리면 이번 공격은 쉬어요
  let spot = ws.map((w, i) => i).filter(i => ws[i].hit); // 지금 고치는 어절
  const live = () => view === v;                       // 시간이 끝나 화면이 바뀌었으면 아무것도 안 해요
  // 둘 중에 고르는 1~2학년은 한 번 틀리면 답이 보이니까 다시 쏘는 힘을 조금 더 줄여요
  const fin = s => { if (!live()) return; if (!send({ t: 'ans', n: v.n, s })) { key = ''; return; } key = ''; done(s, v.n); };
  const right = () => setTimeout(() => fin(!miss ? 1 : L === 1 ? .4 : .6), 450);
  const wrong = () => { miss++; if (miss >= 2) setTimeout(() => fin(0), 600); else note('아직 아니에요. 한 번 더!\n' + q.hint); };
  const size = sizes(q.s), sentence = () => ws.map((w, i) => `<span class="w${spot.includes(i) ? ' hit' : ''}">${esc(w.t)}</span>`).join(' ');

  function choose() {
    show(`${L === 1 ? '' : steps(2)}<p class="ask">${found ? '찾았어요! 밑줄 친 말을' : '밑줄 친 말이 틀렸어요.'} ${found ? '바르게 고친 것을' : '바른 말을'} 골라요</p><p class="sent" ${size}>${sentence()}</p>${TIP}${opts(shuffle([q.r, ...q.o]))}`, 'q fixing');
    if (miss) note(q.hint);
    const all = $$('.opt'), stop = () => all.forEach(x => x.disabled = true);
    all.forEach(b => b.onclick = () => {
      if (b.textContent === q.r) { stop(); b.classList.add('ok'); right(); }
      else { b.disabled = true; b.classList.add('no'); if (miss) stop(); wrong(); }
    });
  }
  function write(alt) { // alt: 다른 곳을 고쳐도 맞는 경우 [고칠 말, [정답들]]
    show(`${steps(2)}<p class="ask">${found ? '찾았어요! 밑줄 친 말을' : '밑줄 친 말이 틀렸어요.'} 바르게 고쳐 써요</p><p class="sent" ${size}>${sentence()}</p><form class="write"><input id="t" aria-label="바르게 고친 말" placeholder="고친 말만 써요" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40"><button class="btn">고치기</button></form><p id="note" role="status"></p>`, 'q typing');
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
  show(`${steps(1)}<p class="ask">${q.w.length > 1 ? `틀린 말이 ${q.w.length}곳 있어요. 한 곳만 찾아 눌러요` : '이 문장에 틀린 말이 하나 있어요. 찾아서 눌러요'}</p><p class="sent pick" ${size}>${ws.map((w, i) => `<button class="w" data-i="${i}">${esc(w.t)}</button>`).join('')}</p>${TIP}`, 'q');
  const bs = $$('.sent button');
  bs.forEach((b, i) => b.onclick = () => {
    const alt = q.alt?.find(([w]) => ws[i].t.includes(w));
    if (ws[i].hit || alt) {
      found = true; bs.forEach(x => x.disabled = true); b.classList.add('hit');
      if (!ws[i].hit) spot = [i];
      return setTimeout(() => fix(ws[i].hit ? null : alt), 300);
    }
    b.disabled = true; b.classList.add('no');
    if (!miss) { miss = 1; note('여기는 맞는 말이에요. 다른 곳을 눌러요\n' + q.hint); } // 곳을 못 찾아도 고칠 기회는 남아요
    else { bs.forEach((x, j) => { x.disabled = true; if (ws[j].hit) x.classList.add('hit'); }); note('틀린 말은 여기예요. 이제 고쳐 봐요'); setTimeout(() => fix(), 1500); }
  });
}

/* ---------- 필살기 ---------- */
function pick(v) {
  show(`<p class="ask">${v.full ? '이 바른 말을 어떻게 망가뜨려서 쏠까요?' : '선생님이 못 고칠 것 같은 문장을 골라요'}</p>${v.full ? `<p class="sent" ${sizes(v.full + "      ")}>${esc(v.full)}</p>` : ''}${opts(v.cands.map(c => c.s))}`, 'q');
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'pick', n: v.n, i })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}
function judge(v) {
  show(`<p class="ask">색칠한 곳이 선생님이 고친 말이에요. 맞았을까요?</p><p class="sent" ${sizes(v.s)}>${esc(v.s).replace(esc(v.w), `<mark>${esc(v.w)}</mark>`)}</p>${opts(['맞았어요', '틀렸어요'])}`, 'q');
  $$('.opt').forEach((b, i) => b.onclick = () => { if (send({ t: 'judge', n: v.n, ok: i === 0 })) { key = ''; rest('골랐어요', '큰 화면을 봐요'); } });
}

/* ---------- 뿅망치: 마구 누르기 ---------- */
let tapN = 0, tapC = 0, tapT;
function tapping(v) {
  if (tapN !== v.n) { tapN = v.n; tapC = 0; }
  show('<button class="smash" id="tap"><b>마구 눌러요!</b><img src="img/hammer.webp" alt=""><i aria-hidden="true"></i></button>', 'tapping');
  const b = $('#tap'), i = $('i', b), up = () => { b.style.setProperty('--s', Math.min(1.5, .8 + tapC * .02)); i.textContent = tapC || ''; };
  const hit = () => { if (view !== v) return; tapC++; up(); b.classList.toggle('a'); b.classList.toggle('b', !b.classList.contains('a')); navigator.vibrate?.(12); };
  b.onpointerdown = e => { e.preventDefault(); hit(); }; // 여러 손가락으로 눌러도 다 세요
  b.onkeydown = e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hit(); } };
  up(); clearInterval(tapT); let sent = 0;
  tapT = setInterval(() => { if (view !== v) return clearInterval(tapT); if (tapC !== sent && send({ t: 'tap', n: v.n, c: tapC })) sent = tapC; }, conn?.relay ? 350 : 150);
}
const gift = ch => { timer({}); show(`<div class="mid"><p>내가 떼어 낸 글자</p><div class="gift" aria-hidden="true">${esc(ch)}</div><h1>물리쳤어요!</h1><p>참 잘했어요</p></div>`); };

addEventListener('pagehide', leave);
addEventListener('pageshow', e => { if (e.persisted && code.length === 6) connect(); });
keepAwake(); if (code.length === 6) { offline(); connect(); } else askCode();
