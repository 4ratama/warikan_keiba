'use strict';
/* =========================================================
   ド派手イベント: 竜巻 / 暴走 / 場外
   game.js の R / hit / boost / cutin などを利用します
   ========================================================= */
const AIR = { tornado: 2.6, homerun: 2.8 }; // 空を飛んでいる秒数
const isAir = l => l.fall > 0 && (l.fallType === 'tornado' || l.fallType === 'homerun');

/* 画面を揺らす + 描き文字 + 対応端末は振動 */
function impact(word, color) {
  if (!R || R.silent) return;
  SFX.boom();
  const cv = $('#raceCanvas'), box = $('#raceBox');
  if (cv) { cv.classList.remove('shake'); void cv.offsetWidth; cv.classList.add('shake'); }
  if (box && word) {
    const el = document.createElement('div');
    el.className = 'boom-word'; el.textContent = word; el.style.color = color || '#ffd60a';
    box.append(el);
    R.timers.push(setTimeout(() => el.remove(), 1300));
  }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate([80, 40, 160]);
}

/* 打ち上げる(スター中と仕込みの勝ち馬は無効)。成功したら true */
function launch(l, kind, text) {
  if (l.rank || isAir(l)) return false;
  hit(l, kind, AIR[kind], text);
  if (l.fallType !== kind) return false;
  l.fall = AIR[kind]; l.rage = 0; l.peak = false;
  return true;
}

/* 空中の姿勢(高さ・横揺れ・回転・コース外へのはみ出し) */
function airOf(l) {
  if (!isAir(l)) return null;
  const k = 1 - l.fall / AIR[l.fallType], s = Math.sin(k * Math.PI);
  return l.fallType === 'tornado'
    ? { k, h: s, sway: Math.sin(k * Math.PI * 9) * 16 * s, out: Math.sin(k * Math.PI * 9) * 30 * s, rot: k * Math.PI * 10, size: 1 }
    : { k, h: s * 1.9, sway: s * 30, out: s * 150, rot: k * Math.PI * 14, size: 1 - s * 0.35 };
}

/* 着地: 半分の確率でそのまま急加速(逆転のチャンス) */
function land(l) {
  const lucky = l !== R.rig.lose && Math.random() < 0.55;
  fx('boom', l.p, l.d);
  impact('ドスン!!', '#fff');
  if (lucky) { boost(l, 2.4, 2.0); popup(l, '🔥その勢いで爆走!!', '#ffd60a'); }
  else l.slow = 1.0;
}

/* ---- 3つのイベント ---- */
function runners() { return ordered().filter(l => !l.rank && !isAir(l)); }
const EVENTS = {
  tornado() {
    const run = runners().filter(l => l !== R.rig.win);
    if (!run.length) return false;
    const tg = run[Math.floor(Math.random() * Math.ceil(run.length / 2))]; // 前の方を狙う
    R.twister = { p: tg.p + 0.035, d: tg.d, t: R.t, tg, got: new Set() };
    cutin(tg, '竜巻発生!!', `${label(tg)} の行く手に!`, 'last', true);
    impact('ゴォォォ', '#b9f6ff');
    return true;
  },
  rampage() {
    const run = runners().filter(l => l !== R.rig.lose && l.fall <= 0);
    if (run.length < 2) return false;
    const l = run[1 + Math.floor(Math.random() * (run.length - 1))]; // 先頭以外から
    l.rage = 3.6; l.rageHits = 0;
    cutin(l, '暴走!!', `${label(l)} が止まらない!!`, 'reverse', true);
    flash('#ff1744'); impact('ヒヒィーン!!', '#ff5252');
    return true;
  },
  homerun() {
    const run = runners().filter(l => l !== R.rig.win && l.star <= 0);
    if (!run.length) return false;
    const l = run[0];
    if (!launch(l, 'homerun', '場外!!')) return false;
    cutin(l, '場外ホームラン!!', `${label(l)} がぶっ飛んだ!`, 'blue', true);
    flash('#ffffff'); impact('ドガァッ!!', '#ffd60a');
    return true;
  },
};

/* step() から毎回呼ばれる */
function stepEvents(dt, leaderP) {
  if (!R.queue) { // 大技は毎回ではなく 0〜2個。まれに「虹レース」で全部起きる
    const r = Math.random();
    R.rainbow = r < 0.04;
    R.queue = shuffle(Object.keys(EVENTS)).slice(0, R.rainbow ? 3 : r < 0.24 ? 0 : r < 0.76 ? 1 : 2);
    const marks = R.queue.length === 3 ? [0.2, 0.42, 0.68] : shuffle([0.22, 0.44, 0.68]).slice(0, R.queue.length).sort();
    R.marks = marks.map(m => m + rand(-0.04, 0.05));
  }
  if (R.queue.length && leaderP >= R.marks[0] && leaderP < 0.86 && EVENTS[R.queue[0]]()) { R.queue.shift(); R.marks.shift(); }

  const tw = R.twister;
  if (tw) {
    if (!tw.got.has(tw.tg)) tw.d += (tw.tg.d - tw.d) * Math.min(1, dt * 3);
    else tw.d = clamp(tw.d + Math.sin(R.t * 4) * 60 * dt, R.IN, R.OUT);
    tw.p += BASE * 0.25 * dt;
    for (const l of R.lanes) {
      if (tw.got.has(l) || l.rank || Math.abs(l.p - tw.p) > 0.014 || Math.abs(l.d - tw.d) > 34) continue;
      tw.got.add(l);
      if (launch(l, 'tornado', '🌪️巻き上げられた!!')) impact('ぐるぐるぐる!!', '#b9f6ff');
    }
    if (R.t - tw.t > 4.5) R.twister = null;
  }

  for (const l of R.lanes) {
    if (l.rage > 0) {
      l.rage -= dt;
      const mid = (R.IN + R.OUT) / 2, amp = (R.OUT - R.IN) / 2;
      l.d = mid + Math.sin(R.t * 9 + l.idx) * amp; // コースを右へ左へ
      for (const o of R.lanes) { // ぶつかった馬を吹き飛ばす
        if (o === l || o.rank || o.fall > 0 || Math.abs(o.p - l.p) > 0.016 || Math.abs(o.d - l.d) > 26) continue;
        if (!l.rageHits) { if (launch(o, 'homerun', '💥はね飛ばされた!!')) { l.rageHits++; impact('ドガァッ!!'); flash('#ffffff'); } }
        else { hit(o, 'spin', 1.1, '💥激突!!'); if (o.fall > 0) { l.rageHits++; fx('boom', o.p, o.d); impact('バキッ!', '#ff8a80'); } }
      }
      if (l.rage <= 0 && !l.rank) { l.slow = 0.9; popup(l, '💦正気に戻った', '#b3e5fc'); }
    }
    if (isAir(l) && !l.peak && l.fall < AIR[l.fallType] / 2) {
      l.peak = true;
      if (l.fallType === 'homerun') impact('キラーン☆', '#fff59d');
    }
  }
}

/* 竜巻の絵(足元が原点) */
function drawTwister(c, s) {
  c.save(); c.scale(s, s); c.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const w = 6 + i * 3.4, y = -i * 7, x = Math.sin(R.t * 11 - i * 0.7) * (2 + i * 0.9);
    c.fillStyle = `rgba(105,112,140,${0.8 - i * 0.025})`; c.beginPath(); c.ellipse(x, y, w, 4 + i * 0.5, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2;
    const a = R.t * 16 + i * 1.3; c.beginPath(); c.ellipse(x, y, w, 4 + i * 0.5, 0, a, a + 2.4); c.stroke();
    c.strokeStyle = 'rgba(40,40,60,.6)'; c.beginPath(); c.ellipse(x, y, w * 0.8, 3 + i * 0.4, 0, a + 3, a + 4.6); c.stroke();
  }
  for (let k = 0; k < 6; k++) { // 巻き上がる砂
    const a = R.t * 9 + k, r = 16 + k * 6;
    c.fillStyle = '#c89356'; c.fillRect(Math.cos(a) * r, -k * 13 + Math.sin(a) * 6, 4, 4);
  }
  c.restore();
}
/* 暴走中の赤いオーラ(足元が原点) */
function drawRage(c, s) {
  c.save(); c.scale(s, s);
  const g = c.createRadialGradient(0, -18, 4, 0, -18, 42);
  g.addColorStop(0, 'rgba(255,40,0,.85)'); g.addColorStop(1, 'rgba(255,40,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, -18, 42 + Math.sin(R.t * 30) * 4, 0, 7); c.fill();
  c.font = `20px ${EMOJI}`; c.textAlign = 'center'; c.fillText('💢', 16, -42 + Math.sin(R.t * 20) * 3);
  c.restore();
}
