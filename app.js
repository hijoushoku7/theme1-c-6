// 報告の項目の色（タグ・入力パネル・ボタンで使う）
const palettes = {
  gray: { label: 'グレー', tag: ['#E8ECE5', '#3D463C'], bg: '#F3F5F0', border: '#C3CABE', fg: '#3D463C', accent: '#586257', off: '#E3E7DF', offFg: '#5E675C' },
  orange: { label: 'オレンジ', tag: ['#FDE3D2', '#8A3A0F'], bg: '#FDF3EC', border: '#E0A882', fg: '#8A3A0F', accent: '#C2571A', off: '#EFD9CB', offFg: '#8A5A3E' },
  blue: { label: '青', tag: ['#DCE8F7', '#1D4A80'], bg: '#EEF4FB', border: '#9DBBE0', fg: '#1D4A80', accent: '#2C5E9E', off: '#D6E2F1', offFg: '#3E5C82' },
  purple: { label: '紫', tag: ['#ECE4F4', '#54327A'], bg: '#F5F0F8', border: '#C9B6D8', fg: '#54327A', accent: '#76529A', off: '#E7DFED', offFg: '#6A5877' },
  green: { label: '緑', tag: ['#E3EEDF', '#1F4A27'], bg: '#EEF5EC', border: '#A9C9A2', fg: '#1F4A27', accent: '#2F6B3A', off: '#D9E7D5', offFg: '#4A6B4F' },
  pink: { label: 'ピンク', tag: ['#FBE1EA', '#8A1F4A'], bg: '#FCF0F4', border: '#E3A6BD', fg: '#8A1F4A', accent: '#B23A6B', off: '#F1D6E0', offFg: '#8A4F66' }
};
const paletteKeys = Object.keys(palettes);

const defaultMembers = [
  { no: '1001', name: '西' },
  { no: '1002', name: '田中' },
  { no: '1003', name: '佐藤' },
  { no: '1004', name: '山本' }
];
// detail: true の項目は、中身を書いてから報告する
const defaultCategories = [
  { id: 'none', name: '特になし', detail: false, color: 'gray' },
  { id: 'stock', name: '在庫', detail: true, color: 'orange', label: 'ないもの', question: '在庫：何がなくなりましたか？', placeholder: '例: 鶏肉、ビール、おしぼり', button: '在庫切れを報告' },
  { id: 'course', name: 'コース変更', detail: true, color: 'blue', label: '変更内容', question: 'コース変更：どう変わりましたか？', placeholder: '例: 18時 山田様 梅→松コース', button: 'コース変更を報告' },
  { id: 'other', name: 'その他', detail: true, color: 'purple', label: '内容', question: 'その他：報告内容を入力してください', placeholder: '報告したい内容', button: '内容を報告' }
];
const MAX_CATEGORIES = 8;

function load(key, valid, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (valid(saved)) return saved;
  } catch {}
  return fallback();
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const members = load('horenso-members',
  (v) => Array.isArray(v) && v.every((m) => m && /^\d{4}$/.test(m.no) && typeof m.name === 'string'),
  () => defaultMembers.map((m) => ({ ...m })));
const categories = load('horenso-categories',
  (v) => Array.isArray(v) && v.length > 0 && v.every((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.name && typeof c.detail === 'boolean' && palettes[c.color]),
  () => defaultCategories.map((c) => ({ ...c })));

// 名前を変えた項目や新しい項目は、文言を名前から作る
function catText(c) {
  return {
    label: c.label || '内容',
    question: c.question || c.name + '：内容を入力してください',
    placeholder: c.placeholder || '報告したい内容',
    button: c.button || c.name + 'を報告'
  };
}

const state = {
  num: '',
  detailCat: '', // 入力中の項目の id
  done: false,
  showUnreported: false,
  reports: [{ name: '西', category: '在庫', color: 'orange', label: 'ないもの', detail: '肉', memo: '', time: '15:02' }]
};
let timer = null;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function found() {
  return members.find((m) => m.no === state.num);
}
function currentCat() {
  return categories.find((c) => c.id === state.detailCat);
}

function report(cat, detail) {
  const m = found();
  if (!m) return;
  const d = new Date();
  const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const text = (detail || '').trim();
  state.reports.unshift({ name: m.name, category: cat.name, color: cat.color, label: catText(cat).label, detail: text, memo: $('memo').value.trim(), time });
  $('done-text').textContent = m.name + 'さん ・ ' + (text ? cat.name + '（' + text + '）' : cat.name);
  state.done = true;
  resetInput();
  clearTimeout(timer);
  timer = setTimeout(() => { state.done = false; render(); }, 3000);
  render();
}

function resetInput() {
  state.num = '';
  state.detailCat = '';
  $('staff-no').value = '';
  $('memo').value = '';
  $('detail-input').value = '';
}

function renderReports() {
  const list = $('reports');
  list.replaceChildren();
  for (const r of state.reports) {
    const [tagBg, tagFg] = (palettes[r.color] || palettes.gray).tag;
    const row = el('div', 'report');
    row.append(el('div', 'avatar', r.name.charAt(0)));
    const bubble = el('div', 'bubble');
    const head = el('div', 'bubble-head');
    const tag = el('span', 'tag', r.category);
    tag.style.background = tagBg;
    tag.style.color = tagFg;
    head.append(el('span', 'report-name', r.name), tag, el('span', 'report-time', r.time));
    bubble.append(head);
    if (r.detail) {
      const p = el('p', 'report-line');
      const label = el('span', 'detail-label', r.label || '内容');
      label.style.color = tagFg;
      p.append(label, el('span', 'detail-text', r.detail));
      bubble.append(p);
    }
    if (r.memo) bubble.append(el('p', 'report-line', r.memo));
    row.append(bubble);
    list.append(row);
  }
}

function renderUnreported() {
  const names = state.reports.map((r) => r.name);
  const unreported = members.filter((m) => !names.includes(m.name));
  $('unreported-count').textContent = unreported.length;
  $('unreported-btn').classList.toggle('on', state.showUnreported);
  $('unreported').hidden = !state.showUnreported;
  $('unreported-list').replaceChildren(...unreported.map((m) => el('span', 'chip', m.name)));
  $('unreported-list').hidden = unreported.length === 0;
  $('all-reported').hidden = unreported.length > 0;
}

// 報告画面の項目ボタン（いちばん上の項目は目立つボタン）
function renderCats() {
  $('cats').replaceChildren(...categories.map((c, i) => {
    const b = el('button', i === 0 ? 'cat primary' : 'cat', c.name);
    b.addEventListener('click', () => {
      if (c.detail) {
        state.detailCat = c.id;
        $('detail-input').value = '';
        render();
        $('detail-input').focus();
      } else {
        report(c);
      }
    });
    return b;
  }));
  const quick = categories.filter((c) => !c.detail).length;
  const detailNames = categories.filter((c) => c.detail).map((c) => c.name);
  $('cat-hint').textContent = quick === 0 ? '項目を選んで、中身を書いてから報告します'
    : '押すと報告完了です' + (detailNames.length ? '（' + detailNames.join('、') + 'は、中身を書いてから報告）' : '');
}

function renderDetail() {
  const c = currentCat();
  if (!c) return;
  const dc = palettes[c.color];
  const t = catText(c);
  const filled = $('detail-input').value.trim() !== '';
  const panel = $('detail-step');
  panel.style.background = dc.bg;
  panel.style.borderColor = dc.border;
  $('detail-question').textContent = t.question;
  $('detail-question').style.color = dc.fg;
  const input = $('detail-input');
  input.placeholder = t.placeholder;
  input.style.borderColor = dc.border;
  input.style.outlineColor = dc.accent;
  const btn = $('detail-submit');
  btn.textContent = t.button;
  btn.style.background = filled ? dc.accent : dc.off;
  btn.style.color = filled ? '#FFFFFF' : dc.offFg;
}

function render() {
  if (state.detailCat && !currentCat()) state.detailCat = ''; // 入力中の項目が設定で消された
  const m = found();
  $('step-input').hidden = state.done || !!m;
  $('step-choose').hidden = state.done || !m;
  $('step-done').hidden = !state.done;
  $('num-error').hidden = !(state.num.length === 4 && !m);
  $('found-name').textContent = m ? m.name : '';
  $('cat-step').hidden = !!state.detailCat;
  $('detail-step').hidden = !state.detailCat;
  renderDetail();
  renderUnreported();
  renderReports();
}

/* ===== 設定パネル ===== */

function showMsg(okId, errorId, text, isError) {
  $(okId).hidden = isError;
  $(errorId).hidden = !isError;
  if (isError) $(errorId).textContent = text;
  else $(okId).querySelector('.msg-text').textContent = text;
}
function hideMsg(okId, errorId) {
  $(okId).hidden = true;
  $(errorId).hidden = true;
}

// --- 社員 ---
let newMemberNo = ''; // さっき追加した人（一覧で目立たせる）

function renderMembers() {
  $('member-count').textContent = members.length + '人';
  $('member-list').replaceChildren(...members.map((m) => {
    const isNew = m.no === newMemberNo;
    const row = el('div', isNew ? 'member new' : 'member');
    row.append(el('span', 'member-no', m.no), el('span', 'member-name', m.name));
    if (isNew) row.append(el('span', 'new-badge', '追加'));
    return row;
  }));
}

$('member-number').addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
});
$('member-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const no = $('member-number').value;
  const name = $('member-name-input').value.trim();
  if (!/^\d{4}$/.test(no) || !name) return showMsg('member-ok', 'member-error', '社員番号は4桁、名前は必須です', true);
  if (members.some((m) => m.no === no)) return showMsg('member-ok', 'member-error', 'その社員番号はすでに登録されています', true);
  members.push({ no, name });
  const saved = save('horenso-members', members);
  newMemberNo = no;
  renderMembers();
  render(); // 未報告の人数を更新
  e.target.reset();
  showMsg('member-ok', 'member-error', name + 'さん（' + no + '）を登録しました' + (saved ? '' : '（ブラウザーに保存できなかったので、閉じると消えます）'), false);
  $('member-list').lastElementChild.scrollIntoView({ block: 'nearest' });
  $('member-number').focus(); // 続けて登録できるように
});

// --- 報告の項目 ---
let catUndo = null; // 削除・初期化の直前の状態（元に戻す用）

function changeCats(focusSelector) {
  const saved = save('horenso-categories', categories);
  renderCats();
  renderCatEditor();
  render();
  if (focusSelector) $('cat-list').querySelector(focusSelector)?.focus();
  if (!saved) showMsg('cat-ok', 'cat-error', 'ブラウザーに保存できませんでした（閉じると元に戻ります）', true);
}

function catMsg(text, undo) {
  showMsg('cat-ok', 'cat-error', text, false);
  $('cat-undo').hidden = !undo;
}

function renderCatEditor() {
  $('cat-count').textContent = categories.length + ' / ' + MAX_CATEGORIES;
  $('cat-list').replaceChildren(...categories.map((c, i) => {
    const p = palettes[c.color];
    const row = el('div', 'cat-row');
    row.dataset.id = c.id;
    const sel = (cls) => '[data-id="' + c.id + '"] .' + cls;

    const dot = el('button', 'color-dot');
    dot.type = 'button';
    dot.style.background = p.accent;
    dot.title = '押すと色が変わります';
    dot.setAttribute('aria-label', '「' + c.name + '」の色：' + p.label + '（押すと変わる）');
    dot.addEventListener('click', () => {
      c.color = paletteKeys[(paletteKeys.indexOf(c.color) + 1) % paletteKeys.length];
      changeCats(sel('color-dot'));
    });

    const name = el('input', 'cat-name');
    name.value = c.name;
    name.maxLength = 10;
    name.autocomplete = 'off';
    name.setAttribute('aria-label', (i + 1) + '番目の項目名');
    name.addEventListener('change', () => {
      const v = name.value.trim();
      if (!v || v === c.name) { name.value = c.name; return; }
      if (categories.some((o) => o !== c && o.name === v)) {
        name.value = c.name;
        return showMsg('cat-ok', 'cat-error', '「' + v + '」はすでにあります', true);
      }
      const old = c.name;
      c.name = v;
      delete c.question; // 文言に前の名前が入っているので、名前から作り直す
      delete c.button;
      changeCats();
      catMsg('「' + old + '」を「' + v + '」に変えました', false);
    });

    const up = el('button', 'mini-btn', '↑');
    up.type = 'button';
    up.disabled = i === 0;
    up.setAttribute('aria-label', '「' + c.name + '」を上へ');
    up.addEventListener('click', () => {
      [categories[i - 1], categories[i]] = [categories[i], categories[i - 1]];
      changeCats(i - 1 === 0 ? sel('down') : sel('up'));
    });
    up.classList.add('up');

    const down = el('button', 'mini-btn down', '↓');
    down.type = 'button';
    down.disabled = i === categories.length - 1;
    down.setAttribute('aria-label', '「' + c.name + '」を下へ');
    down.addEventListener('click', () => {
      [categories[i], categories[i + 1]] = [categories[i + 1], categories[i]];
      changeCats(i + 1 === categories.length - 1 ? sel('up') : sel('down'));
    });

    const del = el('button', 'mini-btn del', '削除');
    del.type = 'button';
    del.disabled = categories.length === 1;
    del.setAttribute('aria-label', '「' + c.name + '」を削除');
    del.addEventListener('click', () => {
      catUndo = categories.map((o) => ({ ...o }));
      categories.splice(i, 1);
      const next = categories[Math.min(i, categories.length - 1)];
      changeCats('[data-id="' + next.id + '"] .cat-name');
      catMsg('「' + c.name + '」を削除しました', true);
    });

    const opt = el('label', 'cat-opt');
    const check = el('input', 'detail-check');
    check.type = 'checkbox';
    check.checked = c.detail;
    check.addEventListener('change', () => {
      c.detail = check.checked;
      changeCats(sel('detail-check'));
    });
    opt.append(check, el('span', null, '内容を書いてから報告'));
    if (i === 0) opt.append(el('span', 'primary-note', '目立つ'));

    row.append(dot, name, up, down, del, opt);
    return row;
  }));
  $('cat-add-btn').disabled = categories.length >= MAX_CATEGORIES;
}

$('cat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('cat-name-input').value.trim();
  if (!name) return showMsg('cat-ok', 'cat-error', '項目名を入力してください', true);
  if (categories.length >= MAX_CATEGORIES) return showMsg('cat-ok', 'cat-error', '項目は' + MAX_CATEGORIES + 'つまでです', true);
  if (categories.some((c) => c.name === name)) return showMsg('cat-ok', 'cat-error', '「' + name + '」はすでにあります', true);
  const used = categories.map((c) => c.color);
  const color = paletteKeys.find((k) => !used.includes(k)) || paletteKeys[categories.length % paletteKeys.length];
  const id = 'c' + Date.now().toString(36);
  categories.push({ id, name, detail: $('cat-detail-input').checked, color });
  changeCats();
  $('cat-name-input').value = '';
  $('cat-list').lastElementChild.classList.add('new');
  $('cat-list').lastElementChild.scrollIntoView({ block: 'nearest' });
  catMsg('「' + name + '」を追加しました', false);
});
$('cat-undo').addEventListener('click', () => {
  if (!catUndo) return;
  categories.splice(0, categories.length, ...catUndo);
  catUndo = null;
  changeCats();
  catMsg('元に戻しました', false);
});
$('cat-reset').addEventListener('click', () => {
  catUndo = categories.map((c) => ({ ...c }));
  categories.splice(0, categories.length, ...defaultCategories.map((c) => ({ ...c })));
  changeCats();
  catMsg('最初の項目に戻しました', true);
});

// --- タブ ---
const tabs = [$('tab-members'), $('tab-cats')];
function selectTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next);
    next.focus();
  });
});

// --- 開く・閉じる（外側を押す・✕・Esc で閉じる） ---
function settingsOpen() {
  return !$('settings').hidden;
}
function openSettings() {
  $('settings').hidden = false;
  $('settings-backdrop').hidden = false;
  document.body.classList.add('sheet-open');
  $('settings-btn').setAttribute('aria-expanded', 'true');
  $('settings-close').focus();
}
function closeSettings() {
  if (!settingsOpen()) return;
  $('settings').hidden = true;
  $('settings-backdrop').hidden = true;
  document.body.classList.remove('sheet-open');
  $('settings-btn').setAttribute('aria-expanded', 'false');
  newMemberNo = '';
  catUndo = null;
  renderMembers();
  renderCatEditor();
  hideMsg('member-ok', 'member-error');
  hideMsg('cat-ok', 'cat-error');
  $('settings-btn').focus();
}
$('settings-btn').addEventListener('click', () => (settingsOpen() ? closeSettings() : openSettings()));
$('settings-close').addEventListener('click', closeSettings);
$('settings-backdrop').addEventListener('click', closeSettings);
document.addEventListener('keydown', (e) => {
  if (!settingsOpen()) return;
  if (e.key === 'Escape') {
    closeSettings();
  } else if (e.key === 'Tab') {
    // 開いている間は、フォーカスをパネルの中だけで回す
    const items = [...$('settings').querySelectorAll('button, input')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.offsetParent);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ===== 報告画面 ===== */

$('staff-no').addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
  state.num = e.target.value;
  render();
});
$('detail-input').addEventListener('input', renderDetail);
$('clear-num').addEventListener('click', () => { resetInput(); render(); });
$('detail-cancel').addEventListener('click', () => {
  state.detailCat = '';
  $('detail-input').value = '';
  render();
});
$('detail-submit').addEventListener('click', () => {
  const v = $('detail-input').value;
  const c = currentCat();
  if (v.trim() && c) report(c, v);
});
$('back-btn').addEventListener('click', () => { clearTimeout(timer); state.done = false; render(); });
$('unreported-btn').addEventListener('click', () => { state.showUnreported = !state.showUnreported; renderUnreported(); });

renderMembers();
renderCats();
renderCatEditor();
render();
