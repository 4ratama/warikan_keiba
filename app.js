'use strict';
/* =========================================================
   共通
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const yen = n => '¥' + Math.round(n).toLocaleString('ja-JP');
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const normName = s => String(s).normalize('NFKC').trim().toLowerCase();
const STORE = 'warikan-keiba-v2';
const MAX_RACERS = 12;
const AVATAR = ['#ff5a79', '#2ec4b6', '#ffb020', '#7b6cff', '#ff8f5a', '#3a86ff', '#e056c1', '#06b26b', '#9b5de5', '#f15bb5', '#00a6d6', '#ef476f'];

let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && Array.isArray(s.people) && Array.isArray(s.items)) return { people: s.people, items: s.items, otoko: s.otoko || null, horses: s.horses || {} };
  } catch (e) { /* ignore */ }
  return { people: [], items: [], otoko: null, horses: {} };
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ } }
const person = id => state.people.find(p => p.id === id);
const personName = id => { const p = person(id); return p ? (p.name || '名無し') : '?'; };
const avColor = id => AVATAR[Math.max(0, state.people.findIndex(p => p.id === id)) % AVATAR.length];
const avatar = id => `<span class="av" style="--av:${avColor(id)}">${esc([...personName(id)][0] || '?')}</span>`;
const amountOf = it => Math.max(0, Math.round(Number(it.amount) || 0));

function normalize() {
  const ids = new Set(state.people.map(p => p.id));
  state.items.forEach(it => {
    it.targets = it.targets.filter(id => ids.has(id));
    if (!ids.has(it.payer)) it.payer = state.people[0]?.id || '';
  });
  const o = state.otoko;
  if (o) {
    const itemIds = new Set(state.items.map(i => i.id));
    o.itemIds = o.itemIds.filter(id => itemIds.has(id));
    if (!o.itemIds.length || o.ranking.some(r => !ids.has(r.pid))) state.otoko = null;
  }
}

/* 順位別の割合 → 金額(四捨五入) */
const otokoAmounts = (total, pcts) => pcts.map(p => Math.round(total * (Number(p) || 0) / 100));
const fullPcts = n => Array.from({ length: n }, (_, i) => (i === n - 1 ? 100 : 0));
function defaultPcts(n) {
  if (n < 2) return [100];
  const w = Array.from({ length: n }, (_, i) => (i + 1) ** 2);
  const sum = w.reduce((a, b) => a + b, 0);
  const p = w.map(x => Math.max(1, Math.round((x / sum) * 100)));
  p[n - 1] = 100 - p.slice(0, n - 1).reduce((a, b) => a + b, 0);
  return p;
}

/* =========================================================
   割り勘計算
   ========================================================= */
const itemLabel = (it, idx) => it.name || `支払い${idx + 1}`;
function compute() {
  const ids = state.people.map(p => p.id);
  const paid = {}, share = {}, otk = {}, lines = {}, paidLines = {};
  ids.forEach(id => { paid[id] = 0; share[id] = 0; otk[id] = 0; lines[id] = []; paidLines[id] = []; });
  const o = state.otoko;
  const otSet = new Set(o ? o.itemIds : []);
  let total = 0, otTotal = 0;
  const warnings = [];

  state.items.forEach((it, idx) => {
    const a = amountOf(it);
    if (!a || it.done) return; // 割り勘済みの支払いは精算対象外
    const label = itemLabel(it, idx);
    if (!(it.payer in paid)) { warnings.push(`「${label}」の払った人を選んでください`); return; }
    if (otSet.has(it.id)) { paid[it.payer] += a; paidLines[it.payer].push({ label, amt: a }); total += a; otTotal += a; return; }
    const t = it.targets.filter(id => id in share);
    if (!t.length) { warnings.push(`「${label}」の割り勘する人を選んでください`); return; }
    paid[it.payer] += a; paidLines[it.payer].push({ label, amt: a }); total += a;
    t.forEach(id => { share[id] += a / t.length; lines[id].push({ label, amt: a / t.length, n: t.length }); });
  });

  let otAmts = null;
  if (o) {
    otAmts = otokoAmounts(otTotal, o.pcts);
    o.ranking.forEach((r, i) => { otk[r.pid] += otAmts[i] || 0; lines[r.pid].push({ label: `🔥 漢気競馬 ${i + 1}着`, amt: otAmts[i] || 0, otoko: true }); });
  }
  const bal = {};
  ids.forEach(id => { bal[id] = Math.round(paid[id] - share[id] - otk[id]); });
  // 四捨五入で生じた数円のズレは、差額が最も大きい人で調整
  const diff = ids.reduce((s, id) => s + bal[id], 0);
  if (diff && ids.length) {
    const big = ids.reduce((a, b) => (Math.abs(bal[b]) > Math.abs(bal[a]) ? b : a));
    bal[big] -= diff;
  }
  return { ids, paid, share, otk, bal, lines, paidLines, total, otTotal, otAmts, warnings };
}

function settle(bal) {
  const cr = [], db = [];
  Object.entries(bal).forEach(([id, b]) => { if (b > 0) cr.push({ id, a: b }); else if (b < 0) db.push({ id, a: -b }); });
  cr.sort((x, y) => y.a - x.a); db.sort((x, y) => y.a - x.a);
  const tx = [];
  let i = 0, j = 0;
  while (i < db.length && j < cr.length) {
    const m = Math.min(db[i].a, cr[j].a);
    if (m > 0) tx.push({ from: db[i].id, to: cr[j].id, amount: m });
    db[i].a -= m; cr[j].a -= m;
    if (!db[i].a) i++;
    if (!cr[j].a) j++;
  }
  return tx;
}

/* =========================================================
   タブ
   ========================================================= */
let tab = state.people.length ? (state.items.length ? 'list' : 'pay') : 'members';
function setTab(t) {
  document.body.dataset.tab = t;
  if (t === 'list') requestAnimationFrame(() => setupPayPosition());
  tab = t;
  $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + t; });
  renderAll();
  window.scrollTo({ top: 0 });
}
$('.tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.tab); });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) setTab(g.dataset.go); });

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}

/* =========================================================
   描画
   ========================================================= */
function renderAll() {
  normalize();
  renderMembers();
  renderPayForm();
  renderItems();
  renderList();
  updateBadges();
  save();
}
function updateBadges() {
  $('#peopleCount').textContent = state.people.length ? `${state.people.length}人` : '';
  const s = state.items.filter(i => !i.done).reduce((a, i) => a + amountOf(i), 0);
  $('#itemsSum').textContent = state.items.length ? `未精算 ${yen(s)}` : '';
}
const emptyMembers = '<div class="empty">👥 先にメンバーを登録してください<br><button type="button" class="btn-soft" data-go="members">メンバー登録へ</button></div>';

/* ---- メンバー ---- */
function renderMembers() {
  $('#people').innerHTML = state.people.map(p => `
    <li class="row">${avatar(p.id)}<input class="row-in m-name" data-pid="${p.id}" value="${esc(p.name)}" maxlength="12" aria-label="名前"><button type="button" class="icon-btn" data-del-person="${p.id}" aria-label="削除">✕</button></li>`).join('');
}

/* ---- 支払い登録フォーム ---- */
let draft = { name: '', payer: '', amount: '', targets: null };
function renderPayForm() {
  const box = $('#payForm');
  if (!state.people.length) { box.innerHTML = emptyMembers; return; }
  const ids = state.people.map(p => p.id);
  if (!ids.includes(draft.payer)) draft.payer = ids[0];
  if (!draft.targets) draft.targets = [...ids];
  draft.targets = draft.targets.filter(id => ids.includes(id));
  box.innerHTML = `
    <div class="fields">
      <label class="field wide"><span>内容</span><input id="dName" placeholder="例: 居酒屋" maxlength="24" value="${esc(draft.name)}"></label>
      <label class="field"><span>払った人</span><select id="dPayer">${state.people.map(p => `<option value="${p.id}" ${p.id === draft.payer ? 'selected' : ''}>${esc(p.name || '名無し')}</option>`).join('')}</select></label>
      <label class="field"><span>金額</span><div class="yen-in"><b>¥</b><input id="dAmount" type="number" inputmode="numeric" min="0" step="1" placeholder="0" value="${esc(draft.amount)}"></div></label>
    </div>
    <div class="tg-head"><span>割り勘する人</span><button type="button" class="link-sm" id="dAll">${draft.targets.length === ids.length ? '全解除' : '全員'}</button></div>
    <div class="targets" id="dTargets">${state.people.map(p => `<label class="tg"><input type="checkbox" value="${p.id}" ${draft.targets.includes(p.id) ? 'checked' : ''}>${esc(p.name || '名無し')}</label>`).join('')}</div>
    <p class="form-err" id="dErr"></p>
    <button type="submit" class="btn-main">＋ 支払いを登録</button>`;
}

/* ---- 登録済みの支払い(タップで詳細 → 編集/割り勘済み/削除)---- */
const openItems = new Set(), editItems = new Set();
function itemSub(it) {
  if (it.done) return '<span class="done-tag">✓ 割り勘済み</span>';
  const isOt = state.otoko && state.otoko.itemIds.includes(it.id);
  const n = it.targets.length;
  return `${esc(personName(it.payer))}が立替 ・ ${isOt ? '<span class="otoko-tag">🔥漢気</span>' : n ? `${n}人で割り勘` : '<span class="warn">対象なし</span>'}`;
}
const perText = it => (it.targets.length ? yen(amountOf(it) / it.targets.length) : '—');
function itemView(it) {
  return `
    <div class="kv"><span>払った人</span><b>${esc(personName(it.payer))}</b></div>
    <div class="kv"><span>割り勘する人</span><b>${it.targets.length ? it.targets.map(id => esc(personName(id))).join('・') : '<span class="warn">未選択</span>'}</b></div>
    <div class="kv"><span>1人あたり</span><b>${perText(it)}</b></div>
    <div class="acts">
      <button type="button" class="act act-edit">✏️ 編集</button>
      <button type="button" class="act act-done ${it.done ? 'on' : ''}">${it.done ? '↩ 未精算に戻す' : '✓ 割り勘済み'}</button>
      <button type="button" class="act act-del">🗑 削除</button>
    </div>`;
}
function itemEdit(it) {
  return `
    <div class="fields">
      <label class="field wide"><span>内容</span><input class="i-name" value="${esc(it.name)}" maxlength="24" placeholder="例: 居酒屋"></label>
      <label class="field"><span>払った人</span><select class="i-payer">${state.people.map(p => `<option value="${p.id}" ${p.id === it.payer ? 'selected' : ''}>${esc(p.name || '名無し')}</option>`).join('')}</select></label>
      <label class="field"><span>金額</span><div class="yen-in"><b>¥</b><input class="i-amount" type="number" inputmode="numeric" min="0" step="1" value="${esc(it.amount)}"></div></label>
    </div>
    <div class="tg-head"><span>割り勘する人</span><button type="button" class="link-sm i-all">${it.targets.length === state.people.length ? '全解除' : '全員'}</button></div>
    <div class="targets">${state.people.map(p => `<label class="tg"><input type="checkbox" class="i-target" value="${p.id}" ${it.targets.includes(p.id) ? 'checked' : ''}>${esc(p.name || '名無し')}</label>`).join('')}</div>
    <button type="button" class="btn-main small act-save">編集を完了</button>`;
}
function itemLi(it, idx) {
  const editing = editItems.has(it.id);
  return `
    <li class="acc ${openItems.has(it.id) ? 'open' : ''} ${it.done ? 'is-done' : ''} ${editing ? 'editing' : ''}" data-iid="${it.id}">
      <button type="button" class="acc-h" data-toggle-item>
        <span class="acc-t"><b class="it-name">${esc(itemLabel(it, idx))}</b><small class="it-sub">${itemSub(it)}</small></span>
        <span class="acc-amt it-amt">${yen(amountOf(it))}</span><span class="chev">›</span>
      </button>
      <div class="slide"><div><div class="acc-body">${editing ? itemEdit(it) : itemView(it)}</div></div></div>
    </li>`;
}
function renderItems() {
  const ul = $('#items');
  if (!state.items.length) { ul.innerHTML = '<li class="empty">まだ支払いはありません</li>'; return; }
  ul.innerHTML = state.items.map(itemLi).join('');
}
function rerenderItem(it) {
  const li = $(`.acc[data-iid="${it.id}"]`); if (!li) return;
  li.outerHTML = itemLi(it, state.items.indexOf(it));
}
function refreshItemHead(it) {
  const li = $(`.acc[data-iid="${it.id}"]`); if (!li) return;
  $('.it-name', li).textContent = itemLabel(it, state.items.indexOf(it));
  $('.it-sub', li).innerHTML = itemSub(it);
  $('.it-amt', li).textContent = yen(amountOf(it));
  const all = $('.i-all', li); if (all) all.textContent = it.targets.length === state.people.length ? '全解除' : '全員';
}

/* ---- 支払い一覧(結果)---- */
/* 1件ずつ大きく見せる。横スワイプか矢印で次へ */
let payAt = 0;
function payCards(tx) {
  payAt = Math.min(payAt, tx.length - 1);
  const who = id => `<div class="pc-who">${avatar(id)}<b>${esc(personName(id))}</b></div>`;
  return `<div class="pay-one">
    <div class="pc-track">${tx.map(t => `<div class="pc">${who(t.from)}<div class="pc-arr">▼ 払う</div>${who(t.to)}<div class="pc-amt">${yen(t.amount)}</div></div>`).join('')}</div>
    ${tx.length > 1 ? `<div class="pc-nav"><button type="button" data-pc="-1" aria-label="前へ">◀</button><span class="pc-count">${payAt + 1} / ${tx.length}</span><button type="button" data-pc="1" aria-label="次へ">▶</button></div>` : ''}
  </div>`;
}
function setupPayPosition() { const tr = $('.pc-track'); if (tr) tr.scrollLeft = payAt * tr.clientWidth; }
function setupPayCards() {
  const tr = $('.pc-track'); if (!tr) return;
  tr.scrollLeft = payAt * tr.clientWidth;
  tr.addEventListener('scroll', () => {
    if (!tr.clientWidth) return;
    payAt = Math.round(tr.scrollLeft / tr.clientWidth);
    const c = $('.pc-count'); if (c) c.textContent = `${payAt + 1} / ${tr.children.length}`;
  }, { passive: true });
}
$('#transfers').addEventListener('click', e => {
  const b = e.target.closest('[data-pc]'); if (!b) return;
  const tr = $('.pc-track'), n = tr.children.length;
  tr.scrollTo({ left: ((payAt + Number(b.dataset.pc) + n) % n) * tr.clientWidth, behavior: 'smooth' });
});
$('#listSeg').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return;
  $('#view-list').dataset.mode = b.dataset.mode;
  $$('#listSeg button').forEach(x => x.classList.toggle('on', x === b));
  setupPayCards();
});
const openMembers = new Set();
function renderList() {
  const r = compute();
  const o = state.otoko;
  $('#otokoNotice').innerHTML = o ? `
    <div class="otoko-note">
      <div class="on-h">🔥 漢気競馬 <small>${o.mode === 'full' ? '完全な漢' : 'ちょっと漢'} ・ ${yen(r.otTotal)}</small><button type="button" id="clearOtoko">解除</button></div>
      <div class="on-rank">${o.ranking.map((x, i) => `<span>${i + 1}着 ${esc(personName(x.pid))} ${yen(r.otAmts[i])}</span>`).join('')}</div>
    </div>` : '';
  $('#listTotal').textContent = r.total ? `総額 ${yen(r.total)}` : '';
  const warn = r.warnings.length ? `<div class="warn-box">${r.warnings.map(esc).join('<br>')}</div>` : '';

  if (!state.people.length) { $('#transfers').innerHTML = emptyMembers; $('#memberTotals').innerHTML = ''; $('#memberSheet').hidden = true; return; }
  if (!r.total) {
    $('#transfers').innerHTML = warn + '<div class="empty">🧾 支払いを登録すると結果が表示されます<br><button type="button" class="btn-soft" data-go="pay">支払いを登録</button></div>';
    $('#memberSheet').hidden = true; return;
  }
  $('#memberSheet').hidden = false;
  const tx = settle(r.bal);
  $('#transfers').innerHTML = warn + (tx.length ? payCards(tx) + `<ul class="list tx-all">${tx.map(t => `
    <li class="row tx">${avatar(t.from)}<span class="nm">${esc(personName(t.from))}</span><span class="tx-arr">→</span>${avatar(t.to)}<span class="nm">${esc(personName(t.to))}</span><b class="tx-amt">${yen(t.amount)}</b></li>`).join('')}</ul>`
    : '<div class="empty">🎉 精算の必要はありません</div>');
  setupPayCards();

  $('#memberTotals').innerHTML = r.ids.map(id => {
    const burden = Math.round(r.share[id] + r.otk[id]);
    const b = r.bal[id];
    const mine = tx.filter(t => t.from === id || t.to === id);
    return `
    <li class="acc ${openMembers.has(id) ? 'open' : ''}" data-mid="${id}">
      <button type="button" class="acc-h" data-toggle-member>
        ${avatar(id)}<span class="acc-t"><b>${esc(personName(id))}</b><small>${b > 0 ? `<span class="pos">${yen(b)} 受け取る</span>` : b < 0 ? `<span class="neg">${yen(-b)} 支払う</span>` : '精算なし'}</small></span>
        <span class="acc-amt">${yen(burden)}</span><span class="chev">›</span>
      </button>
      <div class="slide"><div><div class="acc-body detail">
        <div class="d-t">負担の内訳</div>
        ${r.lines[id].length ? r.lines[id].map(l => `<div class="d-row"><span>${esc(l.label)}${l.n ? ` <small>(${l.n}人で割り勘)</small>` : ''}</span><span>${yen(l.amt)}</span></div>`).join('') : '<div class="d-row"><span>なし</span><span>¥0</span></div>'}
        <div class="d-row sum"><span>負担合計</span><span>${yen(burden)}</span></div>
        ${r.paidLines[id].length ? `<div class="d-t">立て替えた支払い</div>${r.paidLines[id].map(l => `<div class="d-row"><span>${esc(l.label)}</span><span>${yen(l.amt)}</span></div>`).join('')}
          <div class="d-row sum"><span>立替合計</span><span>${yen(r.paid[id])}</span></div>` : ''}
        ${mine.length ? `<div class="d-t">精算</div>${mine.map(t => t.from === id
          ? `<div class="d-row"><span>→ ${esc(personName(t.to))} さんに払う</span><span class="neg">${yen(t.amount)}</span></div>`
          : `<div class="d-row"><span>← ${esc(personName(t.from))} さんから受け取る</span><span class="pos">${yen(t.amount)}</span></div>`).join('')}` : ''}
      </div></div></div>
    </li>`;
  }).join('');
}

/* =========================================================
   イベント
   ========================================================= */
// メンバー
$('#personForm').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('#personName');
  const name = inp.value.trim();
  if (!name) { inp.focus(); return; }
  const p = { id: uid(), name };
  state.people.push(p);
  state.items.forEach(it => { if (!it.payer) it.payer = p.id; it.targets.push(p.id); });
  if (draft.targets) draft.targets.push(p.id);
  inp.value = '';
  renderAll();
  inp.focus();
});
$('#people').addEventListener('input', e => {
  const p = person(e.target.dataset.pid);
  if (!p) return;
  p.name = e.target.value;
  renderPayForm(); renderItems(); renderList(); save();
});
$('#people').addEventListener('click', e => {
  const id = e.target.closest('[data-del-person]')?.dataset.delPerson;
  if (!id) return;
  const name = personName(id);
  state.people = state.people.filter(p => p.id !== id);
  delete state.horses[id];
  renderAll();
  toast(`${name} さんを削除しました`);
});

// 支払い登録フォーム
$('#payForm').addEventListener('input', e => {
  if (e.target.id === 'dName') draft.name = e.target.value;
  else if (e.target.id === 'dAmount') draft.amount = e.target.value;
});
$('#payForm').addEventListener('change', e => {
  if (e.target.id === 'dPayer') draft.payer = e.target.value;
  else if (e.target.closest('#dTargets')) {
    draft.targets = $$('#dTargets input:checked').map(x => x.value);
    $('#dAll').textContent = draft.targets.length === state.people.length ? '全解除' : '全員';
  }
});
$('#payForm').addEventListener('click', e => {
  if (e.target.id !== 'dAll') return;
  draft.targets = draft.targets.length === state.people.length ? [] : state.people.map(p => p.id);
  renderPayForm();
});
$('#payForm').addEventListener('submit', e => {
  e.preventDefault();
  const a = Math.round(Number(draft.amount) || 0);
  const err = a <= 0 ? '金額を入力してください' : !draft.targets.length ? '割り勘する人を選んでください' : '';
  $('#dErr').textContent = err;
  if (err) return;
  state.items.push({ id: uid(), name: draft.name.trim(), payer: draft.payer, amount: String(a), targets: [...draft.targets] });
  draft = { name: '', payer: draft.payer, amount: '', targets: state.people.map(p => p.id) };
  renderAll();
  toast('支払いを登録しました');
  $('#dName')?.focus();
});

// 登録済みの支払い(アコーディオン)
const itemOf = el => { const li = el.closest('.acc'); return li && state.items.find(i => i.id === li.dataset.iid); };
$('#items').addEventListener('click', e => {
  const it = itemOf(e.target); if (!it) return;
  const li = e.target.closest('.acc');
  if (e.target.closest('[data-toggle-item]')) {
    li.classList.toggle('open');
    if (li.classList.contains('open')) openItems.add(it.id);
    else { openItems.delete(it.id); if (editItems.delete(it.id)) setTimeout(() => rerenderItem(it), 300); }
  } else if (e.target.closest('.act-edit')) {
    editItems.add(it.id); rerenderItem(it);
    $(`.acc[data-iid="${it.id}"] .i-name`)?.focus();
  } else if (e.target.closest('.act-save')) {
    editItems.delete(it.id); rerenderItem(it); toast('保存しました');
  } else if (e.target.closest('.act-done')) {
    it.done = !it.done;
    if (it.done && state.otoko) state.otoko.itemIds = state.otoko.itemIds.filter(x => x !== it.id);
    rerenderItem(it); renderList(); updateBadges(); save();
    toast(it.done ? '割り勘済みにしました(精算から除外)' : '未精算に戻しました');
  } else if (e.target.closest('.act-del')) {
    const b = e.target.closest('.act-del');
    if (!b.classList.contains('confirm')) { // 誤操作防止:2回押しで削除
      b.classList.add('confirm'); b.textContent = 'もう一度押すと削除';
      setTimeout(() => { if (b.isConnected) { b.classList.remove('confirm'); b.textContent = '🗑 削除'; } }, 3000);
      return;
    }
    state.items = state.items.filter(x => x !== it); openItems.delete(it.id); editItems.delete(it.id);
    renderAll(); toast('支払いを削除しました');
  } else if (e.target.closest('.i-all')) {
    it.targets = it.targets.length === state.people.length ? [] : state.people.map(p => p.id);
    $$('.i-target', li).forEach(c => { c.checked = it.targets.includes(c.value); });
    refreshItemHead(it); renderList(); updateBadges(); save();
  }
});
$('#items').addEventListener('input', e => {
  const it = itemOf(e.target); if (!it) return;
  if (e.target.classList.contains('i-name')) it.name = e.target.value;
  else if (e.target.classList.contains('i-amount')) it.amount = e.target.value;
  else return;
  refreshItemHead(it); renderList(); updateBadges(); save();
});
$('#items').addEventListener('change', e => {
  const it = itemOf(e.target); if (!it) return;
  if (e.target.classList.contains('i-payer')) it.payer = e.target.value;
  else if (e.target.classList.contains('i-target')) {
    const on = new Set($$('.i-target:checked', e.target.closest('.acc')).map(c => c.value));
    it.targets = state.people.map(p => p.id).filter(id => on.has(id));
  } else return;
  refreshItemHead(it); renderList(); save();
});

// 結果(メンバー別)
$('#memberTotals').addEventListener('click', e => {
  const h = e.target.closest('[data-toggle-member]'); if (!h) return;
  const li = h.closest('.acc');
  li.classList.toggle('open');
  li.classList.contains('open') ? openMembers.add(li.dataset.mid) : openMembers.delete(li.dataset.mid);
});
document.addEventListener('click', e => { if (e.target.id === 'clearOtoko') { state.otoko = null; renderAll(); } });
$('#resetAll').addEventListener('click', () => {
  if (!confirm('メンバー・支払い・漢気結果をすべて消去しますか?')) return;
  state = { people: [], items: [], otoko: null, horses: {} };
  draft = { name: '', payer: '', amount: '', targets: null };
  setTab('members');
});

setTab(tab);
