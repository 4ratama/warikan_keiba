'use strict';
/* =========================================================
   隠しモード(ネタ用)。指定した人を1着/ビリにする。
   1レースだけ有効。仕込んだレースは順位発表のみで、金額表示と精算への反映はしない。
   ========================================================= */
const RIG = { win: null, lose: null };

(() => {
  const gear = document.createElement('button');
  gear.type = 'button'; gear.className = 'gear'; gear.textContent = '⚙'; gear.setAttribute('aria-label', 'その他');
  const menu = document.createElement('div');
  menu.className = 'gear-menu'; menu.hidden = true;
  document.body.append(gear, menu);
  let open = null; // 'win' | 'lose'

  function draw() {
    menu.innerHTML = [['win', '勝ち'], ['lose', '負け']].map(([k, label]) => `
      <button type="button" class="gm-head" data-k="${k}">${label}</button>
      ${open === k ? `<div class="gm-people">${state.people.map(p => `<button type="button" data-pid="${p.id}" class="${RIG[k] === p.id ? 'on' : ''}">${esc(p.name || '名無し')}</button>`).join('')}</div>` : ''}`).join('');
  }
  gear.addEventListener('click', () => { menu.hidden = !menu.hidden; open = null; draw(); });
  menu.addEventListener('click', e => {
    e.stopPropagation();
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k) open = open === b.dataset.k ? null : b.dataset.k;
    else if (b.dataset.pid) {
      const other = open === 'win' ? 'lose' : 'win';
      RIG[open] = RIG[open] === b.dataset.pid ? null : b.dataset.pid;
      if (RIG[other] === RIG[open]) RIG[other] = null;
    }
    draw();
  });
  document.addEventListener('click', e => { if (e.target !== gear && !menu.contains(e.target)) menu.hidden = true; });
  document.querySelector('.tabs').addEventListener('click', () => { menu.hidden = true; });
})();

/* ---- レース中の仕込み ---- */
/* 1歩分の移動先を調整する。勝ちは必ず先着、負けは必ず最後 */
function rigMove(l, np, dt) {
  const { win, lose } = R.rig;
  if (!win && !lose) return np;
  const others = R.lanes.filter(o => o !== l && !o.rank);
  if (l === win) {
    l.fall = 0; l.fallType = ''; l.slow = 0;
    const front = Math.max(0, ...others.map(o => o.p));
    if (l.p > 0.55 && l.p < front + 0.02) {
      np += BASE * 1.1 * dt;
      if (!R.rigWinShown && l.p > 0.7) { R.rigWinShown = true; boost(l, 2.5, 1.5); cutin(l, '覚醒!!', label(l), 'chance'); }
    }
    return np;
  }
  if (win && !win.rank) np = Math.min(np, 0.99); // 勝ちの馬より先にはゴールさせない
  if (l === lose) {
    if (!R.rigBanana && l.p > 0.86) { R.rigBanana = true; rigSlip(l); cutin(l, 'バナナ!!', label(l), 'fall'); }
    if (others.length && np > 0.975) { // ほかの全頭がゴールするまで滑り続ける
      np = 0.975;
      if (l.fall <= 0) rigSlip(l);
    }
  }
  return np;
}
function rigSlip(l) {
  l.fall = 1.6; l.fallType = 'spin'; l.boost = 0; l.star = 0; l.rocket = 0;
  popup(l, '🍌ツルッ!!', '#fff59d'); fx('boom', l.p, l.d);
  R.bananas.push({ p: l.p + 0.001, d: l.d, owner: l, t: R.t + 999 });
}
