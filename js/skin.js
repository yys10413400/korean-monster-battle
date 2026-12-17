// 활자 장군: 국어판 악당에게만 있는 것. 움직임은 js/boss.js
const SKIN = {
  name: '활자 장군', kind: 'wood', ground: .975,
  tip: [.78, .14, .24],                       // 투구의 붓 장식
  hand: [.2, .12],                            // 빼앗은 말이 들어가는 손
  spot: {}, stealAt: [290, 560],
  hold: { smug: [['ㄱ', .18, .11], ['ㅁ', .27, .16]], worn: [['ㅎ', .58, .39]], panic: [] },
  word: { tap: '쓱', mid: '와르르!', last: '촤악!', steal: '내 것이다!' },
  dust: ['#8b4a26', '#c98a4b', '#e39a3c', '#3b3560'],
  chars: [...'ㄱㅋㅎㅆㅍㄲㅔㅐ됐않ㅊㅃㄹㅅㅈㅁ'],
  piece(x, ch, i) { // 나무 활자 한 개
    const dark = i % 3 === 1, box = (y, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(34, 30 + y, 188, 180, 30); x.fill(); };
    box(18, dark ? '#3d1f12' : '#6e3a1c'); const g = x.createLinearGradient(0, 30, 0, 210); g.addColorStop(0, dark ? '#7d4327' : '#c07a40'); g.addColorStop(1, dark ? '#5c2d19' : '#95562a'); box(0, g);
    x.strokeStyle = dark ? 'rgba(255,190,130,.25)' : 'rgba(255,226,180,.4)'; x.lineWidth = 6; x.beginPath(); x.roundRect(48, 42, 160, 154, 20); x.stroke();
    x.font = `142px 'Black Han Sans','Malgun Gothic',sans-serif`; x.fillStyle = 'rgba(40,16,6,.55)'; x.fillText(ch, 128, 131); x.fillStyle = dark ? '#f3ae5c' : '#ffe2b0'; x.fillText(ch, 128, 123);
  },
  way: 'ink', dartSize: [430, 164], flash: '#fff', // 먹물 큰 붓. 그림은 img/shot-색번호
};
