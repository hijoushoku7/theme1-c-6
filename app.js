// 報告の項目の色の名前。色そのものは style.css と themes.css の [data-color] で決める
const palettes = { gray: 'グレー', orange: 'オレンジ', yellow: '黄色', green: '緑', sky: '水色', blue: '青', purple: '紫', pink: 'ピンク' };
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
  { id: 'stock', name: '在庫', detail: true, color: 'orange', label: '商品名', question: '在庫：商品名と残り個数を入力してください', placeholder: '例: 鶏肉', button: '在庫数を報告' },
  { id: 'course', name: 'コース変更', detail: true, color: 'blue', label: '変更内容', question: 'コース変更：どう変わりましたか？', placeholder: '例: 18時 山田様 梅→松コース', button: 'コース変更を報告' },
  { id: 'other', name: 'その他', detail: true, color: 'purple', label: '内容', question: 'その他：報告内容を入力してください', placeholder: '報告したい内容', button: '内容を報告' }
];
const MAX_CATEGORIES = 8;

// 項目ボタンの絵と説明（themes.css の見た目でだけ出す）。店で足した項目は「その他」の絵にする
const catIcons = {
  none: 'M10 25l10 10 19-22',
  stock: 'M20 4h8v9l5 7v22a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2V20l5-7zM15 25h18M15 35h18',
  course: 'M6 16h33l-8-9M42 32H9l8 9',
  other: 'M6 9h36v24H24L14 42v-9H6zM15 18h18M15 25h11'
};
const catSubs = { none: '今日は報告することがない', stock: 'なくなった物', course: 'お客様のコースが変わった', other: '忘れ物、機械の調子など' };

function catIcon(c) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', 'cat-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', catIcons[c.id] || catIcons[c.detail ? 'other' : 'none']);
  svg.append(path);
  return svg;
}

// 入力欄の上に出す「よく使う言葉」のボタン（項目の id ごと）
const quickPicks = {
  stock: ['鶏肉', 'ビール', 'おしぼり', 'タレ', 'ご飯'],
  other: ['お客様の忘れ物', '機械の調子が悪い', '予約の電話', 'お客様からの声']
};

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
  (v) => Array.isArray(v) && v.every((m) => m && /^\d+$/.test(m.no) && typeof m.name === 'string'),
  () => defaultMembers.map((m) => ({ ...m })));
const categories = load('horenso-categories',
  (v) => Array.isArray(v) && v.length > 0 && v.every((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.name && typeof c.detail === 'boolean' && palettes[c.color]),
  () => defaultCategories.map((c) => ({ ...c })));

// 前の文言のまま保存されている端末でも、在庫の見出しを新しい文言にする
for (const c of categories) {
  if (c.question === '在庫：何がなくなりましたか？') c.question = defaultCategories.find((d) => d.id === 'stock').question;
  if (c.id === 'stock') {
    if (c.question === '在庫：なくなった商品名だけでOK（個数は不要）') c.question = defaultCategories.find((d) => d.id === 'stock').question;
    if (c.label === 'ないもの') c.label = '商品名';
    if (c.placeholder === '例: 鶏肉、ビール、おしぼり') c.placeholder = '例: 鶏肉';
    if (c.button === '在庫切れを報告') c.button = '在庫数を報告';
  }
}

// 名前を変えた項目や新しい項目は、文言を名前から作る
function catText(c) {
  return {
    label: c.label || '内容',
    question: c.question || c.name + '：内容を入力してください',
    placeholder: c.placeholder || '報告したい内容',
    button: c.button || c.name + 'を報告'
  };
}

// 報告に「未対応・対応済み」を付ける項目かどうか。店長画面で選んでいなければ、内容を書く項目にだけ付ける
function needsAction(c) {
  return c.action ?? c.detail;
}
function reportNeedsAction(r) {
  const c = categories.find((o) => o.name === r.category);
  return c ? needsAction(c) : !!r.detail; // もうない項目の報告は、内容があるものにだけ付ける
}

const state = {
  num: '',
  detailCat: '', // 入力中の項目の id
  done: false,
  // 新しい順。at は報告した日時（ミリ秒）
  reports: load('horenso-reports',
    (v) => Array.isArray(v) && v.every((r) => r && typeof r.name === 'string' && typeof r.category === 'string' && Number.isFinite(r.at)),
    () => [])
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

// 報告完了の画面：残り秒数を数え、0になったら最初の画面に戻す
const DONE_SECONDS = 5;

function startDoneCount() {
  let left = DONE_SECONDS;
  $('done-count').textContent = left;
  clearInterval(timer);
  timer = setInterval(() => {
    left--;
    $('done-count').textContent = left;
    if (left <= 0) finishDone();
  }, 1000);
}
function finishDone() {
  clearInterval(timer);
  state.done = false;
  render();
}

function report(cat, detail, orderCustomer = '', stockCount = '') {
  const m = found();
  if (!m) return;
  const d = new Date();
  const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const text = (detail || '').trim();
  state.reports.unshift({ name: m.name, category: cat.name, color: cat.color, label: catText(cat).label, detail: text, orderCustomer, stockCount, time, confirmed: false });
  const reportedText = stockCount !== '' ? cat.name + '（' + text + '：残り' + stockCount + '個）' : orderCustomer ? orderCustomer + '：' + text : text ? cat.name + '（' + text + '）' : cat.name;
  $('done-text').textContent = m.name + 'さん ・ ' + reportedText;
  state.reports[0].at = d.getTime();
  state.done = true;
  resetInput();
  $('line-now-btn').hidden = !cat.detail; // 「特になし」は知らせなくてよい
  startDoneCount();
  render();
}

function resetInput() {
  state.num = '';
  state.detailCat = '';
  $('detail-input').value = '';
  clearStock();
}

// 夜遅くまで開いている店のため、朝5時までは前の日として数える
const DAY_START_HOUR = 5;

function dayOf(at) {
  const d = new Date(at);
  d.setHours(d.getHours() - DAY_START_HOUR);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function dayLabel(day) {
  const d = new Date(day);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日（' + '日月火水木金土'[d.getDay()] + '）';
}
function todayReports() {
  const today = dayOf(Date.now());
  return state.reports.filter((r) => dayOf(r.at) === today);
}
function unreportedMembers() {
  const names = todayReports().map((r) => r.name);
  return members.filter((m) => !names.includes(m.name));
}

// タブレットは開いたままなので、日付が変わったら画面を作り直す（未報告が全員に戻る）
let shownDay = dayOf(Date.now());
setInterval(() => {
  if (dayOf(Date.now()) === shownDay) return;
  shownDay = dayOf(Date.now());
  render();
}, 60 * 1000);

function renderReports() {
  save('horenso-reports', state.reports); // 追加・確認・削除のあとは必ずここを通る
  const list = $('reports');
  list.replaceChildren();
  if (state.reports.length === 0) list.append(el('p', 'muted', 'まだ報告はありません'));
  state.reports.forEach((r, index) => {
    const unread = r.at > seenAt;
    // 未読から既読に変わる所（一覧は新しい順）に、区切り線を1本だけ入れる
    if (!unread && (index === 0 || state.reports[index - 1].at > seenAt)) {
      const d = new Date(seenAt);
      const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      list.append(el('p', 'seen-line', 'ここから下は店長が見ました（' + dayLabel(dayOf(seenAt)) + ' ' + time + '）'));
    }
    const day = dayOf(r.at);
    if (index === 0 || dayOf(state.reports[index - 1].at) !== day) list.append(el('h3', 'report-day', dayLabel(day)));
    const row = el('div', 'report');
    row.dataset.color = palettes[r.color] ? r.color : 'gray';
    const avatar = el('div', unread ? 'avatar unread' : 'avatar', r.name.charAt(0));
    if (unread) avatar.title = '店長がまだ見ていない報告';
    row.append(avatar);
    const bubble = el('div', 'bubble');
    const head = el('div', 'bubble-head');
    head.append(el('span', 'report-name', r.name), el('span', 'tag', r.category));
    if (reportNeedsAction(r)) head.append(el('span', 'report-status', r.confirmed ? '対応済み' : '未対応'));
    head.append(el('span', 'report-time', r.time));
    bubble.append(head);
    if (r.orderCustomer) {
      const p = el('p', 'report-line');
      p.append(el('span', 'detail-label', 'お客様'), el('span', 'detail-text', r.orderCustomer));
      bubble.append(p);
    }
    if (r.detail) {
      const p = el('p', 'report-line');
      p.append(el('span', 'detail-label tinted', r.label || '内容'), el('span', 'detail-text', r.detail));
      bubble.append(p);
    }
    if (r.stockCount !== '' && r.stockCount != null) {
      const p = el('p', 'report-line');
      p.append(el('span', 'detail-label tinted', '残り個数'), el('span', 'detail-text', r.stockCount + '個'));
      bubble.append(p);
    }
    const actions = el('div', 'report-actions');
    const confirmButton = el('button', 'report-confirm-btn', r.confirmed ? '対応済み' : '対応済みにする');
    confirmButton.type = 'button';
    confirmButton.disabled = !!r.confirmed;
    confirmButton.setAttribute('aria-label', r.name + 'さんの' + r.category + '報告を対応済みにする');
    confirmButton.addEventListener('click', () => {
      r.confirmed = true;
      renderReports();
    });
    const deleteButton = el('button', 'report-delete-btn', '削除');
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', r.name + 'さんの' + r.category + '報告を削除');
    deleteButton.addEventListener('click', () => {
      if (!window.confirm(r.name + 'さんの「' + r.category + '」の報告を削除します。よろしいですか？')) return;
      state.reports.splice(index, 1);
      render();
    });
    if (reportNeedsAction(r)) actions.append(confirmButton);
    actions.append(deleteButton);
    bubble.append(actions);
    row.append(bubble);
    list.append(row);
  });
}

function renderUnreported() {
  const unreported = unreportedMembers();
  $('unreported-count').textContent = unreported.length;
  // 全員が報告したら、見出しと枠を緑にする
  $('unreported-head').classList.toggle('clear', unreported.length === 0);
  $('unreported').classList.toggle('clear', unreported.length === 0);
  $('unreported-list').replaceChildren(...unreported.map((m) => el('span', 'chip', m.name)));
  $('unreported-list').hidden = unreported.length === 0;
  $('all-reported').hidden = unreported.length > 0;
}

// コース変更の入力欄（時刻・お客様・変更前・変更後）
const courseInputs = ['course-time', 'course-customer', 'course-from', 'course-to'].map($);

function readCourse() {
  const [time, customer, from, to] = courseInputs.map((x) => x.value.trim());
  return {
    customer: time && customer ? time + ' ' + customer : customer, // 例: 18:00 山田様
    change: from && to ? from + '→' + to : '',
    empty: [$('course-customer'), $('course-from'), $('course-to')].find((x) => !x.value.trim()) // 最初の空欄（時刻は空でもよい）
  };
}
// 報告する前に、店長にどう見えるかを出す
function renderCoursePreview() {
  const { customer, change, empty } = readCourse();
  $('course-preview').hidden = !!empty;
  $('course-preview').textContent = 'こう届く：' + customer + ' ' + change;
}
function clearCourse() {
  for (const x of courseInputs) x.value = '';
  $('course-error').hidden = true;
  renderCoursePreview();
}

function clearStock() {
  $('stock-count').value = '';
  $('stock-error').hidden = true;
}

// 報告画面の項目ボタン（いちばん上の項目は目立つボタン）
function renderCats() {
  $('cats').replaceChildren(...categories.map((c, i) => {
    const b = el('button', i === 0 ? 'cat primary' : 'cat');
    b.dataset.color = c.color;
    b.append(catIcon(c), el('span', 'cat-title', c.name));
    // 名前を変えた項目には、元の説明が合わないので出さない
    if (defaultCategories.some((d) => d.id === c.id && d.name === c.name)) b.append(el('span', 'cat-sub', catSubs[c.id]));
    b.addEventListener('click', () => {
      if (c.detail) {
        state.detailCat = c.id;
        $('detail-input').value = '';
        clearCourse();
        clearStock();
        render();
        // ボタンで選べる項目は、キーボードが出てボタンが隠れないように入力欄を選ばない
        (c.id === 'course' ? $('course-customer') : $('quick-picks').firstElementChild || $('detail-input')).focus();
      } else {
        report(c);
      }
    });
    return b;
  }));
}

// 「鶏肉、ビール」のような入力を、品名の一覧に分ける
function splitItems(text) {
  return text.split(/[、,，]/).map((s) => s.trim()).filter(Boolean);
}

// 「その他」：押すと「お客様の忘れ物：」のような書き出しが入り、続きを書く
function renderStarters(c) {
  const input = $('detail-input');
  const current = quickPicks[c.id].find((word) => input.value.startsWith(word + '：'));
  $('quick-picks').hidden = false;
  $('quick-picks').replaceChildren(...quickPicks[c.id].map((word) => {
    const b = el('button', 'pick', word);
    b.type = 'button';
    b.addEventListener('click', () => {
      const rest = current ? input.value.slice(current.length + 1) : input.value; // もう書いた内容は残す
      input.value = word + '：' + rest;
      renderDetail();
      input.focus();
    });
    return b;
  }));
}

// ボタンを押すと入力欄に足し、もう一度押すと消す（選んだ状態は入力欄の文字から決める）
function renderQuickPicks(c) {
  if (c.id === 'other') return renderStarters(c);
  const picks = quickPicks[c.id] || [];
  const items = splitItems($('detail-input').value);
  $('quick-picks').hidden = picks.length === 0;
  $('quick-picks').replaceChildren(...picks.map((word, i) => {
    const on = items.includes(word);
    const b = el('button', 'pick', word);
    b.type = 'button';
    b.setAttribute('aria-pressed', on);
    b.addEventListener('click', () => {
      $('detail-input').value = (on ? items.filter((s) => s !== word) : [...items, word]).join('、');
      renderDetail();
      $('quick-picks').children[i].focus(); // 作り直したボタンにフォーカスを戻す
    });
    return b;
  }));
}

function renderDetail() {
  const c = currentCat();
  if (!c) return;
  const t = catText(c);
  $('detail-step').dataset.color = c.color;
  $('detail-icon').replaceChildren(catIcon(c));
  $('detail-question').textContent = t.question;
  const input = $('detail-input');
  const isCourse = c.id === 'course';
  const isStock = c.id === 'stock';
  input.hidden = isCourse;
  $('course-fields').hidden = !isCourse;
  $('stock-fields').hidden = !isStock;
  input.placeholder = t.placeholder;
  renderQuickPicks(c);
  $('detail-submit').textContent = t.button; // 何も書かなくても報告できる
}

// 報告画面の名前ボタン（社員番号は中で使うだけで、画面には出さない）
// 絵は themes.js の #staff-art、形と動きは CSS で見た目ごとに変える
const staffColors = ['orange', 'blue', 'green', 'pink', 'purple', 'gray'];
const PICK_MS = 380; // 押したときの動きを見せる時間（style.css と themes.css の staff-〜 の長さに合わせる）

function renderStaff() {
  const list = $('staff-list');
  list.replaceChildren(...members.map((m, i) => {
    const b = el('button', 'cat staff');
    b.dataset.color = staffColors[i % staffColors.length];
    b.style.setProperty('--i', i);
    b.style.setProperty('--len', m.name.length); // 長い名前は字を小さくする
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.setAttribute('class', 'staff-art');
    art.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#staff-art');
    art.append(use);
    const initial = el('span', 'staff-initial', [...m.name][0]);
    initial.setAttribute('aria-hidden', 'true');
    const body = el('span', 'staff-body');
    body.append(art, initial, el('span', 'staff-name', m.name));
    b.append(body);
    b.addEventListener('click', () => {
      if (list.classList.contains('picking')) return; // 動いている間に別の人を押しても、最初の人のまま
      list.classList.add('picking');
      b.classList.add('picked');
      setTimeout(() => {
        list.classList.remove('picking');
        b.classList.remove('picked');
        state.num = m.no;
        render();
        if (!settingsOpen()) $('cats').firstElementChild.focus();
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : PICK_MS);
    });
    return b;
  }));
}

function render() {
  if (state.detailCat && !currentCat()) state.detailCat = ''; // 入力中の項目が設定で消された
  const m = found();
  $('step-input').hidden = state.done || !!m;
  $('step-choose').hidden = state.done || !m;
  $('step-done').hidden = !state.done;
  $('found-name').textContent = m ? m.name : '';
  $('cat-step').hidden = !!state.detailCat;
  $('detail-step').hidden = !state.detailCat;
  renderDetail();
  renderUnreported();
  renderReports();
  renderToday();
}

/* ===== 店長画面 ===== */

// --- 暗証番号（本物の鍵ではなく、まちがって設定をさわらないためのもの） ---
// 店長が最後に店長画面を開いた時刻。これより前の報告は既読とする
let seenAt = load('horenso-seen', Number.isFinite, () => 0);

const PIN_LENGTH = 4;
const BOSS_IDLE_MS = 3 * 60 * 1000;
let pin = load('horenso-pin', (v) => /^\d{4}$/.test(v), () => ''); // 空ならまだ決めていない
let typedPin = '';
let bossTimer = null;

function bossLocked() {
  return $('settings').classList.contains('locked');
}
function lockBoss() {
  $('settings').classList.add('locked');
  typedPin = '';
  $('pin-error').hidden = true;
  renderPin();
}
function unlockBoss() {
  $('settings').classList.remove('locked');
  seenAt = Date.now();
  save('horenso-seen', seenAt);
  render();
  selectTab($('tab-today'));
  $('tab-today').focus();
}
function renderPin() {
  $('pin-message').textContent = pin ? '暗証番号を入れてください' : '新しい暗証番号（4けた）を決めてください';
  // 決めるときは打った数字を見せ、入れるときは●で隠す
  $('pin-dots').textContent = (pin ? '●'.repeat(typedPin.length) : typedPin).padEnd(PIN_LENGTH, '○');
}
function typePin(key) {
  $('pin-error').hidden = true;
  if (key === '⌫') typedPin = typedPin.slice(0, -1);
  else typedPin += key;
  if (typedPin.length < PIN_LENGTH) return renderPin();
  if (!pin) {
    pin = typedPin;
    save('horenso-pin', pin);
  }
  if (typedPin === pin) return unlockBoss();
  typedPin = '';
  $('pin-error').hidden = false;
  renderPin();
}
$('pin-keys').append(...['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'].map((key) => {
  const b = el('button', 'pin-key', key);
  b.type = 'button';
  if (key === '⌫') b.setAttribute('aria-label', '1文字消す');
  b.addEventListener('click', () => typePin(key));
  return b;
}));
$('pin-change').addEventListener('click', () => {
  pin = ''; // 新しい番号を決めるまでは、保存してある前の番号が残る
  lockBoss();
  $('pin-keys').firstElementChild.focus();
});

// 開いたまま離れても、3分さわらなければ閉じる
function restartBossTimer() {
  clearTimeout(bossTimer);
  if (settingsOpen()) bossTimer = setTimeout(closeSettings, BOSS_IDLE_MS);
}
for (const type of ['pointerdown', 'keydown', 'input']) $('settings').addEventListener(type, restartBossTimer);

// --- 今日のまとめ ---
function renderToday() {
  const today = todayReports();
  $('today-date').textContent = dayLabel(dayOf(Date.now()));
  $('today-counts').replaceChildren(...categories.map((c) => {
    const box = el('div', 'today-count');
    box.dataset.color = c.color;
    box.append(el('b', '', today.filter((r) => r.category === c.name).length), el('span', '', c.name));
    return box;
  }));
  const names = unreportedMembers().map((m) => m.name);
  $('today-unreported').replaceChildren(...(names.length ? names.map((n) => el('span', 'chip', n)) : [el('p', 'all-reported', '全員報告済みです')]));
  // 対応がいらない項目は出さない。前の日の分も、対応するまで残す
  const open = state.reports.filter((r) => !r.confirmed && reportNeedsAction(r));
  $('today-open').replaceChildren(...(open.length ? open.map((r) => {
    const row = el('div', 'today-row');
    const text = [r.orderCustomer, r.detail, r.stockCount !== '' && r.stockCount != null ? '残り' + r.stockCount + '個' : ''].filter(Boolean).join(' ');
    const main = el('div', 'today-text');
    main.append(el('b', '', r.category + (text ? '：' + text : '')), el('span', 'count', dayLabel(dayOf(r.at)) + ' ' + r.time + ' ' + r.name));
    const b = el('button', 'today-ok', '対応済みにする');
    b.type = 'button';
    b.setAttribute('aria-label', r.name + 'さんの' + r.category + '報告を対応済みにする');
    b.addEventListener('click', () => {
      r.confirmed = true;
      render();
      ($('today-open').querySelector('button') || $('tab-today')).focus();
    });
    row.append(main, b);
    return row;
  }) : [el('p', 'all-reported', 'すべて対応済みです')]));
}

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
let memberUndo = null; // さっき消した人と、一覧の何番目にいたか（元に戻す用）

function renderMembers() {
  $('member-count').textContent = members.length + '人';
  const rows = members.map((m, i) => {
    const isNew = m.no === newMemberNo;
    const row = el('div', isNew ? 'member new' : 'member');
    row.append(el('span', 'member-name', m.name));
    if (isNew) row.append(el('span', 'new-badge', '追加'));
    const del = el('button', 'mini-btn del', '削除');
    del.type = 'button';
    del.setAttribute('aria-label', m.name + 'さんを削除');
    del.addEventListener('click', () => deleteMember(i));
    row.append(del);
    return row;
  });
  // 消した人がいた場所に「元に戻す」を出す。行がずれないので、続けて2回押しても次の人は消えない
  if (memberUndo) {
    const row = el('div', 'member deleted');
    const undo = el('button', 'undo-btn', '元に戻す');
    undo.type = 'button';
    undo.setAttribute('aria-label', memberUndo.member.name + 'さんの削除を元に戻す');
    undo.addEventListener('click', undoDelete);
    row.append(undo, el('span', 'member-name', memberUndo.member.name + 'さんを削除しました'));
    rows.splice(memberUndo.index, 0, row);
  }
  $('member-list').replaceChildren(...rows);
}

// 社員の一覧を変えたら、保存して全部の画面をそろえる
function changeMembers() {
  const saved = save('horenso-members', members);
  if (!found()) resetInput(); // 報告の途中だった人が消えたら、名前を選ぶ画面に戻す
  renderMembers();
  renderStaff();
  render(); // 未報告の人数を更新
  return saved;
}

function deleteMember(index) {
  if (members.length === 1) return showMsg('member-ok', 'member-error', '最後の1人は消せません。先に新しい人を追加してください', true);
  hideMsg('member-ok', 'member-error');
  newMemberNo = '';
  memberUndo = { member: members[index], index };
  members.splice(index, 1); // これまでの報告は、名前で残っているので消えない
  if (!changeMembers()) showMsg('member-ok', 'member-error', 'ブラウザーに保存できませんでした（閉じると元に戻ります）', true);
  $('member-list').querySelector('.undo-btn').focus();
}
function undoDelete() {
  const { member, index } = memberUndo;
  members.splice(index, 0, member);
  memberUndo = null;
  changeMembers();
  $('member-list').children[index].querySelector('button').focus();
}

$('member-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('member-name-input').value.trim();
  if (!name) return showMsg('member-ok', 'member-error', '名前を入力してください', true);
  // 報告は名前で見分けるので、同じ名前は登録しない
  if (members.some((m) => m.name === name)) return showMsg('member-ok', 'member-error', '「' + name + '」さんはすでに登録されています', true);
  const no = String(Math.max(1000, ...members.map((m) => Number(m.no))) + 1); // 番号は自動で振る
  members.push({ no, name });
  newMemberNo = no;
  memberUndo = null;
  const saved = changeMembers();
  e.target.reset();
  showMsg('member-ok', 'member-error', name + 'さんを登録しました' + (saved ? '' : '（ブラウザーに保存できなかったので、閉じると消えます）'), false);
  $('member-list').lastElementChild.scrollIntoView({ block: 'nearest' });
  $('member-name-input').focus(); // 続けて登録できるように
});

// --- 報告の項目 ---
let catUndo = null; // 削除・初期化の直前の状態（元に戻す用）
let openPaletteId = ''; // 色のパレットを開いている項目の id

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
    const row = el('div', 'cat-row');
    row.dataset.id = c.id;
    const sel = (cls) => '[data-id="' + c.id + '"] .' + cls;

    // つまみ：ドラッグで並べ替え（キーボードは ↑↓）
    const grip = el('button', 'grip');
    grip.type = 'button';
    grip.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>';
    grip.title = 'ドラッグで並べ替え';
    grip.setAttribute('aria-label', '「' + c.name + '」の並べ替え（' + (i + 1) + '番目。↑↓キーでも動かせます）');
    grip.addEventListener('pointerdown', (e) => startDrag(e, row, i));
    grip.addEventListener('keydown', (e) => {
      const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
      if (to < 0 || to >= categories.length) return;
      e.preventDefault();
      moveCat(i, to);
      changeCats(sel('grip'));
    });

    // 丸を押すとパレットが開く
    const open = openPaletteId === c.id;
    const dot = el('button', 'color-dot');
    dot.type = 'button';
    dot.dataset.color = c.color;
    dot.title = '色を選ぶ';
    dot.setAttribute('aria-label', '「' + c.name + '」の色：' + palettes[c.color]);
    dot.setAttribute('aria-expanded', open);
    dot.addEventListener('click', () => {
      openPaletteId = open ? '' : c.id;
      renderCatEditor();
      $('cat-list').querySelector(open ? sel('color-dot') : sel('swatch[aria-checked="true"]'))?.focus();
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

    // 「特になし」のように対応がいらない項目は、チェックを外しておく
    const check = el('label', 'cat-check');
    const box = el('input');
    box.type = 'checkbox';
    box.checked = needsAction(c);
    box.setAttribute('aria-label', '「' + c.name + '」の報告に「未対応・対応済み」を付ける');
    box.addEventListener('change', () => {
      c.action = box.checked;
      changeCats(sel('cat-check input'));
    });
    check.append(box, '「未対応・対応済み」を付ける');

    row.append(grip, dot, name, del, check);

    if (open) {
      const pal = el('div', 'palette');
      pal.setAttribute('role', 'radiogroup');
      pal.setAttribute('aria-label', '「' + c.name + '」の色');
      pal.append(...paletteKeys.map((k) => {
        const s = el('button', 'swatch');
        s.type = 'button';
        s.setAttribute('role', 'radio');
        s.setAttribute('aria-checked', k === c.color);
        s.setAttribute('aria-label', palettes[k]);
        s.title = palettes[k];
        s.dataset.color = k;
        s.addEventListener('click', () => {
          c.color = k;
          openPaletteId = '';
          changeCats(sel('color-dot'));
        });
        return s;
      }));
      row.append(pal);
    }
    return row;
  }));
  $('cat-add-btn').disabled = categories.length >= MAX_CATEGORIES;
}

function moveCat(from, to) {
  categories.splice(to, 0, categories.splice(from, 1)[0]);
}

// --- ドラッグで並べ替え（マウスと指の両方。Pointer Events を使う） ---
function startDrag(e, row, from) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  const list = $('cat-list');
  const panel = $('settings');
  // パレットが開いていたら閉じてから測る（行の高さが変わるため）
  if (openPaletteId) {
    openPaletteId = '';
    list.querySelector('.palette')?.remove();
    list.querySelector('.color-dot[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
  }
  const rows = [...list.children];
  const scroll0 = panel.scrollTop;
  const centers = rows.map((r) => { const b = r.getBoundingClientRect(); return b.top + scroll0 + b.height / 2; });
  const step = rows.length > 1 ? centers[1] - centers[0] : 0; // 行の高さ＋すき間
  const startY = e.clientY;
  let lastY = e.clientY;
  let to = from;
  let frame = 0;

  row.classList.add('dragging');
  document.body.classList.add('is-dragging');
  rows.forEach((r) => { if (r !== row) r.classList.add('shifting'); });

  function update() {
    const dy = lastY + panel.scrollTop - (startY + scroll0);
    row.style.transform = 'translateY(' + dy + 'px)';
    const center = centers[from] + dy;
    to = centers.filter((c, j) => j !== from && c < center).length;
    rows.forEach((r, j) => {
      if (r === row) return;
      const shift = from < to && j > from && j <= to ? -step : to < from && j >= to && j < from ? step : 0;
      r.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
    });
  }
  function tick() {
    // 画面の端に近づいたらパネルをスクロール
    const b = panel.getBoundingClientRect();
    if (lastY < b.top + 48) panel.scrollTop -= 8;
    else if (lastY > b.bottom - 48) panel.scrollTop += 8;
    update();
    frame = requestAnimationFrame(tick);
  }
  function move(ev) {
    if (ev.pointerId !== e.pointerId) return;
    lastY = ev.clientY;
    update();
  }
  function end(ev) {
    if (ev.pointerId !== e.pointerId) return;
    cancelAnimationFrame(frame);
    if (ev.type === 'pointerup') { lastY = ev.clientY; update(); } // 速く動かして離したときも、離した位置で決める
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    document.body.classList.remove('is-dragging');
    rows.forEach((r) => { r.style.transform = ''; r.classList.remove('shifting', 'dragging'); });
    const id = categories[from].id;
    if (ev.type === 'pointerup' && to !== from) {
      moveCat(from, to);
      changeCats('[data-id="' + id + '"] .grip');
      list.querySelector('[data-id="' + id + '"]')?.classList.add('new');
    }
  }
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  frame = requestAnimationFrame(tick);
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
  categories.push({ id, name, detail: true, color }); // 押すと入力欄が出る（空でも報告できる）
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
const tabs = [$('tab-today'), $('tab-members'), $('tab-cats'), $('tab-look')];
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
  lockBoss();
  restartBossTimer();
  $('pin-keys').firstElementChild.focus();
}
function closeSettings() {
  if (!settingsOpen()) return;
  $('settings').hidden = true;
  $('settings-backdrop').hidden = true;
  document.body.classList.remove('sheet-open');
  $('settings-btn').setAttribute('aria-expanded', 'false');
  clearTimeout(bossTimer);
  pin = load('horenso-pin', (v) => /^\d{4}$/.test(v), () => pin); // 番号を変える途中で閉じたら、前の番号に戻す
  newMemberNo = '';
  memberUndo = null;
  catUndo = null;
  openPaletteId = '';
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
  if (bossLocked() && /^\d$/.test(e.key)) typePin(e.key);
  else if (bossLocked() && e.key === 'Backspace') typePin('⌫');
  else if (e.key === 'Escape' && openPaletteId) {
    // 色のパレットが開いていたら、先にパレットだけ閉じる
    const id = openPaletteId;
    openPaletteId = '';
    renderCatEditor();
    $('cat-list').querySelector('[data-id="' + id + '"] .color-dot')?.focus();
  } else if (e.key === 'Escape') {
    closeSettings();
  } else if (e.key === 'Tab') {
    // 開いている間は、フォーカスをパネルの中だけで回す
    const items = [...$('settings').querySelectorAll('button, input')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.offsetParent && (x.type !== 'radio' || x.checked));
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ===== 放置されたら最初の画面に戻す =====
   名前を選んだまま離れると、次の人が前の人の名前で報告してしまうため */
const IDLE_MS = 60 * 1000;
let idleTimer = null;

function restartIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!state.num || $('tour').open) return; // だれも選ばれていないときと、使い方の案内の途中は何もしない
    resetInput();
    render();
  }, IDLE_MS);
}
for (const type of ['pointerdown', 'keydown', 'input']) document.addEventListener(type, restartIdleTimer);

/* ===== 報告画面 ===== */

$('detail-input').addEventListener('input', renderDetail);
for (const x of courseInputs) {
  x.addEventListener('input', () => {
    if (!readCourse().empty) $('course-error').hidden = true;
    renderCoursePreview();
  });
}
$('clear-num').addEventListener('click', () => { resetInput(); render(); });
$('detail-cancel').addEventListener('click', () => {
  state.detailCat = '';
  $('detail-input').value = '';
  clearCourse();
  clearStock();
  render();
});
$('detail-submit').addEventListener('click', () => {
  const c = currentCat();
  if (!c) return;
  if (c.id === 'course') {
    const { customer, change, empty } = readCourse();
    if (empty) {
      $('course-error').hidden = false;
      empty.focus();
      return;
    }
    report(c, change, customer);
    return;
  }
  if (c.id === 'stock') {
    const product = $('detail-input').value.trim();
    const count = $('stock-count').value.trim();
    const validCount = count !== '' && Number.isInteger(Number(count)) && Number(count) >= 0;
    if (!product || !validCount) {
      $('stock-error').hidden = false;
      (product ? $('stock-count') : $('detail-input')).focus();
      return;
    }
    report(c, product, '', count);
    return;
  }
  report(c, $('detail-input').value);
});
$('back-btn').addEventListener('click', finishDone);

renderMembers();
renderStaff();
renderCats();
renderCatEditor();
render();
