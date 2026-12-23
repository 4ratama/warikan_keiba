'use strict';
/* =========================================================
   盛り上げ演出: 信頼度カラー / ボタンを押せ! / 復活 / タメ / 群予告
   ========================================================= */
/* 色が上がるほど強い(青 < 赤 < 金 < 虹)。当たり具合を色で覚えられるようにする */
const TIERS = {
  blue: { mul: 1.4, sec: 2.0, word: '青' },
  red: { mul: 1.75, sec: 2.6, word: '赤!' },
  gold: { mul: 2.2, sec: 3.2, word: '金!! 大逆転濃厚!' },
  rainbow: { mul: 2.6, sec: 4.0, word: '虹!!! 超激アツ!!!' },
};
function rollTier(table) {
  let x = Math.random() * Object.values(table).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(table)) { x -= v; if (x <= 0) return k; }
  return Object.keys(table)[0];
}
function chance(l, title, tier) {
  tier = tier || rollTier(R.rainbow ? { gold: 1, rainbow: 1 } : { blue: 45, red: 33, gold: 19, rainbow: 3 });
  const t = TIERS[tier];
  boost(l, t.sec, t.mul);
  if (tier === 'rainbow') l.star = t.sec;
  cutin(l, title, `${t.word} ${label(l)}`, `t-${tier}`);
  popup(l, `🔥${title}`, '#ffab40');
  if (tier === 'gold' || tier === 'rainbow') impact('激アツ!!', tier === 'gold' ? '#ffd60a' : '#ff8cf0');
}

function overlay(cls, html) {
  const box = $('#raceBox'); if (!box) return null;
  const el = document.createElement('div');
  el.className = cls; el.innerHTML = html; box.append(el);
  return el;
}
function later(ms, fn) {
  const race = R;
  R.timers.push(setTimeout(() => { if (R === race) fn(); }, ms));
}
const lastRunner = except => ordered().filter(l => !l.rank && !isAir(l) && l !== except).pop();

/* ---- ボタンを押せ!(最下位の人が押す) ---- */
function pushButton(l) {
  R.paused = true;
  const el = overlay('push-ov', `<p>${esc(l.name)} さん、逆転のチャンス!</p><button type="button" class="push-btn">押せ!</button><i class="push-bar"></i>`);
  if (!el) { R.paused = false; return; }
  SFX.whoosh('red');
  let done = false;
  const go = () => {
    if (done || !R || R.silent) return;
    done = true;
    SFX.press();
    const tier = Math.random() < 0.25 && !R.rainbow ? null : rollTier(R.rainbow ? { gold: 1, rainbow: 2 } : { blue: 40, red: 35, gold: 21, rainbow: 4 });
    el.classList.add('hit', tier || 'miss');
    el.querySelector('.push-btn').textContent = tier ? TIERS[tier].word.split(' ')[0] : 'スカ…';
    later(800, () => {
      el.remove(); R.paused = false;
      if (tier) chance(l, '覚醒!!', tier);
      else { SFX.miss(); popup(l, '💦不発…', '#b3e5fc'); }
    });
  };
  el.querySelector('.push-btn').addEventListener('click', go);
  later(5000, go); // 押されなければ自動
}

/* ---- 復活演出: 「完」と見せかけて画面が割れる ---- */
function revival(l) {
  R.paused = true;
  const el = overlay('end-ov', '<b>完</b>');
  if (!el) { R.paused = false; return; }
  SFX.miss();
  later(1500, () => {
    el.classList.add('crack'); el.innerHTML = '<b>まだだァ!!</b>';
    SFX.shatter(); impact('', '#fff'); flash('#ffffff');
    later(900, () => { el.remove(); R.paused = false; chance(l, '復活!!', Math.random() < 0.2 ? 'rainbow' : 'gold'); });
  });
}

/* ---- 群予告: 馬の大群が横切る ---- */
function herd() {
  const imgs = Array.from({ length: 16 }, (_, i) => {
    const l = R.lanes[i % R.lanes.length];
    return `<img src="${l.img}" alt="" style="top:${(8 + Math.random() * 72).toFixed(0)}%;animation-delay:${(Math.random() * 0.9).toFixed(2)}s">`;
  }).join('');
  const el = overlay('herd-ov', `${imgs}<b>大波乱の予感…</b>`);
  if (!el) return;
  SFX.herd();
  later(3200, () => el.remove());
}

/* step() から呼ぶ */
function stepHype(leaderP) {
  if (R.silent) return; // 「結果へ」で飛ばした時は演出なし
  if (!R.hype) R.hype = { herd: R.rainbow || Math.random() < 0.15, push: rand(0.55, 0.66), rev: Math.random() < (R.rainbow ? 1 : 0.22) ? rand(0.74, 0.8) : 0, tame: false };
  const h = R.hype;
  if (h.herd && R.t > 1.2) { h.herd = false; herd(); }
  const quiet = R.t - R.lastBig > 1.8;
  if (h.push && leaderP >= h.push && leaderP < 0.85 && (quiet || leaderP > h.push + 0.08)) {
    h.push = 0;
    const l = lastRunner(R.rig.win);
    if (l) pushButton(l);
  } else if (h.rev && leaderP >= h.rev && leaderP < 0.89 && (quiet || leaderP > h.rev + 0.05) && !R.paused) {
    h.rev = 0;
    const l = lastRunner(R.rig.lose);
    if (l && !R.finished.length) revival(l);
  }
  // タメ: ゴール直前がハナ差(僅差)のときだけ、暗くして心音
  const top2 = ordered();
  if (!h.tame && leaderP >= 0.93 && leaderP < 0.98 && top2[0].p - top2[1].p < 0.008 && !R.finished.length && !R.paused) {
    h.tame = true; R.tame = 2.4; R.beat = 0;
    $('#raceBox')?.classList.add('tame');
  }
}
/* raceLoop から呼ぶ。戻り値はレースの進む速さの倍率 */
function tameRate(dt) {
  if (!(R.tame > 0)) return 1;
  R.tame -= dt; R.beat -= dt;
  if (R.beat <= 0) { R.beat = 0.6; SFX.heart(); }
  if (R.tame <= 0 || R.finished.length) {
    R.tame = 0; $('#raceBox')?.classList.remove('tame');
    flash('#ffd60a'); impact('決着!!'); SFX.boom();
  }
  return 0.22;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.mute');
  if (b) b.textContent = SFX.toggle() ? '🔇' : '🔊';
});
