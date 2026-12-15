// 선생님 화면: 방 열기, 한 판 진행
const ROUNDS = 8;     // 한 판에 나오는 문제 수
const START = 48;     // 몬스터 몸에 처음 붙어 있는 글자 수
const HIT = 6;        // 모두 맞혔을 때 떨어지는 글자 수
const FLOOR = 10;     // 필살기 전에는 이만큼은 남아요
const SHOTS = 4;      // 필살기 횟수
const PICK_SEC = 15, FIX_SEC = 10, MAX_KIDS = 40;

const root = $('#root'), dlg = $('#dlg'), qs = new URLSearchParams(location.search);
let code = /^#\d{6}$/.test(location.hash) ? location.hash.slice(1) : String(100000 + Math.random() * 900000 | 0);
let level = load('monster.level', 2), off = load('monster.off', []), used = [];
let players = [], guests = new Set(), peer = null, netOK = false, stepNo = 0, G = null, tickT, next = null, lock = 0;
history.replaceState(null, '', location.search + '#' + code);
const on = p => p.bot || !!p.conn?.open, here = () => players.filter(on);

/* ---------- 접속 ---------- */
function openPeer() {
  const p = peer = new Peer(PEER_PREFIX + code);
  p.on('open', () => { netOK = true; netLabel(); });
  p.on('connection', guest);
  p.on('disconnected', () => {
    netOK = false; netLabel();
    setTimeout(() => { if (p === peer && !p.destroyed && p.disconnected) p.reconnect(); }, 2000);
  });
  p.on('error', e => {
    if (['peer-unavailable', 'webrtc'].includes(e.type)) return;
    netOK = false; netLabel(e.type === 'unavailable-id' ? '방을 다시 여는 중이에요. 같은 방이 다른 창에 열려 있으면 닫아 주세요.' : '');
    if (e.type === 'unavailable-id' || p.destroyed) setTimeout(() => { if (p === peer) { try { p.destroy(); } catch { } openPeer(); } }, 3000);
  });
}
function netLabel(t) { const n = $('#net'); if (n) n.textContent = t || (netOK ? '' : '인터넷에 연결하는 중이에요.'); }
function drop(c) { guests.delete(c); const p = players.find(p => p.conn === c); if (p) p.conn = null; roster(); }
function guest(c) {
  let id = null; c.seen = Date.now();
  c.on('open', () => { if (guests.size > MAX_KIDS) return c.close(); guests.add(c); });
  c.on('data', m => {
    c.seen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return c.send({ t: 'pong' });
    if (m.t === 'hello') {
      if (id || typeof m.id !== 'string' || !/^[0-9a-f]{24}$/.test(m.id)) return;
      let p = players.find(p => p.id === m.id);
      if (!p) {
        if (here().filter(x => !x.bot).length >= MAX_KIDS) return c.send({ t: 'full' });
        p = addPlayer({ id: m.id }); Sound.join();
      }
      id = m.id;
      if (p.conn && p.conn !== c) { const old = p.conn; p.conn = null; old.close(); }
      p.conn = c; guests.delete(c); c.send({ t: 'me', color: p.color }); push(p); roster();
      return;
    }
    const p = players.find(p => p.id === id);
    if (p && p.conn === c) onAnswer(p, m);
  });
  c.on('close', () => drop(c)); c.on('error', () => drop(c));
}
setInterval(() => {
  for (const c of [...guests, ...players.map(p => p.conn)]) if (c && Date.now() - c.seen > 15000) { drop(c); c.close(); }
}, 4000);
function addPlayer(p) {
  const n = PENCILS.map((_, i) => players.filter(x => x.color === i).length);
  p.color = n.indexOf(Math.min(...n)); p.ans = null; p.view = waitView(); players.push(p); return p;
}
const waitView = () => G ? (G.view ? { ...G.view } : { v: 'wait', msg: '큰 화면을 봐요' }) : { v: 'wait', msg: '곧 시작해요' };

// 학생에게 보여 줄 화면. 끊겼다 돌아와도 같은 화면이 다시 가요
function setAll(v) { if (G) G.view = v; players.forEach(p => { p.ans = null; p.view = { ...v }; push(p); }); }
function push(p) {
  const v = p.view; if (p.bot) return bot(p, v);
  if (p.conn?.open) p.conn.send({ t: 'view', view: v.end ? { ...v, ms: Math.max(1, v.end - Date.now()) } : v });
}
function onAnswer(p, m) {
  if (!G || !G.open || m.n !== stepNo || p.ans != null) return;
  if (m.t === 'ans' && G.phase === 'ask') p.ans = [0, .4, .6, 1].includes(m.s) ? m.s : 0;
  else if (m.t === 'pick' && G.phase === 'pick' && Number.isInteger(m.i) && m.i >= 0 && m.i < G.cands.length) p.ans = m.i;
  else if (m.t === 'judge' && G.phase === 'judge') p.ans = m.ok ? 1 : 0;
  else return;
  p.view = { v: 'done', kind: G.phase, s: p.ans }; Sound.ready(); roster();
}

/* 연습 친구: 선생님 혼자 미리 해 볼 때 */
function bot(p, v) {
  clearTimeout(p.tm); const n = stepNo;
  const say = (m, a, b) => { p.tm = setTimeout(() => onAnswer(p, { ...m, n }), a + Math.random() * b); };
  if (v.v === 'q') say({ t: 'ans', s: Math.random() < .62 ? 1 : Math.random() < .7 ? (level === 1 ? .4 : .6) : 0 }, 2500, 7000);
  if (v.v === 'pick') say({ t: 'pick', i: Math.random() * G.cands.length | 0 }, 1200, 4000);
  if (v.v === 'judge') say({ t: 'judge', ok: Math.random() < .4 }, 900, 2500);
}
function toggleBots() {
  if (players.some(p => p.bot)) { players.forEach(p => clearTimeout(p.tm)); players = players.filter(p => !p.bot); }
  else for (let i = 0; i < 12; i++) addPlayer({ bot: true, id: 'b' + i });
  roster();
}

/* ---------- 화면 조각 ---------- */
const tools = () => `<div class="tools"><button id="snd">${Sound.mute ? '소리 켜기' : '소리 끄기'}</button><button id="full">크게 보기</button>${G ? '<button id="quit">처음으로</button>' : ''}</div><p id="net" role="status"></p>`;
function wire() {
  $('#snd').onclick = e => { Sound.mute = !Sound.mute; e.target.textContent = Sound.mute ? '소리 켜기' : '소리 끄기'; };
  $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  if ($('#quit')) $('#quit').onclick = () => { if (G.phase === 'end' || confirm('이 판을 그만하고 처음으로 갈까요? 학생들은 그대로 남아 있어요.')) lobby(); };
  netLabel();
}
// 원고지 칸에 한 글자씩
function line(ws, cls = '') {
  const n = ws.reduce((a, w) => a + w.t.length + 1, 0), cols = n <= 17 ? n : Math.ceil(n / 2) + 3;
  return `<p class="line ${cls}" style="--n:${cols}">` + ws.map(w => `<span class="w${w.hit ? ' hit' : ''}">${[...w.t].map(c => `<i>${esc(c)}</i>`).join('')}</span>`).join('<span class="w gap"><i></i></span>') + '</p>';
}
const say = s => { Monster.talk(900 + s.length * 130); Sound.say(s); };
function bottom(html, label, fn) {
  next = fn; lock = Date.now() + 350;
  $('#low').innerHTML = html;
  $('#act').innerHTML = `<div id="rack" aria-hidden="true"></div><p id="cnt" role="status"></p><div id="more"></div><button class="go" id="go">${label}</button>`;
  $('#go').onclick = go; roster();
}
function go() { if (!next || Date.now() < lock) return; const f = next; next = null; f(); }
addEventListener('keydown', e => {
  if (dlg.open || e.repeat || !G || e.target.closest?.('button,input')) return;
  if (['Enter', ' ', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(); }
});
function roster() {
  const now = here();
  if (!G) {
    const r = $('#kids'); if (!r) return;
    r.innerHTML = now.map(p => pencilSVG(PENCILS[p.color])).join('');
    $('#who').textContent = now.length ? `연필 ${now.length}자루가 모였어요` : '학생이 들어오면 여기에 연필이 꽂혀요';
    $('#start').disabled = !now.length;
    $('#bots').textContent = players.some(p => p.bot) ? '연습 친구 빼기' : '혼자 연습하기 (연습 친구 12명)';
    return;
  }
  const r = $('#rack'), c = $('#cnt'); if (!r) return;
  if (!G.open) { r.innerHTML = ''; c.textContent = ''; return; }
  const done = players.filter(p => p.ans != null), all = new Set([...now, ...done]).size;
  while (r.children.length > done.length) r.lastChild.remove();
  for (let i = r.children.length; i < done.length; i++) r.insertAdjacentHTML('beforeend', pencilSVG(PENCILS[done[i].color]));
  c.textContent = `${all}명 중 ${done.length}명 ${G.phase === 'ask' ? '준비' : '고름'}`;
  $('#go')?.classList.toggle('hot', all > 0 && done.length >= all);
}
function clock(sec, end) { // 시간은 짧아지는 연필로
  clearInterval(tickT); const el = $('#clock'); if (!el) return;
  if (!sec) { el.hidden = true; return; }
  const t1 = Date.now() + sec * 1000; let lastS = 99; el.hidden = false;
  const f = () => {
    const left = Math.max(0, t1 - Date.now()), s = Math.ceil(left / 1000);
    el.style.setProperty('--k', left / 1000 / sec); $('b', el).textContent = s; el.classList.toggle('hurry', s <= 5);
    if (s !== lastS && s <= 5 && s > 0) Sound.tick(); lastS = s;
    if (!left) { clearInterval(tickT); end(); }
  };
  f(); tickT = setInterval(f, 200); return t1;
}

/* ---------- 들어오는 화면 ---------- */
const pool = () => BANK[level].filter(q => !off.includes(q.id));
function lobby() {
  clearInterval(tickT); Sound.hush(); G = null; next = null; stepNo++;
  Monster.stay(); Monster.reset(START); Monster.place({ x: .31, y: .6, r: .16 });
  players.forEach(p => { clearTimeout(p.tm); p.ans = null; p.view = waitView(); push(p); });
  const base = location.href.split(/[?#]/)[0].replace(/[^/]*$/, ''), url = base + '?c=' + code;
  const q = qrcode(0, 'M'); q.addData(url); q.make();
  const qr = q.createSvgTag({ scalable: true, margin: 2 });
  const local = /^(localhost|127\.|\[::1\])/.test(location.host) || location.protocol === 'file:';
  document.body.dataset.s = 'lobby';
  root.innerHTML = `<h1>한글 파괴 몬스터</h1><p class="lead">틀린 말을 먹고 커졌어요. 바르게 고쳐서 글자를 떼어 내요.</p>
    <aside class="sheet">
      <div class="join"><button class="qr" id="qr" aria-label="QR 코드 크게 보기">${qr}</button><div><p>카메라로 찍고 들어와요</p><p class="code" aria-label="방 번호">${code}</p></div></div>
      ${local ? '<p class="warn">지금은 이 컴퓨터에서만 열려요. 인터넷 주소로 열어야 학생들이 들어올 수 있어요.</p>' : ''}
      <div class="lv" role="radiogroup" aria-label="단계">${Object.entries(LEVELS).map(([k, l]) => `<button role="radio" data-l="${k}" aria-checked="${+k === level}"><b>${l.grade}</b><span>${l.how}</span></button>`).join('')}</div>
      <button class="text" id="pickq"></button>
      <div id="kids" aria-hidden="true"></div><p id="who" role="status"></p>
      <button class="go" id="start">시작하기</button><button class="text" id="bots"></button>
    </aside>${tools()}`;
  const label = () => { $('#pickq').textContent = `나올 문제 고르기 (${BANK[level].length}개 중 ${pool().length}개)`; };
  label();
  $$('.lv button').forEach(b => b.onclick = () => {
    level = +b.dataset.l; store('monster.level', level);
    $$('.lv button').forEach(x => x.setAttribute('aria-checked', x === b)); label();
  });
  $('#qr').onclick = () => {
    dlg.className = 'bigqr'; dlg.innerHTML = `<div class="qr">${qr}</div><p class="code">${code}</p><button class="go">닫기</button>`;
    $('.go', dlg).onclick = () => dlg.close(); dlg.showModal();
  };
  $('#pickq').onclick = () => pickQuestions(label);
  $('#start').onclick = start; $('#bots').onclick = toggleBots; wire(); roster();
}
function pickQuestions(done) {
  dlg.className = 'list';
  dlg.innerHTML = `<h2>${LEVELS[level].grade} 문제</h2><p>표시한 문제 중에서 ${ROUNDS}개가 무작위로 나와요.</p>
    <ul>${BANK[level].map(x => `<li><label><input type="checkbox" value="${x.id}" ${off.includes(x.id) ? '' : 'checked'}><span>${esc(x.s)}</span><b>${esc(x.full)}</b></label></li>`).join('')}</ul>
    <div class="row"><button class="text" id="allq">모두 표시</button><button class="go">다 골랐어요</button></div>`;
  const boxes = $$('input', dlg), upd = () => { $('.go', dlg).disabled = !boxes.some(i => i.checked); };
  boxes.forEach(i => i.onchange = upd); upd();
  $('#allq').onclick = () => { boxes.forEach(i => i.checked = true); upd(); };
  $('.go', dlg).onclick = () => {
    off = [...off.filter(i => !i.startsWith(level + '-')), ...boxes.filter(i => !i.checked).map(i => i.value)];
    store('monster.off', off); dlg.close(); done();
  };
  dlg.showModal();
}

/* ---------- 한 판 ---------- */
function start() {
  const P = pool(), fresh = shuffle(P.filter(q => !used.includes(q.id))), old = shuffle(P.filter(q => used.includes(q.id)));
  const list = [...fresh, ...old].slice(0, ROUNDS); // 지난 판에 안 나온 문제부터
  used = fresh.length <= ROUNDS ? list.map(q => q.id) : [...used, ...list.map(q => q.id)];
  G = { list, i: -1, log: [], phase: '', shot: 0, seen: [], open: false };
  document.body.dataset.s = 'play'; Monster.stay(); Monster.place({ x: .5, y: .32, r: .12 }); Monster.reset(START);
  root.innerHTML = `<div id="top"><p id="left"></p><p id="prog"></p></div><div id="clock" hidden><span></span><b></b></div><section id="low"></section><div id="act"></div>${tools()}`;
  wire(); ask();
}
function bar(t) {
  const l = $('#left'); if (!l) return;
  l.innerHTML = `몸에 붙은 글자 <b>${Monster.count}</b>`;
  if (t) $('#prog').textContent = t;
}
// 지금 단계가 그대로일 때만 나중에 실행해요
const later = (fn, ms) => { const g = G, s = stepNo; setTimeout(() => { if (G === g && stepNo === s) fn(); }, ms); };

function ask() {
  G.i++; stepNo++; const q = G.q = G.list[G.i]; G.seen.push(q.id); G.phase = 'ask';
  bar(`${G.i + 1}번째 말 / 모두 ${G.list.length}개`); openAsk(LEVELS[level].sec); say(q.s);
}
function openAsk(sec, more) {
  const q = G.q; G.open = true;
  const end = clock(sec, () => {
    G.open = false; G.view = { v: 'wait', msg: '시간이 끝났어요. 큰 화면을 봐요' };
    players.forEach(p => { if (p.ans == null) { p.view = { ...G.view }; push(p); } });
    $('#cnt').textContent = '시간이 끝났어요'; $('#go').classList.add('hot');
  });
  const v = { v: 'q', id: q.id, n: stepNo, end };
  if (more) { G.view = v; players.forEach(p => { if (p.ans == null) { p.view = { ...v }; push(p); } }); return roster(); }
  setAll(v); bottom(line(words(q.s), 'big'), '공격하기', strike);
  $('#more').innerHTML = '<button class="text" id="again">다시 듣기</button><button class="text" id="time">15초 더</button>';
  $('#again').onclick = () => say(q.s);
  $('#time').onclick = () => openAsk((+$('#clock b').textContent || 0) + 15, true);
}
function ratio() {
  const ps = players.filter(p => on(p) || p.ans != null);
  return ps.length ? ps.reduce((a, p) => a + (p.ans || 0), 0) / ps.length : 0;
}
function strike() {
  const q = G.q, r = ratio(), colors = players.filter(p => p.ans > 0).map(p => PENCILS[p.color]);
  clock(0); Sound.hush(); stepNo++; G.open = false; G.phase = 'show'; G.log.push({ q, r });
  setAll({ v: 'wait', msg: '큰 화면을 봐요' });
  const ate = r < .5, k = Math.min(Math.round(HIT * r), Math.max(0, Monster.count - FLOOR)), last = G.i + 1 >= G.list.length;
  const msg = ate ? (k ? `글자 ${k}개를 뗐지만, 몬스터가 틀린 말을 먹었어요` : '몬스터가 틀린 말을 먹고 커졌어요') : k ? `글자 ${k}개가 떨어졌어요` : '이제 필살기로만 떼어 낼 수 있어요';
  reveal(q, q.s, msg, last ? '필살기 준비' : '다음 말', last ? finale : ask);
  const g = G, boom = () => {
    if (G !== g) return;
    if (k) { Monster.knock(k); Sound.hit(); }
    if (ate) { Monster.eat(q.w[0], () => { if (G === g) bar(); }); setTimeout(Sound.gulp, 800); }
    bar();
  };
  if (colors.length) { Sound.throw(); Monster.fire(colors, boom); } else boom();
}
// 틀린 말과 바른 말을 나란히
function reveal(q, s, msg, label, fn) {
  const full = q.full, bad = words(s, s === q.s ? q.w : []), ok = full.split(' ');
  if (s !== q.s) bad.forEach(w => { w.hit = !ok.includes(w.t); });
  bottom(`${line(bad, 'old')}${line(changed(full, s), 'big new')}
    <p class="tip">${esc(q.hint)}${q.also ? ` <span>'${q.also.map(esc).join("', '")}'도 맞아요.</span>` : ''}</p><p class="res">${msg}</p>`, label, fn);
}

/* ---------- 필살기: 학생들이 틀린 말을 쏘고 선생님이 고쳐요 ---------- */
function finale() {
  stepNo++; G.phase = 'intro'; G.open = false; bar('마지막 필살기');
  setAll({ v: 'wait', msg: '이번에는 우리가 틀린 말을 쏠 차례예요' });
  bottom(`<h2>이제 선생님이 고칠 차례</h2><p class="rule">틀린 말을 골라 선생님에게 쏘세요. 선생님이 ${FIX_SEC}초 안에 못 고치면 몬스터가 크게 맞아요.</p>`, '필살기 시작', shot);
}
function shot() {
  G.shot++; stepNo++; G.phase = 'pick'; G.open = true;
  const rest = [...shuffle(BANK[level].filter(q => !G.seen.includes(q.id))), ...shuffle(BANK[level].filter(q => G.seen.includes(q.id)))];
  if (level === 2) { // 3~4학년은 바른 말을 어떻게 망가뜨릴지 골라요
    const q = rest.find(q => q.w.length === 1);
    G.cands = shuffle([q.w[0], ...q.o]).map(w => ({ id: q.id, s: q.s.replace(q.w[0], w) }));
  } else G.cands = rest.slice(0, 3).map(q => ({ id: q.id, s: q.s }));
  bar(`필살기 ${G.shot}번째 / 모두 ${SHOTS}번`);
  const end = clock(PICK_SEC, () => { if (G?.phase === 'pick') fix(); });
  setAll({ v: 'pick', n: stepNo, end, cands: G.cands, full: level === 2 ? byId(G.cands[0].id).full : '' });
  bottom(`<h2>${level === 2 ? '바른 말을 어떻게 망가뜨릴까요?' : '어떤 틀린 말을 쏠까요?'}</h2><p class="rule">선생님이 못 고칠 것 같은 걸로 골라요. 폰에서만 보여요.</p>`, '쏘기', fix);
}
function fix() {
  next = null;
  const votes = G.cands.map((_, i) => players.filter(p => p.ans === i).length);
  const c = G.cands[shuffle(votes.map((v, i) => [v, i])).sort((a, b) => b[0] - a[0])[0][1]];
  G.colors = players.filter(p => p.ans != null).map(p => PENCILS[p.color]);
  stepNo++; G.phase = 'fix'; G.open = false; G.c = c; G.q = byId(c.id); G.seen.push(c.id);
  setAll({ v: 'wait', msg: '선생님이 고치는 중이에요. 쉿!' });
  bottom(`${line(words(c.s), 'big')}<p class="rule">선생님, 바르게 고쳐서 크게 말해 주세요.</p>`, '답 보기', judge);
  say(c.s); clock(FIX_SEC, () => { if (G?.phase === 'fix') judge(); });
}
function judge() {
  next = null; stepNo++; G.phase = 'judge'; G.open = true; clock(0); Sound.hush();
  setAll({ v: 'judge', n: stepNo, full: G.q.full, also: G.q.also || [] });
  reveal(G.q, G.c.s, '선생님이 맞게 고쳤나요? 폰에서 골라 주세요', '결과 보기', hit);
}
function hit() {
  const yes = players.filter(p => p.ans === 1).length, no = players.filter(p => p.ans === 0).length;
  const miss = no > yes, k = Math.min(Monster.count, miss ? 4 : 1);
  stepNo++; G.phase = 'hit'; G.open = false;
  setAll({ v: 'wait', msg: miss ? '크게 맞혔어요!' : '선생님이 막았어요' });
  const win = Monster.count - k <= 0, fn = win || G.shot >= SHOTS ? finish : shot, g = G;
  reveal(G.q, G.c.s, miss ? `선생님이 못 고쳤어요! 글자 ${k}개가 떨어졌어요` : `선생님이 고쳤어요. 글자는 ${k}개만 떨어졌어요`, fn === finish ? '마지막 결과' : '다음 필살기', fn);
  Sound.throw();
  G.after = () => { G.after = null; win ? Monster.vanish() : Monster.knock(k); Sound.hit(); bar(); };
  Monster.fire(G.colors.length ? G.colors : [PENCILS[0]], () => { if (G === g) G.after?.(); });
}
function finish() {
  G.after?.(); // 연필이 닿기 전에 넘겨도 마지막 공격은 세요
  stepNo++; G.phase = 'end'; G.open = false; clearInterval(tickT);
  const n = Monster.count, win = n === 0; setAll({ v: 'end', win });
  if (win) Sound.win(); else { Sound.flee(); Monster.flee(); }
  document.body.dataset.s = 'end';
  const hard = G.log.filter(x => x.r < .95).sort((a, b) => a.r - b.r).slice(0, 4);
  root.innerHTML = `<div class="fin ${win ? 'win' : ''}">${win ? '<div class="stamp" aria-hidden="true"><span>참</span><span>잘했어요</span></div>' : ''}
      <h1>${win ? '몬스터를 물리쳤어요' : '몬스터가 도망갔어요'}</h1><p class="lead">${win ? '틀린 글자가 하나도 남지 않았어요.' : `몸에 글자가 ${n}개 남았어요. 한 판 더 하면 잡을 수 있어요.`}</p></div>
    <section class="sheet review"><h2>${hard.length ? '다시 보면 좋은 말' : '모두 잘 고쳤어요'}</h2>
      ${hard.map(x => `<div><s>${esc(x.q.s)}</s>${line(changed(x.q.full, x.q.s), 'again new')}</div>`).join('') || '<p>이번에 나온 말을 거의 다 맞혔어요.</p>'}
      <button class="go" id="one">한 판 더</button></section>${tools()}`;
  $('#one').onclick = start; wire();
}

addEventListener('beforeunload', e => { if (G && G.phase !== 'end' && players.some(p => p.conn?.open)) e.preventDefault(); });
addEventListener('pagehide', () => peer?.destroy());
if (!BANK[level]) level = 2;
Monster.mount($('#cv')); lobby(); openPeer(); keepAwake();
