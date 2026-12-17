// 학생이 하는 동작. 국어는 글자를 긋고, 쿵덕쿵덕 번갈아 눌러요. 게임마다 이 파일만 달라요
const HANDS = {
  name: '붓', load: '손가락으로 글자를 힘차게 그어요', aim: '붓 장전하기',
  // 한 번에 긋는 글자: ㄱ과 ㄴ을 번갈아
  charge(svg, n, lock) {
    const d = ['M80 92H304Q300 232 176 340', 'M104 66V312H330'][n % 2];
    svg.innerHTML = `<path class="way" d="${d}"/><path class="ink" d="${d}"/><image class="brush" href="${shotArt(color)}" width="330" height="126"/><g class="go"><path d="M-16 -24 12 0-16 24"/></g>`;
    const way = $('.way', svg), ink = $('.ink', svg), all = way.getTotalLength(), go = $('.go', svg), pen = $('.brush', svg); let p = 0;
    const put = () => {
      ink.style.strokeDasharray = `${p} ${all * 2}`; ink.style.visibility = p > 4 ? 'visible' : 'hidden';
      const a = way.getPointAtLength(p), m = Math.min(all, p + 130), b = way.getPointAtLength(m), c = way.getPointAtLength(Math.max(0, m - 6));
      pen.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(128) translate(-298 -46)`); go.setAttribute('transform', `translate(${b.x} ${b.y}) rotate(${Math.atan2(b.y - c.y, b.x - c.x) * 180 / Math.PI})`); go.style.visibility = p > all - 90 ? 'hidden' : 'visible';
    };
    put();
    return (x, y) => { // 손가락이 길 근처에 있으면 거기까지 그어져요. 조금 벗어나도 괜찮아요
      let best = 100, at = p; for (let t = p; t <= Math.min(all, p + 150); t += 6) { const q = way.getPointAtLength(t), l = Math.hypot(q.x - x, q.y - y); if (l < best) { best = l; at = t; } }
      if (at > p) { p = at; put(); } if (p > all * .93) { p = all; put(); lock(); }
    };
  },
  tap: '쿵덕쿵덕<br>번갈아 눌러요', power: 1.25, pads: '<div class="pads two"><button>쿵</button><button>덕</button></div>', play: pads,
};
// 여러 단추 가운데 불이 켜진 것을 눌러야 세요. 누르면 다음 단추에 불이 켜져요
function pads(app, hit) {
  const bs = $$('.pads button', app); let i = 0; const lit = () => bs.forEach((b, j) => b.classList.toggle('on', j === i));
  const press = j => { if (j !== i) return; i = (i + 1) % bs.length; lit(); hit(); };
  bs.forEach((b, j) => { b.onpointerdown = e => { e.preventDefault(); press(j); }; b.onclick = e => { if (!e.detail) press(j); }; }); lit();
}
