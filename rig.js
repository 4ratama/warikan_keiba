'use strict';
/* =========================================================
   隠しモード(ネタ用)。指定した人を1着/ビリにする。
   1レースだけ有効。仕込んだレースは結果に「実は仕込み?(笑)」と出し、精算には反映できない。
   ========================================================= */
const RIG = { win: null, lose: null };

(() => {
  const gear = document.createElement('button');
  gear.type = 'button'; gear.className = 'gear'; gear.textContent = '⚙'; gear.setAttribute('aria-label', 'その他');
  const menu = document.createElement('div');
  menu.className = 'gear-menu'; menu.hidden = true;
  document.body.append(gear, menu);
  /* ドラムロール。片方で選んだ人は、もう片方の一覧に出さない */
  const KEYS = [['win', 'W'], ['lose', 'L']];
  const ITEM_H = 40;
  const other = k => (k === 'win' ? 'lose' : 'win');
  const choices = k => [null, ...state.people.filter(p => p.id !== RIG[other(k)])]; // 先頭は指定なし
  const wheel = k => menu.querySelector(`.gm-wheel[data-k="${k}"]`);

  function fill(k) {
    const el = wheel(k), list = choices(k);
    el.innerHTML = list.map((p, i) => `<div class="gm-item" data-i="${i}">${p ? esc(p.name || '名無し') : '—'}</div>`).join('');
    el.scrollTop = Math.max(0, list.findIndex(p => p && p.id === RIG[k])) * ITEM_H;
    mark(k);
  }
  function mark(k) {
    const list = choices(k), at = Math.max(0, list.findIndex(p => p && p.id === RIG[k]));
    [...wheel(k).children].forEach((c, i) => c.classList.toggle('on', i === at));
  }
  function draw() {
    menu.innerHTML = KEYS.map(([k, label]) => `
      <div class="gm-col"><b>${label}</b><div class="gm-drum"><div class="gm-wheel" data-k="${k}" role="listbox" aria-label="${label}"></div></div></div>`).join('');
    KEYS.forEach(([k]) => {
      fill(k);
      wheel(k).addEventListener('scroll', () => {
        const list = choices(k);
        const p = list[clamp(Math.round(wheel(k).scrollTop / ITEM_H), 0, list.length - 1)];
        const id = p ? p.id : null;
        if (id === RIG[k]) return;
        RIG[k] = id;
        mark(k);
        fill(other(k));
      }, { passive: true });
    });
  }
  menu.addEventListener('click', e => {
    const it = e.target.closest('.gm-item');
    if (it) it.parentElement.scrollTo({ top: it.dataset.i * ITEM_H, behavior: 'smooth' });
  });
  gear.addEventListener('click', () => { menu.hidden = !menu.hidden; if (!menu.hidden) draw(); });
  document.addEventListener('pointerdown', e => { if (e.target !== gear && !menu.contains(e.target)) menu.hidden = true; });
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
