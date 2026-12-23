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
  /* スライダーの位置 0 = 指定なし、1〜 = メンバー */
  const KEYS = [['win', 'W'], ['lose', 'L']];
  const indexOf = k => state.people.findIndex(p => p.id === RIG[k]) + 1;

  function draw() {
    menu.innerHTML = KEYS.map(([k, label]) => `
      <label class="gm-row"><b>${label}</b><input type="range" min="0" max="${state.people.length}" step="1" data-k="${k}" aria-label="${label}"><output></output></label>`).join('');
    sync();
  }
  /* 入力欄は作り直さずに値と名前だけ更新する(ドラッグが切れないように) */
  function sync() {
    for (const [k] of KEYS) {
      const el = menu.querySelector(`input[data-k="${k}"]`), i = indexOf(k);
      el.value = i;
      const p = state.people[i - 1];
      el.nextElementSibling.textContent = p ? (p.name || '名無し') : '—';
    }
  }
  gear.addEventListener('click', () => { menu.hidden = !menu.hidden; if (!menu.hidden) draw(); });
  menu.addEventListener('input', e => {
    const k = e.target.dataset.k, other = k === 'win' ? 'lose' : 'win';
    const p = state.people[Number(e.target.value) - 1];
    RIG[k] = p ? p.id : null;
    if (RIG[other] === RIG[k]) RIG[other] = null;
    sync();
  });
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
