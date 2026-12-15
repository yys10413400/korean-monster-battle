// 3D 글자 괴물 견본: 젤리처럼 출렁이는 몸, 떨어지는 입체 글자, 뿅망치
import * as T from './three.min.js';
import { makeSfx } from './sfx.js';

const $ = s => document.querySelector(s), V = (x, y, z) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
const INK = 0x131C3C, DARK = 0x0E1530, PAPER = 0xFFFDF2, PENCILS = [0xE23B2E, 0x2E7DD7, 0xF2A900, 0x2C9C69, 0x8A55C7, 0xF0719B];
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, out = k => 1 - (1 - k) ** 3;

/* ---------- 소리 ---------- */
let sfx = null, mute = false;
const S = (name, ...a) => { if (mute) return; try { sfx ??= makeSfx(new AudioContext()); sfx[name](...a); } catch { } };

/* ---------- 무대 ---------- */
const R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio, 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
document.body.prepend(R.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(33, 1, .1, 80); scene.background = new T.Color(0xF3F7F4); scene.fog = new T.Fog(0xF3F7F4, 17, 34);
scene.environment = new T.PMREMGenerator(R).fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
const sun = new T.DirectionalLight(0xFFF4DC, 2.5); sun.position.set(-4.500, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -4, near: 1, far: 24 }); scene.add(sun);
const rim = new T.DirectionalLight(0x9FC8FF, 1.8); rim.position.set(5, 4, -5); scene.add(rim);
{ // 원고지 바닥
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#F3F7F4'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#79BE98'; x.lineWidth = 6; x.strokeRect(0, 0, 256, 256);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(60, 60); t.anisotropy = 8;
  const f = new T.Mesh(new T.PlaneGeometry(72, 72), new T.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: .6 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
}
const mat = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .38, clearcoat: .55, clearcoatRoughness: .3, ...o });
const mesh = (g, m, p) => { const k = new T.Mesh(g, m); k.castShadow = true; k.receiveShadow = true; p?.add(k); return k; };

/* ---------- 몬스터 ---------- */
const root = new T.Group(), jelly = new T.Group(), core = new T.Group(); scene.add(root); root.add(jelly); jelly.add(core);
const RX = 1.72, RY = 1.5, RZ = 1.45, CY = 2.02; core.position.y = CY;
const skin = mat(INK, { roughness: .3, clearcoat: .8, sheen: .4, sheenColor: new T.Color(0x7FA0FF) }), limb = mat(DARK), letterMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
const bodyG = new T.SphereGeometry(1, 64, 44), rest = bodyG.attributes.position.array.slice(); const body = mesh(bodyG, skin, core);
let dents = []; // 맞은 자리에서 물결이 퍼져요
function bulge(x, y, z) { let d = 0; for (const h of dents) { const dot = clamp(x * h.x + y * h.y + z * h.z, -1, 1), a = Math.acos(dot); d -= h.p * Math.exp(-h.t * 3.6) * Math.cos(h.t * 21 - a * 3.4) * Math.exp(-a * .95); } return 1 + d; }
function shapeBody() {
  const p = bodyG.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], b = bulge(x, y, z); p.setXYZ(i, x * RX * b, y * RY * b, z * RZ * b); }
  p.needsUpdate = true; bodyG.computeVertexNormals();
}
const onBody = (d, lift = 1) => { const b = bulge(d.x, d.y, d.z) * lift; return V(d.x * RX * b, d.y * RY * b, d.z * RZ * b); };
for (const s of [-1, 1]) { // 뿔
  const h = mesh(new T.ConeGeometry(.3, .95, 20), limb, core); h.position.set(s * .82, RY * .98, .1); h.rotation.z = -s * .38;
}
const limbs = [];
for (const s of [-1, 1]) { // 팔과 다리
  const a = new T.Group(); a.position.set(s * 1.55, -.15, .25); core.add(a);
  const c = new T.CatmullRomCurve3([V(0, 0, 0), V(s * .5, -.12, .1), V(s * .85, .3, .2), V(s * .95, .75, .25)]);
  mesh(new T.TubeGeometry(c, 20, .13, 12), limb, a); const hand = mesh(new T.SphereGeometry(.23, 20, 16), limb, a); hand.position.set(s * .95, .85, .25);
  for (const f of [-.6, 0, .6]) { const k = mesh(new T.CapsuleGeometry(.075, .2, 6, 10), limb, a); k.position.set(s * .95 + Math.sin(f) * .28, .85 + Math.cos(f) * .28, .25); k.rotation.z = -f; }
  limbs.push(a);
  const leg = mesh(new T.CapsuleGeometry(.2, .45, 8, 14), limb, jelly); leg.position.set(s * .68, .5, 0); const foot = mesh(new T.SphereGeometry(.34, 20, 14), limb, jelly); foot.scale.set(1, .55, 1.35); foot.position.set(s * .74, .19, .18);
}
/* 얼굴 */
const FACE = .8, face = new T.Group(); core.add(face); face.scale.setScalar(FACE); face.position.z = .3;
const eyeW = mat(0xFFFFFF, { roughness: .12, clearcoat: 1 }), black = mat(0x0D1222, { roughness: .1, clearcoat: 1 });
const spiral = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#18233F'; x.lineWidth = 17; x.lineCap = 'round'; x.beginPath(); for (let a = 0; a < 19; a += .1) x.lineTo(128 + Math.cos(a) * a * 5.600, 128 + Math.sin(a) * a * 5.600); x.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
const eyes = [[-.6, .56], [.62, .45]].map(([x, r], i) => {
  const g = new T.Group(); g.position.set(x, .3, 1.2); g.rotation.y = x * .42; face.add(g);
  const open = new T.Group(); g.add(open); const w = mesh(new T.SphereGeometry(r, 36, 26), eyeW, open); w.scale.z = .55; w.castShadow = false;
  const pup = new T.Group(); open.add(pup); const b = mesh(new T.SphereGeometry(r * .47, 26, 18), black, pup); b.scale.z = .4; b.position.z = r * .48; b.castShadow = false; const gl = mesh(new T.SphereGeometry(r * .13, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff }), pup); gl.position.set(r * .16, r * .18, r * .66);
  const s = i ? 1 : -1, brow = mesh(new T.CapsuleGeometry(r * .24, r * 1.5, 8, 14), limb, g);
  const shut = new T.Group(); g.add(shut); for (const k of [-1, 1]) { const l = mesh(new T.CapsuleGeometry(.085, r * .85, 6, 10), eyeW, shut); l.position.set(0, k * r * .27, .42); l.rotation.z = Math.PI / 2 - s * k * .56; } // > <
  const spin = new T.Mesh(new T.CircleGeometry(r * .97, 40), new T.MeshBasicMaterial({ map: spiral, toneMapped: false })); spin.position.z = .43; g.add(spin);
  return { g, open, pup, brow, shut, spin, r, s };
});
const mouth = new T.Group(); mouth.position.set(0, -.56, 1.2); face.add(mouth);
const lips = mesh(new T.SphereGeometry(1, 36, 20), mat(PAPER), mouth), gum = mesh(new T.SphereGeometry(1, 36, 20), mat(0xC92A26, { roughness: .5 }), mouth); lips.scale.set(.82, .3, .2); gum.scale.set(.73, .21, .24);
const teeth = new T.Group(); mouth.add(teeth); for (let i = -2; i < 3; i++) { const k = mesh(new T.RoundedBoxGeometry(.2, .16, .1, 3, .035), mat(0xFFFFFF, { roughness: .2 }), teeth); k.position.set(i * .235, .1 - Math.abs(i) * .012, .2 - Math.abs(i) * .022); k.castShadow = false; }
const sweat = mesh(new T.SphereGeometry(.15, 18, 14), mat(0x8FD3FF, { roughness: .05, transmission: .2 }), core); sweat.scale.y = 1.4; sweat.visible = false;

let mood = 'angry', moodT = 0, talk = 0, mo = { brow: -.42, by: .78, m: 1, mw: 1 };
const setMood = (m, t = 0) => { mood = m; moodT = t; };

/* 입체 글자 */
let font, stuck = [], loose = [], dirs = []; const geos = {}, POOL = [...'됬ㅋ않꺼ㄲ웬ㅐㅎ몇ㅁ읍ㅆ데뵈ㅍ갓ㅢ햇ㅊ됫ㅃㅗㄹ께ㅠㅂ낳ㅅ틀ㄸ붇췄ㅈ'];
function letterGeo(ch) {
  if (geos[ch]) return geos[ch]; const g = new T.ExtrudeGeometry(font.generateShapes(ch, .5), { depth: .08, bevelEnabled: true, bevelThickness: .028, bevelSize: .012, bevelSegments: 1, curveSegments: 3 }); g.center();
  const c = new Float32Array(g.attributes.position.count * 3), front = new T.Color(PAPER), side = new T.Color(0xC98F3C); // 앞면은 종이색, 옆면은 나무색
  for (const u of g.groups) for (let i = u.start; i < u.start + u.count; i++) (u.materialIndex ? side : front).toArray(c, i * 3);
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.clearGroups(); return geos[ch] = g;
}
function dress() { // 얼굴을 뺀 자리에 고르게 붙여요
  stuck.forEach(m => core.remove(m)); stuck = []; let n = 0;
  for (const d of dirs) {
    const m = mesh(letterGeo(POOL[n % POOL.length]), letterMat, core); m.userData = { d, roll: rnd(-.5, .5), born: now - n * .015 }; n++; place(m); stuck.push(m);
  }
}
const faceHit = (x, y) => (x /= FACE, y /= FACE, 0) || Math.hypot(x + .35, y - .22) < .47 || Math.hypot(x - .36, y - .22) < .41 || (Math.abs(x) < .58 && y < -.16 && y > -.62) || (Math.abs(x) < .3 && y > -.3 && y < .5);
for (let i = 0; i < 118; i++) { const y = 1 - (i + .5) / 118 * 2, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = V(Math.cos(a) * r, y, Math.sin(a) * r); if ((d.z > 0 && faceHit(d.x, d.y)) || d.y < -.93 || d.z < -.45) continue; dirs.push(d); }
const up = V(0, 1, 0), q0 = new T.Quaternion(), m4 = new T.Matrix4();
function place(m) {
  const { d, roll, born } = m.userData; m.position.copy(onBody(d, 1.015)); const n = V(d.x / RX, d.y / RY, d.z / RZ).normalize(); if (d.z > -.2) n.lerp(V(0, .12, 1), .42).normalize();
  m4.lookAt(n, V(0, 0, 0), Math.abs(n.y) > .95 ? V(0, 0, -1) : up); m.quaternion.setFromRotationMatrix(m4).multiply(q0.setFromAxisAngle(V(0, 0, 1), roll)); m.scale.setScalar(Math.max(.001, back(clamp((now - born) / .35, 0, 1))));
}
function knock(dir, count, power = 1) { // 맞은 자리 가까운 글자부터 톡 떨어져요
  stuck.sort((a, b) => b.userData.d.dot(dir) - a.userData.d.dot(dir));
  stuck.splice(0, count).forEach((m, i) => { const d = m.userData.d; scene.attach(m); m.userData = { v: V(d.x * rnd(2, 4) + rnd(-1, 1), rnd(4, 6.500) * power, Math.abs(d.z) * 2 + rnd(1, 3)), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), life: 0 }; loose.push(m); at(i * .045, () => S('pop', i)); });
}

/* ---------- 몸의 출렁임 ---------- */
const sq = { v: 0, s: 1, to: 1, k: 190, c: 9 }, lean = { x: 0, z: 0, vx: 0, vz: 0 }; let flash = 0, shakeT = 0, zoom = 0, zoomTo = 0, tilt = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- 시간 ---------- */
let now = 0, freeze = 0, slow = 1, jobs = [], tweens = [], busy = false;
const at = (s, f) => jobs.push({ t: now + s, f });
const tween = (d, f, done) => tweens.push({ t0: now, d, f, done });

function bits(p, n, big) { // 별과 뽀글이
  for (let i = 0; i < n; i++) {
    const star = i % 2, m = new T.Mesh(star ? starG : puffG, star ? starM : new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, roughness: 1 })); m.position.copy(p); m.scale.setScalar(.001); scene.add(m);
    const a = rnd(0, 6.283), sp = rnd(2, 5) * big, v = V(Math.cos(a) * sp, Math.sin(a) * sp * .8 + 1, rnd(0, 2)), s = rnd(.12, .26) * big;
    tween(rnd(.35, .6), k => { m.position.copy(p).addScaledVector(v, out(k) * .42); m.scale.setScalar(Math.max(.001, s * (star ? 1 - k * k : .5 + k) * (star ? 1 : 1 - k * .4))); m.rotation.z = a + k * 5; if (!star) m.material.opacity = 1 - k; }, () => { scene.remove(m); if (!star) m.material.dispose(); });
  }
}
const starShape = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .48 : 1; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
const starG = new T.ExtrudeGeometry(starShape, { depth: .25, bevelSize: .08, bevelThickness: .08, bevelSegments: 2 }).center(), starM = mat(0xFFC928, { emissive: 0xFF9A00, emissiveIntensity: .25 }), puffG = new T.SphereGeometry(1, 14, 10);
const halo = new T.Group(); for (let i = 0; i < 5; i++) { const s = mesh(starG, starM, halo); s.scale.setScalar(.2); s.position.set(Math.cos(i * 1.2566) * 1.35, 0, Math.sin(i * 1.2566) * 1.35); } root.add(halo); halo.visible = false;

function word(txt, p, cls = '', r = rnd(-12, 12)) { const v = p.clone().project(cam), b = document.createElement('b'); b.textContent = txt; b.className = cls; b.style.cssText = `left:${(v.x + 1) * 50}%;top:${(1 - v.y) * 50}%;--r:${r}deg`; $('#fx').append(b); setTimeout(() => b.remove(), 1400); }

/* ---------- 색연필 공격: 뾰족한 쪽 말고 지우개 쪽으로 통! ---------- */
function pencil(color) {
  const g = new T.Group(), hex = (a, b, h) => new T.CylinderGeometry(a, b, h, 6);
  mesh(hex(.13, .13, 1.1), mat(color), g); const wood = mesh(hex(0, .13, .3), mat(0xF3D2A0, { clearcoat: 0 }), g); wood.position.y = .7; const tip = mesh(hex(0, .05, .12), mat(color), g); tip.position.y = .8;
  const band = mesh(new T.CylinderGeometry(.14, .14, .14, 20), mat(0xC9D1D6, { metalness: .8, roughness: .3 }), g); band.position.y = -.6; const er = mesh(new T.CapsuleGeometry(.14, .12, 6, 18), mat(0xF39DB0, { roughness: .8, clearcoat: 0 }), g); er.position.y = -.74; g.scale.setScalar(1.15); return g;
}
const HITS = ['통!', '퐁!', '띠용!', '콩!', '뽀잉!'];
function attack(i, combo, total) {
  const g = pencil(PENCILS[i % 6]); scene.add(g); const side = rnd(-1, 1), from = V(side * 6, rnd(.2, 1), 8), d = V(clamp(side * .9 + rnd(-.25, .25), -.95, .95), rnd(-.25, .75), .6).normalize(), to = onBody(d).add(V(0, CY, 0)); S('throw');
  tween(.36, k => { g.position.lerpVectors(from, to, k); g.position.y += Math.sin(k * Math.PI) * 1.5; g.quaternion.setFromUnitVectors(V(0, -1, 0), to.clone().sub(from).normalize()); g.rotateY(k * 9); }, () => {
    dents.push({ ...d, x: d.x, y: d.y, z: d.z, p: total > 1 ? .13 : .22, t: 0 }); sq.v -= total > 1 ? 1.9 : 3.6; lean.vz += d.x * (total > 1 ? 1.1 : 2.4); lean.vx -= total > 1 ? .5 : 1.1;
    freeze = Math.max(freeze, total > 1 ? .025 : .07); shakeT = Math.min(1, shakeT + (total > 1 ? .16 : .34)); if (total === 1 || !combo) flash = .4; setMood('hit', .62);
    S('bonk', combo); bits(to, total > 1 ? 4 : 9, total > 1 ? .8 : 1.1); knock(d, total > 1 ? 1 : 3); if (total === 1 || combo % 3 === 0) word(HITS[(combo + i) % 5], to.clone().add(V(d.x, .5, 0)));
    g.userData = { v: V(d.x * 4 + rnd(-1, 1), rnd(4, 6), rnd(2, 4)), w: V(rnd(-8, 8), rnd(-8, 8), rnd(-14, 14)), life: 1.5 }; loose.push(g);
  });
}

/* ---------- 뿅망치 ---------- */
const ham = new T.Group(), hamHead = new T.Group(); ham.visible = false; scene.add(ham);
{ const red = mat(0xE8372C, { roughness: .25 }), yel = mat(0xFFC928, { roughness: .3 });
  const h = mesh(new T.CylinderGeometry(.13, .16, 3.1, 24), yel, ham); h.rotation.z = Math.PI / 2; h.position.x = 1.55; const grip = mesh(new T.CapsuleGeometry(.2, .7, 8, 20), mat(0x2E7DD7), ham); grip.rotation.z = Math.PI / 2; grip.position.x = .4;
  ham.add(hamHead); hamHead.position.x = 3.3; mesh(new T.CylinderGeometry(.62, .62, .8, 40), red, hamHead);
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const t = mesh(new T.TorusGeometry(.56 + (i % 2) * .07, .085, 12, 40), yel, hamHead); t.rotation.x = Math.PI / 2; t.position.y = s * (.45 + i * .11); } const cap = mesh(new T.CylinderGeometry(.7, .7, .16, 40), red, hamHead); cap.position.y = s * .93; } }
let charging = false, power = 0;
const hamPose = (size, ang, off = 0) => { ham.scale.setScalar(size); ham.position.set(-3.3 * size - off * 1.5, .42 + 1.02 * size, .35 + off * .4); ham.rotation.z = ang; };
function startHammer() {
  busy = charging = true; power = 0; ham.visible = true; ui(); $('#say').textContent = '마구 눌러서 뿅망치를 키워요!'; setMood('brave'); zoomTo = -.9;
  (function auto() { if (!charging) return; tap(.5); at(rnd(.1, .2), auto); })(); // 다른 친구들도 같이 두드려요
}
function tap(k = 1) { if (!charging) return; power = Math.min(1, power + .035 * k); shakeT = Math.max(shakeT, .1 + power * .12); pulse = 1; S('charge', power); if (power >= 1) { charging = false; ui(); at(.25, smash); } }
let pulse = 0;
function smash() {
  $('#say').textContent = ''; const size = 1.5; setMood('scared'); S('raise');
  tween(.6, k => hamPose(size, 1.05 + .55 * out(k), 1 - out(k)), () => {
    S('swing'); tween(.13, k => hamPose(size, lerp(1.6, 0, k * k)), () => {
      S('squeak'); setMood('dizzy'); sq.s = .2; sq.v = 0; sq.to = .3; sq.k = 260; sq.c = 22; freeze = .15; slow = .3; flash = 1; shakeT = 1; zoomTo = .5; hamHead.scale.y = .62;
      word('뿅!', V(.2, 3.4, 0), 'huge'); bits(V(0, .7, 1), 26, 2); for (const a of [-2.200, 0, 2.200]) knock(V(Math.sin(a), .5, Math.cos(a)).normalize(), Math.ceil(stuck.length / 3), 1.5); knock(V(0, 1, 0), stuck.length, 1.6);
      at(.12, () => { slow = 1; }); at(.35, () => tween(.5, k => { hamPose(size, back(k) * 1.5); hamHead.scale.y = lerp(.62, 1, back(k)); }, () => { ham.visible = false; }));
      at(.7, () => { halo.visible = true; S('dizzy'); zoomTo = 0; }); at(1.2, words);
    });
  });
}
const WORDS = [['됬다', '됐다'], ['몇일', '며칠'], ['깨끗히', '깨끗이']];
function words() {
  const box = $('#words'); WORDS.forEach(([a, b], i) => { at(i * .28, () => { const s = document.createElement('span'); s.className = 'bad'; s.textContent = a; box.append(s); S('pop', i * 2 + 2); sq.v += 1.2; }); at(1.3 + i * .6, () => { const s = box.children[i]; if (!s) return; s.className = 'ok'; s.textContent = b; S('right', i); }); });
  at(3.7, () => { sq.to = 1; sq.k = 120; sq.c = 5; S('boing'); halo.visible = false; tween(.5, k => root.scale.setScalar(lerp(1, .42, back(k)))); setMood('brave'); });
  at(4.9, () => { word('두고 보자~!', V(0, 2.4, 0), '', -4); sq.v -= 3; });
  at(5.7, () => { S('fly'); setMood('hit', 9); tween(.85, k => { root.position.set(k * 4.800, k * k * 7 + k * 1.5, -k * 12); root.rotation.z = -k * 19; root.scale.setScalar(.42 * (1 - k * .75)); }, () => { const p = root.position.clone(); root.visible = false; S('star'); bits(p, 8, 1.3); at(1.3, reset); }); });
}
function reset() { root.visible = true; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1); Object.assign(sq, { s: .2, v: 0, to: 1, k: 190, c: 9 }); setMood('angry'); $('#words').textContent = ''; zoomTo = 0; dress(); busy = false; S('boing'); ui(); }

/* ---------- 매 순간 ---------- */
function step(real) {
  real = Math.min(real, .05); shakeT = Math.max(0, shakeT - real * 1.9); let dt = real * slow; if (freeze > 0) { freeze -= real; dt = 0; } now += dt;
  for (const j of jobs.filter(j => j.t <= now)) { jobs.splice(jobs.indexOf(j), 1); j.f(); }
  for (const w of [...tweens]) { const k = clamp((now - w.t0) / w.d, 0, 1); w.f(k); if (k === 1) { tweens.splice(tweens.indexOf(w), 1); w.done?.(); } }
  for (let n = 0; n < 3; n++) { const h = dt / 3; sq.v += (-(sq.s - sq.to) * sq.k - sq.v * sq.c) * h; sq.s = clamp(sq.s + sq.v * h, .1, 1.5); for (const a of ['x', 'z']) { lean['v' + a] += (-lean[a] * 120 - lean['v' + a] * 5.500) * h; lean[a] = clamp(lean[a] + lean['v' + a] * h, -.4, .4); } }
  const br = 1 + Math.sin(now * 2.1) * .013, sy = sq.s * br; jelly.scale.set(1 / Math.sqrt(sy) ** .85, sy, 1 / Math.sqrt(sy) ** .85); tilt = lerp(tilt, sq.to < 1 ? -.24 : 0, 1 - Math.exp(-dt * 14)); jelly.rotation.set(lean.x + tilt, Math.sin(now * .7) * .09, -lean.z);
  dents = dents.filter(h => (h.t += dt) < 1.5); shapeBody(); stuck.forEach(place);
  flash = Math.max(0, flash - real * 5); skin.emissive.set(0xBFD0FF); skin.emissiveIntensity = calm ? 0 : flash * .6;
  // 표정
  if (moodT && (moodT -= dt) <= 0) { moodT = 0; mood = charging || busy ? 'brave' : 'angry'; }
  const M = { angry: [-.42, .72, 1, 1], hit: [-.2, 1.05, 2.300, .72], brave: [.34, .98, .55, .72], scared: [.5, 1.12, 2.500, .6], dizzy: [.15, 1.1, 1.3, .8] }[mood], e = 1 - Math.exp(-dt * 16); mo.brow = lerp(mo.brow, M[0], e); mo.by = lerp(mo.by, M[1], e); mo.m = lerp(mo.m, M[2], e); mo.mw = lerp(mo.mw, M[3], e);
  const look = mood === 'brave' || mood === 'scared' ? [-.12, .16] : [Math.sin(now * .9) * .13, 0];
  eyes.forEach(o => { o.open.visible = mood !== 'hit' && mood !== 'dizzy'; o.shut.visible = mood === 'hit'; o.spin.visible = mood === 'dizzy'; o.spin.rotation.z = -now * 7 * o.s; o.pup.position.set(look[0] * o.r * 2, look[1] * o.r * 2, 0); o.pup.scale.setScalar(mood === 'scared' ? .6 : 1); o.brow.position.set(0, o.r * mo.by, .3); o.brow.rotation.z = Math.PI / 2 - o.s * mo.brow; });
  gum.scale.y = .2 * mo.m; lips.scale.y = .085 + .2 * mo.m; mouth.scale.x = mo.mw; teeth.position.y = .2 * (mo.m - 1) * .6; mouth.position.x = mood === 'brave' ? Math.sin(now * 26) * .02 : 0;
  sweat.visible = mood === 'brave' && busy && sq.to === 1; if (sweat.visible) { const k = now % 1.2 / 1.2; sweat.position.set(1.28, .95 - k * .9, 1.02); sweat.scale.setScalar(Math.sin(Math.min(1, k * 3) * 1.57) * (1 - Math.max(0, k - .8) * 5)); sweat.scale.y *= 1.4; }
  limbs.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * ((mood === 'hit' || mood === 'scared' ? .6 : 0) + Math.sin(now * (busy ? 14 : 3) + i) * .13); });
  halo.position.y = 1.15; halo.rotation.y = now * 4; halo.children.forEach(s => { s.rotation.y = -now * 9; });
  // 떨어진 글자는 바닥에서 통통 튀어요
  for (const m of [...loose]) { const u = m.userData; u.life += dt; u.v.y -= 15 * dt; m.position.addScaledVector(u.v, dt); m.rotation.x += u.w.x * dt; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt;
    if (m.position.y < .2 && u.v.y < 0) { m.position.y = .2; if (u.v.y < -2.500 && Math.random() < .5) S('tick'); u.v.y *= -.46; u.v.x *= .7; u.v.z *= .7; u.w.multiplyScalar(.5); if (Math.abs(u.v.y) < .5) u.v.y = 0; }
    if (u.life > 2.6) { m.scale.multiplyScalar(Math.max(0, 1 - dt * 7)); if (u.life > 3.4) { scene.remove(m); loose.splice(loose.indexOf(m), 1); } } }
  if (charging) { pulse = Math.max(0, pulse - dt * 7); hamPose(.35 + power * 1.15 + pulse * .06, 1.05 + Math.sin(now * 22) * .02 * power, 1); }
  zoom += (zoomTo - zoom) * (1 - Math.exp(-real * 6)); const t2 = calm ? 0 : shakeT * shakeT, rt = performance.now() / 1000, far = cam.aspect < 1.3 ? 1.3 / cam.aspect : 1;
  cam.position.set(Math.sin(rt * 61) * t2 * .22, 3 + Math.sin(rt * 73) * t2 * .2, (11.2 - zoom * 1.8) * far); cam.lookAt(Math.sin(rt * 57) * t2 * .1, 2.05 - zoom * .35 + tilt * 1.3, 0);
}
function fit() { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
function ui() { for (const i of ['one', 'many']) $('#' + i).disabled = busy; $('#ham').disabled = busy && !charging; $('#ham').textContent = charging ? '마구 누르기!' : '뿅망치 키우기'; }

const many = () => { for (let i = 0; i < 10; i++) at(i * .13, () => attack(i, i, 10)); busy = true; ui(); at(2.2, () => { busy = false; if (stuck.length < 12) dress(); ui(); }); };
$('#one').onclick = () => { attack(Math.random() * 6 | 0, 0, 1); if (stuck.length < 12) at(1.2, dress); };
$('#many').onclick = many; $('#ham').onclick = () => charging ? tap() : startHammer();
$('#snd').onclick = e => { mute = !mute; e.target.textContent = mute ? '소리 켜기' : '소리 끄기'; };
addEventListener('keydown', e => { if (e.code === 'Space' && charging && !e.repeat) { e.preventDefault(); tap(); } });
addEventListener('resize', fit);

font = new T.FontLoader().parse(await (await fetch('letters.json')).json()); dress(); fit(); $('#note').remove();
let lastT = performance.now(); R.setAnimationLoop(t => { step((t - lastT) / 1000); lastT = t; R.render(scene, cam); });
// 시험용: 시간을 손으로 넘겨요
window.demo = { go(s) { R.setAnimationLoop(null); for (let i = 0; i < s * 60; i++) step(1 / 60); R.render(scene, cam); }, attack, startHammer, get state() { return { now, busy, charging, power, stuck: stuck.length, loose: loose.length, s: sq.s, mood, tris: R.info.render.triangles, calls: R.info.render.calls }; } };
