const defaultMembers = [
  { no: '1001', name: '西' },
  { no: '1002', name: '田中' },
  { no: '1003', name: '佐藤' },
  { no: '1004', name: '山本' }
];
function loadMembers() {
  try {
    const saved = JSON.parse(localStorage.getItem('horenso-members'));
    if (Array.isArray(saved) && saved.every((m) => m && /^\d{4}$/.test(m.no) && typeof m.name === 'string')) return saved;
  } catch {}
  return defaultMembers.map((m) => ({ ...m }));
}
const members = loadMembers();
const categories = ['特になし', '在庫', 'コース変更', 'その他'];
const tagColors = {
  '特になし': ['#E8ECE5', '#3D463C'],
  '在庫': ['#FDE3D2', '#8A3A0F'],
  'コース変更': ['#DCE8F7', '#1D4A80'],
  'その他': ['#ECE4F4', '#54327A']
};
const detailConf = {
  '在庫': { label: 'ないもの', question: '在庫：何がなくなりましたか？', placeholder: '例: 鶏肉、ビール、おしぼり', button: '在庫切れを報告', bg: '#FDF3EC', border: '#E0A882', fg: '#8A3A0F', accent: '#C2571A', off: '#EFD9CB', offFg: '#8A5A3E' },
  'コース変更': { label: '変更内容', question: 'コース変更：どう変わりましたか？', placeholder: '例: 18時 山田様 梅→松コース', button: 'コース変更を報告', bg: '#EEF4FB', border: '#9DBBE0', fg: '#1D4A80', accent: '#2C5E9E', off: '#D6E2F1', offFg: '#3E5C82' },
  'その他': { label: '内容', question: 'その他：報告内容を入力してください', placeholder: '報告したい内容', button: '内容を報告', bg: '#F5F0F8', border: '#C9B6D8', fg: '#54327A', accent: '#76529A', off: '#E7DFED', offFg: '#6A5877' }
};

const state = {
  num: '',
  detailCat: '',
  done: false,
  showUnreported: false,
  reports: [{ name: '西', category: '在庫', detail: '肉', memo: '', time: '15:02' }]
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

function renderMembers() {
  $('member-list').replaceChildren(...members.map((m) => {
    const row = el('div', 'member');
    row.append(el('span', 'member-no', m.no), el('span', 'member-name', m.name));
    return row;
  }));
}

function report(category, detail) {
  const m = found();
  if (!m) return;
  const d = new Date();
  const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const text = (detail || '').trim();
  state.reports.unshift({ name: m.name, category, detail: text, memo: $('memo').value.trim(), time });
  $('done-text').textContent = m.name + 'さん ・ ' + (text ? category + '（' + text + '）' : category);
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
    const [tagBg, tagFg] = tagColors[r.category] || tagColors['その他'];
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
      const label = el('span', 'detail-label', detailConf[r.category] ? detailConf[r.category].label : '内容');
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

function renderDetail() {
  const dc = detailConf[state.detailCat] || detailConf['在庫'];
  const filled = $('detail-input').value.trim() !== '';
  const panel = $('detail-step');
  panel.style.background = dc.bg;
  panel.style.borderColor = dc.border;
  $('detail-question').textContent = dc.question;
  $('detail-question').style.color = dc.fg;
  const input = $('detail-input');
  input.placeholder = dc.placeholder;
  input.style.borderColor = dc.border;
  input.style.outlineColor = dc.accent;
  const btn = $('detail-submit');
  btn.textContent = dc.button;
  btn.style.background = filled ? dc.accent : dc.off;
  btn.style.color = filled ? '#FFFFFF' : dc.offFg;
}

function render() {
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

// 初期化
renderMembers();

$('cats').append(...categories.map((c, i) => {
  const b = el('button', i === 0 ? 'cat primary' : 'cat', c);
  b.addEventListener('click', () => {
    if (detailConf[c]) {
      state.detailCat = c;
      $('detail-input').value = '';
      render();
      $('detail-input').focus();
    } else {
      report(c);
    }
  });
  return b;
}));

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
  if (v.trim() && state.detailCat) report(state.detailCat, v);
});
$('member-number').addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
});
$('member-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const no = $('member-number').value;
  const name = $('member-name-input').value.trim();
  const error = $('member-error');
  if (!/^\d{4}$/.test(no) || !name) {
    error.textContent = '社員番号は4桁、名前は必須です';
    error.hidden = false;
    return;
  }
  if (members.some((m) => m.no === no)) {
    error.textContent = 'その社員番号はすでに登録されています';
    error.hidden = false;
    return;
  }
  members.push({ no, name });
  let saved = true;
  try {
    localStorage.setItem('horenso-members', JSON.stringify(members));
  } catch {
    saved = false;
  }
  renderMembers();
  e.target.reset();
  error.textContent = saved ? '' : '登録しましたが、ブラウザーに保存できませんでした';
  error.hidden = saved;
});
$('back-btn').addEventListener('click', () => { clearTimeout(timer); state.done = false; render(); });
$('settings-btn').addEventListener('click', () => { $('settings').hidden = !$('settings').hidden; });
$('unreported-btn').addEventListener('click', () => { state.showUnreported = !state.showUnreported; renderUnreported(); });

render();
