// 글자 괴물: 몸에 붙은 글자 수가 곧 남은 힘이에요
const Monster = (() => {
  const POOL = [...'됬ㅋ않ㅔ꺼ㄲ웬ㅐㅎ몇ㅁ읍ㅆ데ㅡ뵈ㅍ갓ㅢ햇ㅊ됫ㅃㅗ않ㄹ께ㅠㅂ낳ㅅ틀ㄸ붇ㅣ췄ㅈ'];
  const INK = '#18233F', PAPER = '#F4F8F5', RED = '#E23B2E';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv, cx, W = 0, H = 0, body = [], bits = [], shots = [], flyers = [], t0 = performance.now(), last = t0;
  let mood = 'idle', moodEnd = 0, talkEnd = 0, shake = 0, size = 1, gone = false, look = 0, area = { x: .5, y: .4, r: .3 }, n = 0;
  const few = () => body.length <= 16; // 몇 개 안 남으면 얼굴에 가리지 않게 몸 가장자리에 둘러요
  const pos = i => { if (few()) { const a = Math.PI * (.5 + 2 * (i + .5) / body.length); const r = Math.sqrt(Math.max(body.length, 7) + 1); return [Math.cos(a) * r * 1.16, Math.sin(a) * r * .97]; } const a = i * 2.39996, r = Math.sqrt(i + .35); return [Math.cos(a) * r * 1.18, Math.sin(a) * r * .92]; };
  const letter = (ch, i) => ({ ch, rot: (Math.random() - .5) * .9, k: .85 + Math.random() * .35, p: Math.random() * 7, born: performance.now() });
  function mount(c) { cv = c; cx = c.getContext('2d'); fit(); addEventListener('resize', fit); requestAnimationFrame(loop); }
  function fit() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function reset(count) { gone = false; mood = 'idle'; bits = []; shots = []; flyers = []; n = 0; body = Array.from({ length: count }, () => letter(POOL[n++ % POOL.length])); }
  function center() { return [W * area.x, H * area.y]; }
  let grow = 1; // 글자가 줄면 몸은 작아지되, 남은 글자는 조금 커져서 잘 보여요
  function unit() { return Math.min(W, H * 1.78) * area.r / 7.6 * grow; }
  function knock(k) { // 바깥 글자부터 떨어져요
    const [x, y] = center(), u = unit();
    for (const l of body.splice(Math.max(0, body.length - k), k)) {
      const [px, py] = pos(body.length + (Math.random() * k | 0));
      bits.push({ ch: l.ch, x: x + px * u, y: y + py * u, vx: px * 90 + (Math.random() - .5) * 260, vy: -260 - Math.random() * 380, rot: l.rot, vr: (Math.random() - .5) * 9, s: u * 1.35 });
    }
    set('hurt', 1100); shake = calm ? 0 : Math.min(26, 8 + k * 2.5);
  }
  function eat(word, done) { const b = body; flyers.push({ w: word, t: performance.now() }); setTimeout(() => { if (b !== body) return; body.push(...[...word.replace(/[\s.,!?']/g, '')].slice(0, 2).map(letter)); set('full', 1500); done?.(); }, 900); }
  function fire(colors, done) { // 학생들의 연필이 날아가요
    const now = performance.now(), m = Math.min(colors.length, 36);
    colors.slice(0, m).forEach((c, i) => shots.push({ c, t: now + (calm ? 0 : i * 420 / m), x: W * (.12 + .76 * (i + .5) / m), d: 420, a: Math.random() * 6.3 }));
    setTimeout(done, 820);
  }
  function set(m, ms) { mood = m; moodEnd = performance.now() + ms; }
  function vanish() { const k = body.length; if (k) knock(k); gone = true; }
  let runT = 0; function flee() { runT = performance.now(); }
  function jamo(ch, x, y, s, rot, color) { cx.save(); cx.translate(x, y); cx.rotate(rot); cx.fillStyle = color; cx.font = `800 ${s}px Hahmlet, NanumSquareRound, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(ch, 0, 0); cx.restore(); }
  function drawPencil(x, y, a, L, c) {
    cx.save(); cx.translate(x, y); cx.rotate(a); const w = L * .17;
    cx.fillStyle = '#F6DDB8'; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-L * .22, -w / 2); cx.lineTo(-L * .22, w / 2); cx.fill();
    cx.fillStyle = c; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-L * .09, -w * .2); cx.lineTo(-L * .09, w * .2); cx.fill(); cx.fillRect(-L * .84, -w / 2, L * .62, w);
    cx.fillStyle = '#F39DB0'; cx.fillRect(-L, -w / 2, L * .16, w); cx.restore();
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    cx.clearRect(0, 0, W, H);
    if (moodEnd && now > moodEnd) { mood = 'idle'; moodEnd = 0; }
    shake *= .9; grow += ((48 / Math.max(3, body.length)) ** .2 - grow) * .08; let [x, y] = center(); const u = unit(), R = Math.sqrt(Math.max(body.length, 7) + 1) * u;
    if (runT) x += ((now - runT) / 1000) ** 2 * W * .5;
    x += Math.sin(now / 18) * shake; y += calm ? 0 : Math.sin(t * 1.7) * u * .16;
    const breathe = calm ? 1 : 1 + Math.sin(t * 1.7) * .018;
    if (!gone && body.length) {
      const rx = R * 1.16 * breathe, ry = R * .94 / breathe, legY = y + ry * .86;
      // 팔과 다리
      cx.strokeStyle = INK; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.lineWidth = u * .62;
      const wave = calm ? 0 : Math.sin(t * 3.1) * .25, up = mood === 'hurt' ? -1 : mood === 'full' ? .5 : -.15;
      for (const s of [-1, 1]) {
        cx.beginPath(); cx.moveTo(x + s * rx * .86, y + ry * .1); cx.quadraticCurveTo(x + s * (rx + u * 1.3), y + ry * .25, x + s * (rx + u * 1.7), y + (up + wave * s) * u * 2.2); cx.stroke();
        const hx = x + s * (rx + u * 1.7), hy = y + (up + wave * s) * u * 2.2; cx.lineWidth = u * .34;
        for (const f of [-.7, 0, .7]) { cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + s * u * .75 * Math.cos(f), hy - u * .75 * Math.sin(f + .5)); cx.stroke(); }
        cx.lineWidth = u * .62; cx.beginPath(); cx.moveTo(x + s * rx * .36, legY); cx.lineTo(x + s * rx * .42, legY + u * 1.5); cx.lineTo(x + s * (rx * .42 + u * .8), legY + u * 1.6); cx.stroke();
      }
      // 잉크 몸통
      cx.fillStyle = INK; cx.beginPath(); cx.ellipse(x, y, rx * .97, ry * .97, 0, 0, 7); cx.fill();
      body.forEach((l, i) => { const [px, py] = pos(i); cx.beginPath(); cx.arc(x + px * u * breathe, y + py * u, u * .98, 0, 7); cx.fill(); });
      // 뿔
      cx.beginPath(); for (const s of [-1, 1]) { const bx = x + s * rx * .5, by = y - ry * .86; cx.moveTo(bx - u * .55, by + u * .4); cx.lineTo(bx + s * u * .5, by - u * 1.5); cx.lineTo(bx + u * .6, by + u * .4); } cx.fill();
      const ew = Math.max(u * 1.15, R * .27), ey = y - R * .2, my = y + R * .37, mw = Math.max(u * 1.5, R * .46);
      body.forEach((l, i) => { // 얼굴 자리는 비워요
        const [px, py] = pos(i), gx = px * u, gy = py * u;
        const face = !few() && (Math.abs(gy + R * .2) < ew * 1.15 && Math.abs(gx) < ew * 2.3) || (Math.abs(gy - R * .37) < R * .2 + u * .5 && Math.abs(gx) < mw + u * .5);
        const pop = Math.min(1, (now - l.born) / 300); if (!face) jamo(l.ch, x + gx * breathe, y + gy, u * 1.36 * l.k * pop, l.rot + (calm ? 0 : Math.sin(t * 1.3 + l.p) * .07), PAPER);
      });
      // 눈: 크기가 달라요
      look += ((shots.length ? 0 : Math.sin(t * .6)) - look) * .05;
      [[-1, 1.12], [1, .86]].forEach(([s, k]) => {
        const ex = x + s * ew * 1.12, r = ew * k, shut = mood === 'hurt';
        cx.fillStyle = INK; cx.beginPath(); cx.arc(ex, ey, r * 1.14, 0, 7); cx.fill();
        cx.fillStyle = PAPER; cx.beginPath(); cx.arc(ex, ey, r, 0, 7); cx.fill();
        if (shut) { cx.strokeStyle = INK; cx.lineWidth = r * .24; cx.beginPath(); cx.moveTo(ex - s * r * .5, ey - r * .45); cx.lineTo(ex + s * -r * -.35, ey); cx.lineTo(ex - s * r * .5, ey + r * .45); cx.stroke(); }
        else { cx.fillStyle = INK; cx.beginPath(); cx.arc(ex + look * r * .35, ey + r * .14, r * .46, 0, 7); cx.fill(); cx.fillStyle = PAPER; cx.beginPath(); cx.arc(ex + look * r * .35 + r * .15, ey - r * .04, r * .13, 0, 7); cx.fill();
          cx.strokeStyle = INK; cx.lineWidth = r * .42; cx.beginPath(); cx.moveTo(ex - s * r * 1.05, ey - r * .42); cx.lineTo(ex + s * r * .95, ey - r * 1.12); cx.save(); cx.translate(2 * ex, 0); cx.scale(-1, 1); cx.stroke(); cx.restore(); }
      });
      // 입
      const talk = now < talkEnd ? .35 + Math.abs(Math.sin(now / 85)) * .65 : mood === 'hurt' ? .85 : mood === 'full' ? .25 : flyers.length ? 1.15 : .3, mh = R * .25 * talk;
      cx.fillStyle = RED; cx.strokeStyle = PAPER; cx.lineWidth = u * .16; cx.beginPath(); cx.ellipse(x, my, mw, mh + u * .12, 0, 0, 7); cx.fill(); cx.stroke();
      cx.save(); cx.clip(); cx.fillStyle = PAPER; const tw = mw * .42; for (let i = -2; i < 3; i++) { cx.fillRect(x + i * tw - tw * .44, my - mh - u * .3, tw * .88, u * .62); } cx.restore();
    }
    for (const f of flyers) { const k = Math.min(1, (now - f.t) / 850), sx = W * .5, sy = H * .78, tx = x, ty = y + R * .37; jamo(f.w, sx + (tx - sx) * k, sy + (ty - sy) * k - Math.sin(k * 3.14) * H * .08, u * 2.4 * (1 - k * .75), k * 5, RED); f.k = k; }
    flyers = flyers.filter(f => f.k < 1);
    for (const s of shots) { const k = (now - s.t) / s.d; if (k < 0) continue; const tx = x + Math.cos(s.a) * R * .6, ty = y + Math.sin(s.a) * R * .5, sy = H + 60, e = Math.min(1, k), a = Math.atan2(ty - sy, tx - s.x); drawPencil(s.x + (tx - s.x) * e, sy + (ty - sy) * e, a, Math.max(46, u * 2.6), s.c); s.k = k; }
    shots = shots.filter(s => !(s.k > 1.25));
    for (const b of bits) { b.vy += 1150 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; jamo(b.ch, b.x, b.y, b.s, b.rot, INK); }
    bits = bits.filter(b => b.y < H + 120);
    requestAnimationFrame(loop);
  }
  return { mount, reset, knock, eat, fire, vanish, flee: () => flee(), stay: () => { runT = 0; }, talk: ms => { talkEnd = performance.now() + ms; }, place: a => { area = a; }, get count() { return body.length; } };
})();
