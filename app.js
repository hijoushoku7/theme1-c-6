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

let deletingAt = null; // 「削除しますか？」を出している報告の at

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
    row.dataset.at = r.at;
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
      deletingAt = r.at;
      renderReports();
      $('reports').querySelector('.report-delete-cancel').focus();
    });
    if (deletingAt === r.at) {
      // 削除を押した報告だけ、その場で「削除しますか？」を出す
      const yes = el('button', 'report-delete-yes', '削除する');
      yes.type = 'button';
      yes.addEventListener('click', () => {
        deletingAt = null;
        state.reports.splice(index, 1);
        render();
      });
      const no = el('button', 'report-delete-cancel', 'やめる');
      no.type = 'button';
      no.addEventListener('click', () => {
        deletingAt = null;
        renderReports();
        $('reports').querySelector('[data-at="' + r.at + '"] .report-delete-btn').focus();
      });
      actions.classList.add('asking');
      actions.append(el('span', 'report-delete-ask', 'この報告を削除しますか？'), no, yes);
    } else {
      if (reportNeedsAction(r)) actions.append(confirmButton);
      actions.append(deleteButton);
    }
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
const courseInputs = ['course-hour', 'course-min', 'course-customer', 'course-from', 'course-to'].map($);
// 時刻は時と分を選ぶだけ（分は10分きざみ）。枠のどこを押しても一覧が開く
for (let h = 0; h < 24; h++) $('course-hour').add(new Option(h + '時', String(h).padStart(2, '0')));
for (let m = 0; m < 60; m += 10) $('course-min').add(new Option(String(m).padStart(2, '0') + '分', String(m).padStart(2, '0')));

function readCourse() {
  const [hour, min, customer, from, to] = courseInputs.map((x) => x.value.trim());
  const time = hour && hour + ':' + (min || '00'); // 時だけ選んだら ちょうど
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
  renderOpen();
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
  renderOpenList($('today-open'), $('tab-today'));
}

// まだ対応していない報告の一覧（店長画面と、報告画面の確認事項の両方で使う）
// 対応がいらない項目は出さない。前の日の分も、対応するまで残す
function openReports() {
  return state.reports.filter((r) => !r.confirmed && reportNeedsAction(r));
}
function renderOpenList(list, fallbackFocus) {
  const open = openReports();
  list.replaceChildren(...(open.length ? open.map((r) => {
    const row = el('div', 'today-row');
    row.dataset.color = palettes[r.color] ? r.color : 'gray';
    const text = [r.orderCustomer, r.detail, r.stockCount !== '' && r.stockCount != null ? '残り' + r.stockCount + '個' : ''].filter(Boolean).join(' ');
    const main = el('div', 'today-text');
    main.append(el('b', '', r.category + (text ? '：' + text : '')), el('span', 'count', dayLabel(dayOf(r.at)) + ' ' + r.time + ' ' + r.name));
    const b = el('button', 'today-ok', '対応済みにする');
    b.type = 'button';
    b.setAttribute('aria-label', r.name + 'さんの' + r.category + '報告を対応済みにする');
    b.addEventListener('click', () => {
      r.confirmed = true;
      render();
      (list.querySelector('button') || fallbackFocus).focus();
    });
    row.append(main, b);
    return row;
  }) : [el('p', 'all-reported', 'すべて対応済みです')]));
  return open.length;
}

function renderOpen() {
  const n = renderOpenList($('open-list'), $('open-head'));
  $('open-count').textContent = n;
  $('open-box').classList.toggle('clear', n === 0);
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

// ===== themes.js =====
// 画面の見た目を切り替える。機能は app.js のまま、ここでは背景・完了画面の絵・選択欄だけを扱う（色と形は themes.css）

const BG = (fit, inner) => '<svg viewBox="0 0 1180 820" preserveAspectRatio="' + fit + ' slice">' + inner + '</svg>';
const FONT = 'https://fonts.googleapis.com/css2?display=swap&family=';

const PLANTS = [[40, .62], [150, .5], [270, .66], [395, .52], [520, .64], [640, .5], [765, .62], [890, .68], [1010, .54], [1130, .66]]
  .map(([x, k], i) => `<g transform="translate(${x} ${i % 2 ? 806 : 772}) scale(${k})"><g class="t-leaf" style="animation-delay:${-i * 0.4}s"><use href="#plant"/></g></g>`).join('');

const RAYS = Array.from({ length: 14 }, (_, i) => {
  const a = i * Math.PI / 7;
  const p = (r) => (402 + 900 * Math.cos(r)).toFixed(1) + ' ' + (280 + 900 * Math.sin(r)).toFixed(1);
  return 'M402 280L' + p(a) + 'L' + p(a + Math.PI / 14) + 'Z';
}).join('');

const CURTAIN = 'M-160-40H1340V330C1230 410 1130 260 990 300S800 420 640 330 430 190 290 280 40 390-160 270Z';

// 名前ボタンの絵（<symbol> の中身）。var(--c) は1人ずつ違う色
const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 27 : 54;
  const a = i * Math.PI / 5 - Math.PI / 2;
  return (i ? 'L' : 'M') + (60 + r * Math.cos(a)).toFixed(1) + ' ' + (62 + r * Math.sin(a)).toFixed(1);
}).join('') + 'Z';

// ネオン街：完了画面の光線の色と、雨の筋
const NEON = ['#FF4D6D', '#5FD4E8', '#FFB347', '#6FE3A1', '#FF6B8B'];
const NEON_RAYS = Array.from({ length: 16 }, (_, i) => {
  const a = i * Math.PI / 8, c = Math.cos(a), s = Math.sin(a);
  return `<path class="t-draw" pathLength="1" style="animation-delay:${(0.3 + i * 0.02).toFixed(2)}s" d="M${(210 + 100 * c).toFixed(1)} ${(150 + 100 * s).toFixed(1)}L${(210 + 140 * c).toFixed(1)} ${(150 + 140 * s).toFixed(1)}" stroke="${NEON[i % 5]}"/>`;
}).join('');
const NEON_RAIN = Array.from({ length: 26 }, (_, i) =>
  `<rect class="t-fall" x="${(i * 47 + (i % 3) * 19) % 1180}" y="0" width="2" height="${50 + (i * 37) % 70}" rx="1" fill="url(#nr)" style="animation-duration:${(1.1 + (i % 5) * 0.28).toFixed(2)}s;animation-delay:${(-((i * 0.37) % 2.4)).toFixed(2)}s"/>`).join('');

const themes = {
  standard: { name: '標準' },
  aurora: {
    name: '夜のオーロラ',
    font: 'Zen+Kaku+Gothic+New:wght@500;700;900',
    staff: ['0 0 120 120', `<path d="${STAR}" style="fill:var(--c);stroke:var(--c)" stroke-width="12" stroke-linejoin="round"/><path d="M60 14L47 44 18 48" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><g fill="#06201a"><circle cx="49" cy="62" r="5"/><circle cx="71" cy="62" r="5"/></g><path d="M52 74q8 8 16 0" fill="none" stroke="#06201a" stroke-width="4" stroke-linecap="round"/>`],
    bg: BG('xMidYMid', `<defs>
<linearGradient id="g1" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="400"><stop offset="0" stop-color="#1f8f7a" stop-opacity="0"/><stop offset=".55" stop-color="#35d59b" stop-opacity=".5"/><stop offset="1" stop-color="#c9ffd9" stop-opacity=".85"/></linearGradient>
<linearGradient id="g2" gradientUnits="userSpaceOnUse" x1="640" y1="0" x2="1010" y2="290"><stop offset="0" stop-color="#ff7d3a" stop-opacity="0"/><stop offset=".5" stop-color="#ff6a2a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb072" stop-opacity=".95"/></linearGradient>
<linearGradient id="ray" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<pattern id="rays" width="58" height="820" patternUnits="userSpaceOnUse"><rect width="22" height="820" fill="url(#ray)"/><rect x="27" width="9" height="820" fill="url(#ray)"/><rect x="42" width="14" height="820" fill="url(#ray)"/></pattern></defs>
<g fill="#eafff4"><circle cx="70" cy="180" r="1.6"/><circle cx="210" cy="60" r="1.2"/><circle cx="390" cy="34" r="2"/><circle cx="540" cy="90" r="1.2"/><circle cx="690" cy="40" r="1.7"/><circle cx="860" cy="118" r="1.4"/><circle cx="980" cy="36" r="2"/><circle cx="1120" cy="150" r="1.5"/><circle cx="1050" cy="90" r="1"/></g>
<g class="t-drift"><path d="${CURTAIN}" fill="url(#g1)"/><path d="${CURTAIN}" fill="url(#rays)"/></g>
<g class="t-drift2"><path d="M560-40H1400V250C1290 170 1220 300 1090 262S960 120 850 190 690 150 560-40Z" fill="url(#g2)"/></g>
<path d="M0 640C180 560 300 610 470 640S820 560 960 600 1120 640 1180 610V820H0Z" fill="#08302a"/><path d="M0 730C220 660 420 730 640 720S1000 660 1180 720V820H0Z" fill="#041b19"/>`),
    done: '<svg viewBox="0 0 210 210"><circle cx="105" cy="105" r="102" fill="#b8ffd4" opacity=".16"/><circle cx="105" cy="105" r="84" fill="#b8ffd4" opacity=".28"/><circle cx="105" cy="105" r="66" fill="#d5ffe3"/><path class="t-draw" pathLength="1" d="M74 107l22 22 42-46" fill="none" stroke="#0a4a38" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  },
  noren: {
    name: '居酒屋ののれん',
    font: 'Shippori+Mincho+B1:wght@700;800',
    staff: ['0 0 130 220', `<path d="M65 0V20" stroke="#25100b" stroke-width="5"/><rect x="36" y="16" width="58" height="16" rx="4" fill="#1a0d08"/><path d="M36 32H94C140 60 140 142 94 170H36C-10 142-10 60 36 32Z" fill="#d9261c"/><path d="M52 32H78C98 70 98 132 78 170H52C32 132 32 70 52 32Z" fill="#ff6a3a" opacity=".75"/><path d="M20 48H110M8 68H122M3 90H127M3 112H127M8 134H122M20 154H110" fill="none" stroke="#7d0d08" stroke-opacity=".55" stroke-width="2.5"/><rect x="36" y="170" width="58" height="14" rx="4" fill="#1a0d08"/><path d="M65 184V194M57 194H73L77 218H53Z" style="fill:var(--c);stroke:var(--c)" stroke-width="3"/>`],
    bg: BG('xMidYMid', `<defs><radialGradient id="lit" cx=".82" cy=".22" r=".85"><stop offset="0" stop-color="#ff9a3d" stop-opacity=".55"/><stop offset=".5" stop-color="#b8431c" stop-opacity=".22"/><stop offset="1" stop-color="#1c0b08" stop-opacity=".5"/></radialGradient>
<pattern id="lat" width="118" height="820" patternUnits="userSpaceOnUse"><rect width="118" height="820" fill="#4b2418"/><rect width="7" height="820" fill="#25100b"/><rect x="7" width="4" height="820" fill="#6b3825"/><path d="M40 0q14 200 0 420t8 400M78 0q-10 260 4 480t-6 340" fill="none" stroke="#3a1a11" stroke-width="2"/></pattern></defs>
<rect width="1180" height="820" fill="url(#lat)"/><rect width="1180" height="820" fill="url(#lit)"/><rect y="786" width="1180" height="34" fill="#22100b"/><rect y="786" width="1180" height="5" fill="#8a4d30"/>`),
    top: [...'ほうれんそう'].map((c, i) => `<div class="cloth" style="animation-delay:${-i * 0.7}s">${c}</div>`).join(''),
    done: '<svg viewBox="0 0 190 190"><g transform="rotate(-13 95 95)" fill="none" stroke="#d3221b"><circle cx="95" cy="95" r="84" stroke-width="11"/><circle cx="95" cy="95" r="70" stroke-width="3"/><text x="95" y="135" text-anchor="middle" font-size="110" font-weight="800" fill="#d3221b" stroke="none">済</text></g></svg>'
  },
  field: {
    name: 'ほうれん草ばたけ',
    font: 'Zen+Maru+Gothic:wght@700;900',
    staff: ['-160 -215 320 220', `<use href="#plant"/><g fill="#fff"><circle cx="-20" cy="-104" r="17"/><circle cx="20" cy="-104" r="17"/></g><g fill="#16361f"><circle cx="-17" cy="-102" r="9"/><circle cx="17" cy="-102" r="9"/></g><path d="M-15-76q15 17 30 0" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M0-196C-14-222-46-214-40-190-36-172-12-180 0-196 14-222 46-214 40-190 36-172 12-180 0-196Z" style="fill:var(--c)" stroke="#fff" stroke-width="4"/>`],
    bg: BG('xMidYMax', `<defs>
<g id="leaf"><path d="M0 0C-5-34-46-44-50-92-53-138-24-176 0-206 24-176 53-138 50-92 46-44 5-34 0 0Z" fill="#2f9e44"/><path d="M0 0C5-34 46-44 50-92 53-138 24-176 0-206Z" fill="#1f7f38"/><path d="M0 0V-176M0-62L-30-92M0-62L30-92M0-106L-30-138M0-106L30-138" fill="none" stroke="#a8e39a" stroke-width="5" stroke-linecap="round"/></g>
<g id="plant"><use href="#leaf" transform="rotate(-62) scale(.72)"/><use href="#leaf" transform="rotate(62) scale(.72)"/><use href="#leaf" transform="rotate(-32) scale(.9)"/><use href="#leaf" transform="rotate(32) scale(.9)"/><use href="#leaf"/></g></defs>
<g class="t-spin"><circle cx="560" cy="70" r="190" fill="#fff6b8" opacity=".5"/><path transform="translate(-160)" d="M720-160L742 0 830-130 795 20 920-60 838 60 980 70 838 96 920 200 795 126 830 270 742 146 720 300 698 146 610 270 645 126 520 200 602 96 460 70 602 60 520-60 645 20 610-130 698 0Z" fill="#ffd83d" opacity=".75"/><circle cx="560" cy="70" r="92" fill="#ffc814"/></g>
<g class="t-cloud" fill="#fff"><path d="M60 250a44 44 0 0 1 60-52 62 62 0 0 1 112 4 46 46 0 0 1 60 48z" opacity=".9"/><path d="M900 160a36 36 0 0 1 50-42 52 52 0 0 1 94 4 40 40 0 0 1 48 38z"/></g>
<path d="M0 560C200 440 380 540 560 500S960 410 1180 520V820H0Z" fill="#9be07f"/><path d="M0 630C260 540 460 640 700 590S1020 550 1180 610V820H0Z" fill="#5fc35d"/>
<path d="M0 700Q590 650 1180 700V820H0Z" fill="#8a4b2a"/><path d="M0 742Q590 700 1180 742V820H0Z" fill="#6f3819"/><path d="M0 786Q590 752 1180 786V820H0Z" fill="#542610"/>${PLANTS}`),
    done: '<svg viewBox="140 160 444 380"><g class="t-grow"><path d="M330 520Q362 610 394 520Z" fill="#ff5c86"/><g transform="translate(362 536) scale(1.72)"><use href="#plant"/></g><g fill="#fff"><circle cx="330" cy="350" r="25"/><circle cx="394" cy="350" r="25"/></g><g fill="#16361f"><circle cx="334" cy="353" r="13"/><circle cx="390" cy="353" r="13"/></g><path d="M340 394q22 24 44 0" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g></svg>'
  },
  blocks: {
    name: '色ブロック',
    font: 'Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@700;900',
    done: `<svg viewBox="0 0 804 820" preserveAspectRatio="xMidYMin slice"><path class="t-spin" d="${RAYS}" fill="#4ddb9d"/><g transform="translate(88 40) scale(.78)"><circle cx="402" cy="280" r="180" fill="#ffd21f"/><path class="t-draw" pathLength="1" d="M296 284l74 76 142-154" fill="none" stroke="#111" stroke-width="46"/></g></svg>`
  },
  sea: {
    name: '夕焼けの海',
    font: 'M+PLUS+Rounded+1c:wght@700;800',
    staff: ['0 0 240 140', `<path d="M186 70L236 24C226 56 226 84 236 116Z" style="fill:var(--c)" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M78 24C96 2 136 2 150 26ZM92 118C104 136 130 136 138 116Z" style="fill:var(--c)" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M6 72C30 8 150-6 200 70 150 146 30 134 6 72Z" style="fill:var(--c)" stroke="#fff" stroke-width="5"/><path d="M50 36C84 18 124 20 150 36" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="7" stroke-linecap="round"/><circle cx="38" cy="60" r="11" fill="#fff"/><circle cx="36" cy="61" r="6" fill="#06122e"/><path d="M18 84q10 8 20 2" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`],
    bg: BG('xMidYMin', `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3a0"/><stop offset="1" stop-color="#ffe3b0"/></linearGradient>
<linearGradient id="deep" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="820"><stop offset="0" stop-color="#25c3d6"/><stop offset=".4" stop-color="#0d8bc4"/><stop offset="1" stop-color="#063a7c"/></linearGradient>
<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9ffff" stop-opacity="0"/><stop offset=".16" stop-color="#e9ffff" stop-opacity=".36"/><stop offset="1" stop-color="#e9ffff" stop-opacity="0"/></linearGradient>
<path id="wave" d="M-236 0q59-26 118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0t118 0V700H-236Z"/>
<g id="fish"><path d="M0 0C14-20 46-20 62 0 46 20 14 20 0 0ZM4 0L-20-16V16Z"/><circle cx="46" cy="-4" r="3.4" fill="#fff"/></g></defs>
<rect width="1180" height="200" fill="url(#sky)"/><circle cx="1000" cy="150" r="104" fill="#fff0c2" opacity=".6"/><circle cx="1000" cy="150" r="74" fill="#ff7f5c"/>
<path d="M690 76q14-14 26 0q12-14 26 0M762 48q10-10 19 0q9-10 19 0" fill="none" stroke="#06294f" stroke-width="4" stroke-linecap="round"/>
<use class="t-wave" style="animation-duration:16s" href="#wave" y="150" fill="#7fe0e6"/>
<g class="t-boat"><path d="M756 146H864L846 172H774Z" fill="#fff"/><path d="M760 152H860L856 160H764Z" fill="#e5482f"/><path d="M808 142V76L770 134ZM816 142V88L852 134Z" fill="#fff"/><path d="M810 146V70" stroke="#06294f" stroke-width="4"/></g>
<use class="t-wave" style="animation-duration:11s;animation-direction:reverse" href="#wave" y="164" fill="#45cbdc"/><use class="t-wave" href="#wave" y="180" fill="#25c3d6"/>
<rect y="196" width="1180" height="624" fill="url(#deep)"/>
<g class="t-beam" fill="url(#beam)"><path d="M120 196H210L90 780H-70Z"/><path d="M330 196H380L320 760H200Z"/><path d="M520 196H640L640 800H430Z"/><path d="M800 196H850L910 760H800Z"/><path d="M980 196H1090L1230 780H1060Z"/></g>
<g class="t-fish" fill="#ffc94a"><use href="#fish" transform="translate(360 520)"/><use href="#fish" transform="translate(290 484) scale(.8)"/><use href="#fish" transform="translate(276 552) scale(.8)"/></g>
<g class="t-fish" style="animation-duration:44s;animation-delay:-15s" fill="#ff8f74"><use href="#fish" transform="translate(400 738) scale(1.1)"/><use href="#fish" transform="translate(310 716) scale(.8)"/></g>
<path d="M0 772C160 736 330 790 520 770S900 744 1180 780V820H0Z" fill="#e9cf96"/><path d="M0 800C240 776 420 812 700 796S1000 790 1180 804V820H0Z" fill="#cfae6c"/>
<g fill="#0c8f6d"><path class="t-weed" d="M12 800C-14 740 40 710 14 650 60 700 26 740 44 800Z"/><path class="t-weed" style="animation-delay:-1s" d="M46 804C36 756 82 730 60 688 98 724 66 760 78 804Z" fill="#12a77d"/><path class="t-weed" style="animation-delay:-2s" d="M1128 806C1098 744 1156 706 1126 640 1176 700 1142 744 1160 806Z"/></g>
<path d="M592 800V744M592 772L566 752V734M592 764L618 742V724M592 744V720" fill="none" stroke="#ff6f61" stroke-width="13" stroke-linecap="round"/>
<g fill="none" stroke="#d9fbff" stroke-width="3"><g class="t-up"><circle cx="582" cy="640" r="10"/><circle cx="30" cy="560" r="7"/><circle cx="602" cy="600" r="8"/></g><g class="t-up" style="animation-delay:-4.5s"><circle cx="586" cy="660" r="6"/><circle cx="600" cy="700" r="13"/><circle cx="26" cy="680" r="12"/><circle cx="1160" cy="600" r="8"/></g></g>`),
    done: `<svg viewBox="100 160 640 340"><g class="t-whale"><g class="t-spout" fill="none" stroke="#e9ffff" stroke-width="15" stroke-linecap="round"><path d="M300 262C300 210 290 180 246 178 218 178 204 196 206 214"/><path d="M300 262C300 210 312 172 356 174 384 176 396 194 394 212"/></g>
<path d="M120 376C120 290 210 252 320 254 440 256 504 312 566 330 590 312 590 276 562 246 604 240 634 258 642 286 662 262 694 254 726 268 708 318 672 352 626 364 600 452 500 490 356 490 210 490 120 452 120 376Z" fill="#0b2f6e"/>
<path d="M124 398C200 440 330 424 430 440 470 446 500 440 520 440 470 476 420 490 356 490 220 490 138 458 124 398Z" fill="#e4f8ff"/><path d="M190 446q60 16 150 12M230 468q60 10 130 6" fill="none" stroke="#9cd5e8" stroke-width="5" stroke-linecap="round"/>
<path d="M352 414C360 470 408 500 452 496 452 452 424 416 392 402Z" fill="#1c4d9c"/><circle cx="204" cy="366" r="15" fill="#fff"/><circle cx="201" cy="368" r="8" fill="#06122e"/><path d="M144 404q34 24 70 8" fill="none" stroke="#ff8f74" stroke-width="7" stroke-linecap="round"/><path d="M170 310Q220 276 290 276" fill="none" stroke="#5d8bd6" stroke-width="9" stroke-linecap="round"/></g></svg>`
  },
  neon: {
    name: 'ネオン街',
    font: 'Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@500;700;900',
    staff: ['0 0 200 110', `<rect x="6" y="6" width="188" height="98" rx="12" fill="#1A1618" style="stroke:var(--c)" stroke-width="5"/><rect x="15" y="15" width="170" height="80" rx="7" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>`],
    bg: BG('xMidYMid', `<defs>
<pattern id="brick" width="120" height="48" patternUnits="userSpaceOnUse"><rect width="120" height="48" fill="#141014"/><path d="M0 .5H120M0 24.5H120M0 .5V24M60 24V48M120 .5V24" stroke="#1d171c" stroke-width="2" fill="none"/></pattern>
<radialGradient id="nk"><stop offset="0" stop-color="#ff4d6d" stop-opacity=".3"/><stop offset="1" stop-color="#ff4d6d" stop-opacity="0"/></radialGradient>
<radialGradient id="nc"><stop offset="0" stop-color="#5fd4e8" stop-opacity=".22"/><stop offset="1" stop-color="#5fd4e8" stop-opacity="0"/></radialGradient>
<radialGradient id="na"><stop offset="0" stop-color="#ffb347" stop-opacity=".18"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="nr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bedcff" stop-opacity="0"/><stop offset="1" stop-color="#bedcff" stop-opacity=".55"/></linearGradient></defs>
<rect width="1180" height="820" fill="url(#brick)"/>
<g class="t-drift"><ellipse cx="260" cy="120" rx="380" ry="280" fill="url(#nk)"/></g>
<g class="t-drift2"><ellipse cx="690" cy="610" rx="410" ry="280" fill="url(#nc)"/></g>
<g class="t-drift"><ellipse cx="1040" cy="140" rx="280" ry="240" fill="url(#na)"/></g>
${NEON_RAIN}
<rect y="730" width="1180" height="90" fill="#0b090c" opacity=".7"/>`),
    done: `<svg viewBox="0 0 420 300"><g fill="none" stroke="#6FE3A1" stroke-width="3"><circle class="t-rip" cx="210" cy="150" r="75"/><circle class="t-rip" style="animation-delay:.85s" cx="210" cy="150" r="75"/><circle class="t-rip" style="animation-delay:1.7s" cx="210" cy="150" r="75"/></g><g fill="none" stroke-linecap="round" stroke-width="5">${NEON_RAYS}</g><circle cx="210" cy="150" r="68" fill="none" stroke="#6FE3A1" stroke-width="5" style="filter:drop-shadow(0 0 10px #6FE3A1)"/><path class="t-draw" pathLength="1" d="M181 153l21 21 38-44" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 8px #6FE3A1)"/></svg>`
  }
};

function applyTheme(id) {
  const t = themes[id];
  if (id === 'standard') delete document.body.dataset.theme;
  else document.body.dataset.theme = id;
  $('theme-bg').innerHTML = t.bg || '';
  $('theme-top').innerHTML = t.top || '';
  $('done-art').innerHTML = t.done || '';
  $('theme-defs').innerHTML = t.staff ? '<symbol id="staff-art" viewBox="' + t.staff[0] + '">' + t.staff[1] + '</symbol>' : '';
  // 書体は選んだ見た目の分だけ読み込む（つながらないときは端末の書体で出る）
  if (t.font && !$('font-' + id)) {
    const link = el('link');
    link.id = 'font-' + id;
    link.rel = 'stylesheet';
    link.href = FONT + t.font;
    document.head.append(link);
  }
}

// 完了画面で外へ飛び散る紙ふぶき（表示されるたびに CSS の動きが始まる）
$('done-bits').append(...Array.from({ length: 46 }, (_, i) => {
  const a = i * 2.4;
  const d = 150 + (i * 53) % 150;
  const b = el('span');
  b.style.cssText = `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;width:${8 + (i % 3) * 5}px;height:${8 + (i % 4) * 5}px;rotate:${i * 37}deg`;
  return b;
}));

const savedTheme = load('horenso-theme', (v) => typeof v === 'string' && Object.hasOwn(themes, v), () => 'standard');
$('theme-list').append(...Object.entries(themes).map(([id, t]) => {
  const label = el('label', 'theme-option');
  const input = el('input');
  input.type = 'radio';
  input.name = 'theme';
  input.value = id;
  input.checked = id === savedTheme;
  input.addEventListener('change', () => {
    applyTheme(id);
    $('theme-error').hidden = save('horenso-theme', id);
  });
  label.append(el('span', 'theme-thumb thumb-' + id), el('span', '', t.name), input);
  return label;
}));
applyTheme(savedTheme);

// 押した所から火花と波紋が出て、カードの上ではカーソルを光が追う（React Bits の ClickSpark・SpotlightCard を真似た。形と色は themes.css）
const tapLayer = document.body.appendChild(el('div', 'tap-fx'));
tapLayer.setAttribute('aria-hidden', 'true');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('.page button');
  if (!document.body.dataset.theme || !btn || btn.disabled || calm.matches) return;
  const burst = el('div', 'tap-burst');
  burst.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
  const c = getComputedStyle(btn).getPropertyValue('--c');
  if (c) burst.style.setProperty('--c', c);
  burst.append(el('i', 'tap-ring'), ...Array.from({ length: 10 }, (_, i) => {
    const s = el('i');
    s.style.setProperty('--a', i * 36 + 'deg');
    return s;
  }));
  tapLayer.append(burst);
  setTimeout(() => burst.remove(), 900);
});
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('[data-theme] :is(.cat, .detail-panel)');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', e.clientX - r.left + 'px');
  card.style.setProperty('--my', e.clientY - r.top + 'px');
  card.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
  card.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
});

// ===== qr.js =====
// QR コードを作る（規格 ISO/IEC 18004 の手順。誤り訂正レベル L・8ビットバイトモード・マスク 0 だけを使う）
// 流れ：文字 → ビットの列 → 誤り訂正を付ける → マス目に並べる → canvas に描く

// 型番（1〜40、大きいほどマスが多い）ごとの、1ブロックの誤り訂正の長さとブロックの数（規格の表）
const QR_ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const QR_BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];

// 位置合わせの模様（小さい四角）を置く座標
function qrAlign(ver) {
  if (ver === 1) return [];
  const count = Math.floor(ver / 7) + 2;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (count * 2 - 2)) * 2;
  const pos = [6];
  for (let p = ver * 4 + 10; pos.length < count; p -= step) pos.splice(1, 0, p);
  return pos;
}

// その型番に入る全体のバイト数（決まった模様のマスを除く）
function qrTotalBytes(ver) {
  let bits = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const n = Math.floor(ver / 7) + 2;
    bits -= (25 * n - 10) * n - 55;
    if (ver >= 7) bits -= 36;
  }
  return Math.floor(bits / 8);
}
function qrDataBytes(ver) {
  return qrTotalBytes(ver) - QR_ECC[ver] * QR_BLOCKS[ver];
}

// 誤り訂正（リード・ソロモン符号）で使う、GF(256) のかけ算
function gfMul(a, b) {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11D);
    r ^= ((b >>> i) & 1) * a;
  }
  return r;
}
// data を生成多項式で割った余りが、誤り訂正のバイトになる
function rsRemainder(data, length) {
  const gen = Array(length).fill(0);
  gen[length - 1] = 1;
  let root = 1;
  for (let i = 0; i < length; i++) {
    for (let j = 0; j < length; j++) gen[j] = gfMul(gen[j], root) ^ (gen[j + 1] || 0);
    root = gfMul(root, 2);
  }
  const rem = Array(length).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    gen.forEach((g, i) => { rem[i] ^= gfMul(g, factor); });
  }
  return rem;
}

// 文字を、モード・長さ・本文・埋め草の順に並べたバイト列にする
function qrData(bytes, ver) {
  const bits = [];
  const put = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  put(4, 4); // 8ビットバイトモード
  put(bytes.length, ver < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  const capacity = qrDataBytes(ver) * 8;
  put(0, Math.min(4, capacity - bits.length)); // 終わりの印
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xEC; bits.length < capacity; pad ^= 0xEC ^ 0x11) put(pad, 8);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  return out;
}

// ブロックに分けて誤り訂正を付け、各ブロックから1バイトずつ順番に取り出して混ぜる
function qrInterleave(data, ver) {
  const count = QR_BLOCKS[ver];
  const short = Math.floor(data.length / count);
  const longFrom = count - (data.length % count); // ここから後ろのブロックは1バイト長い
  const blocks = [];
  for (let i = 0, at = 0; i < count; i++) {
    const length = short + (i >= longFrom ? 1 : 0);
    blocks.push(data.slice(at, at + length));
    at += length;
  }
  const eccs = blocks.map((b) => rsRemainder(b, QR_ECC[ver]));
  const out = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < QR_ECC[ver]; i++) for (const e of eccs) out.push(e[i]);
  return out;
}

// マス目を作る（grid[y][x] が true なら黒）
function makeQr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let ver = 1;
  while (ver <= 40 && 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 > qrDataBytes(ver) * 8) ver++;
  if (ver > 40) throw new Error('QR コードに入らない長さです');

  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => Array(size).fill(null)); // null はまだ決まっていないマス
  const set = (x, y, dark) => { if (grid[y] && x >= 0 && x < size) grid[y][x] = !!dark; };

  // タイミング（白黒が交互の線）
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // 3つの角の大きい四角（まわりの白い線も含む）
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  }
  // 位置合わせの小さい四角（角の四角と重なる3か所は置かない）
  const align = qrAlign(ver);
  const last = align.length - 1;
  align.forEach((cx, i) => align.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  // 形式の情報（誤り訂正レベル L・マスク 0 のときは、いつもこの15ビット）
  const format = 0x77C4;
  const f = (i) => (format >>> i) & 1;
  for (let i = 0; i <= 5; i++) set(8, i, f(i));
  set(8, 7, f(6)); set(8, 8, f(7)); set(7, 8, f(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, f(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, f(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, f(i));
  set(8, size - 8, true);
  // 型番の情報（型番7以上だけ）
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const info = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, (info >>> i) & 1);
      set(b, a, (info >>> i) & 1);
    }
  }

  // 残りのマスに、右下から2列ずつジグザグにデータを入れる（マスク 0：x+y が偶数のマスは白黒を逆にする）
  const code = qrInterleave(qrData(bytes, ver), ver);
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // 縦のタイミングの列は飛ばす
    const up = ((right + 1) & 2) === 0;
    for (let k = 0; k < size; k++) {
      const y = up ? size - 1 - k : k;
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== null) continue;
        const bit = n < code.length * 8 ? (code[n >>> 3] >>> (7 - (n & 7))) & 1 : 0;
        grid[y][x] = (bit === 1) !== ((x + y) % 2 === 0);
        n++;
      }
    }
  }
  return grid;
}

// まわりに4マスの余白を付けて描く（余白がないと読み取れない）
function drawQr(canvas, text) {
  const grid = makeQr(text);
  const scale = 8;
  canvas.width = canvas.height = (grid.length + 8) * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  grid.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) ctx.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
  }));
}

// ===== line.js =====
// LINE で送る：文章を作り、LINE の共有URLを QR コードにして出す
// 自動では送れない（サーバーと秘密の鍵が必要）ので、最後の送信は人が押す

const MAX_LINE_URL = 1000; // これより長いと QR コードが細かくなり、読み取りにくい

function lineUrl(text) {
  return 'https://line.me/R/share?text=' + encodeURIComponent(text);
}

// 報告1件を1行にする（例：・18:00 山田様 梅→松（佐藤 21:05））
function reportLine(r) {
  const text = [r.orderCustomer, r.detail, r.stockCount !== '' && r.stockCount != null ? '残り' + r.stockCount + '個' : ''].filter(Boolean).join(' ') || '（内容なし）';
  return '・' + text + '（' + r.name + ' ' + r.time + '）';
}

// maxLines は、項目ごとに書き出す件数の上限
function summaryText(maxLines) {
  const reports = todayReports().reverse(); // 古い順
  const lines = ['【ほうれん草】' + dayLabel(dayOf(Date.now())) + 'のまとめ'];
  for (const category of new Set(reports.map((r) => r.category))) {
    const same = reports.filter((r) => r.category === category);
    lines.push('■ ' + category + '（' + same.length + '件）');
    // 「特になし」のように全部内容がない項目は、件数だけでよい
    if (!same.some((r) => r.detail)) continue;
    lines.push(...same.slice(0, maxLines).map(reportLine));
    if (same.length > maxLines) lines.push('・ほか' + (same.length - maxLines) + '件はタブレットで確認');
  }
  const names = unreportedMembers().map((m) => m.name);
  lines.push('未報告：' + (names.join('、') || 'なし'));
  return lines.join('\n');
}

// 長すぎるときは、書き出す件数を減らして短くする
function fitSummary() {
  let max = Math.max(1, todayReports().length);
  while (max > 0 && lineUrl(summaryText(max)).length > MAX_LINE_URL) max--;
  return summaryText(max);
}

function openLine(title, text) {
  const url = lineUrl(text);
  $('line-title').textContent = title;
  $('line-text').textContent = text;
  $('line-link').href = url;
  drawQr($('line-qr'), url);
  $('line-dialog').showModal();
}

$('line-btn').addEventListener('click', () => openLine('今日のまとめを送る', fitSummary()));
// 急ぎの報告：いま報告した1件だけを送る。QR を出している間は秒数を止める
$('line-now-btn').addEventListener('click', () => {
  const r = state.reports[0];
  clearInterval(timer);
  openLine('この報告を送る', '【ほうれん草】急ぎの報告\n■ ' + r.category + '\n' + reportLine(r));
});
$('line-dialog').addEventListener('close', () => { if (state.done) finishDone(); });
$('line-close').addEventListener('click', () => $('line-dialog').close());

// ===== tour.js =====
// 使い方の案内：本物の画面を1か所ずつ光らせて説明する
// 初めて開いたときだけ自動で出る。あとから見るときは「使い方を見る」を押す

const TOUR_EDGE = 12; // 画面の端とのすき間
const TOUR_GAP = 20; // 光らせた所と説明のすき間
let tourSteps = [];
let tourStep = 0; // いま見せている番号

// at は光らせる場所、person は名前を選んだ画面、cat は内容を書く画面で見せるという意味
function openTour() {
  const none = categories.find((c) => !c.detail); // 押すだけで終わる項目
  const write = categories.find((c) => c.detail); // 内容を書く項目
  tourSteps = [
    { title: 'ほうれんそうへようこそ', text: '帰る前に、お店のことをボタンで店長に伝えるアプリです。使い方を30秒で紹介します。' },
    { at: '#staff-list', title: '① 自分の名前を押す', text: '番号やパスワードはいりません。' },
    { at: '#cats', person: true, title: '② 伝えることを選ぶ', text: none ? '何もない日は「' + none.name + '」を押すだけで終わりです。' : 'いちばん近いものを押してください。' },
    ...(write ? [{ at: '#detail-step', person: true, cat: write, title: '③ 内容を入れて報告する', text: quickPicks[write.id] ? 'よく使う言葉は、ボタンを押すだけで入ります。' : '短い言葉で大丈夫です。' }] : []),
    { at: '.card-check', title: '報告はここに並びます', text: '今日まだ報告していない人も、ここで分かります。' },
    { at: '#settings-btn', title: '店長はこのボタンから', text: '今日のまとめを見たり、社員や報告の項目を変えたりできます。' }
  ];
  $('tour').showModal();
  showTourStep(0);
  placeTour();
}

function showTourStep(i) {
  const last = tourSteps.length - 1;
  if (i > last) return $('tour').close();
  tourStep = i;
  const s = tourSteps[i];

  // 後ろの本物の画面を、説明する場面にする（報告はしないので、記録は増えない）
  resetInput();
  if (s.person) state.num = members[0].no;
  if (s.cat) state.detailCat = s.cat.id;
  render();

  $('tour-title').textContent = s.title;
  $('tour-text').textContent = s.text;
  $('tour-dots').replaceChildren(...tourSteps.map((_, j) => el('span', j === i ? 'on' : '')));
  $('tour-skip').hidden = i === last;
  $('tour-back').hidden = i === 0;
  $('tour-next').textContent = i === 0 ? '見てみる' : i === last ? '使ってみる' : '次へ';
  $('tour-next').focus();
  // 縦に長い画面では、光らせる所が上のほうに来るまで動かす
  if (s.at) scrollTo(0, scrollY + document.querySelector(s.at).getBoundingClientRect().top - 90);
}

// 光らせる所と説明の位置を決める。スクロールや画面の回転にも付いていくように、開いている間は毎回測り直す
function placeTour() {
  if (!$('tour').open) return;
  requestAnimationFrame(placeTour);
  const at = tourSteps[tourStep].at;
  const light = $('tour-light');
  const card = $('tour-card');
  const { clientWidth: width, clientHeight: height } = $('tour'); // 画面の大きさ（スクロールバーを除く）
  const maxX = width - card.offsetWidth - TOUR_EDGE;
  const maxY = height - card.offsetHeight - TOUR_EDGE;
  light.classList.toggle('off', !at);
  if (!at) { // 最初のあいさつは、画面の真ん中に出す
    placeBox(light, width / 2, height / 2, width / 2, height / 2);
    return placeBox(card, (width - card.offsetWidth) / 2, (height - card.offsetHeight) / 2);
  }

  const r = document.querySelector(at).getBoundingClientRect();
  // 光らせた所の真ん中にそろえる（画面からはみ出すときは、端で止める）
  const x = Math.max(TOUR_EDGE, Math.min(r.left + r.width / 2 - card.offsetWidth / 2, maxX));
  const y = Math.max(TOUR_EDGE, Math.min(r.top + r.height / 2 - card.offsetHeight / 2, maxY));
  // 下・上・左・右の順に、説明が画面に入る所を探す。どこにも入らなければ、画面のいちばん下に重ねる
  const place = [
    [x, r.bottom + TOUR_GAP],
    [x, r.top - TOUR_GAP - card.offsetHeight],
    [r.left - TOUR_GAP - card.offsetWidth, y],
    [r.right + TOUR_GAP, y]
  ].find(([px, py]) => px >= TOUR_EDGE && px <= maxX && py >= TOUR_EDGE && py <= maxY);
  placeBox(card, ...(place || [x, maxY]));
  const bottom = place ? height : maxY - TOUR_GAP / 2; // 重ねるときは、説明の上までを光らせる
  placeBox(light, Math.max(r.left - 8, 6), Math.max(r.top - 8, 6), Math.min(r.right + 8, width - 6), Math.min(r.bottom + 8, bottom - 6));
}
function placeBox(box, left, top, right, bottom) {
  box.style.left = left + 'px';
  box.style.top = top + 'px';
  if (right == null) return; // 説明の大きさは、文の長さで決まる
  box.style.width = right - left + 'px';
  box.style.height = bottom - top + 'px';
}

$('tour-next').addEventListener('click', () => showTourStep(tourStep + 1));
$('tour-light').addEventListener('click', () => showTourStep(tourStep + 1)); // 光っている所を押しても進む
$('tour-back').addEventListener('click', () => showTourStep(tourStep - 1));
$('tour-skip').addEventListener('click', () => $('tour').close());
// 最後まで見ても、スキップや Esc で閉じても、次からは自動で出さない
$('tour').addEventListener('close', () => {
  save('horenso-tour', true);
  resetInput();
  render();
  scrollTo(0, 0);
});
$('tour-btn').addEventListener('click', openTour);
if (!load('horenso-tour', (v) => v === true, () => false)) openTour();

// ===== スマッシュヒット演出 =====
// 確認事項が増えた時だけスマッシュヒット演出を出す（動きとタイミングは style.css）
// app.js は入力のたびに一覧を作り直すので、件数が増えたかどうかで追加を見分ける
{
  const fx = $('fx');
  const main = document.querySelector('.main');
  const colors = ['#FF4F9A', '#FFD93B', '#7FE3C4', '#B79CFF', '#FFA98F'];
  let count = state.reports.length;

  new MutationObserver(() => {
    const added = state.reports.length > count;
    count = state.reports.length;
    fx.replaceChildren();
    main.classList.toggle('smash', added);
    if (!added) return;

    const row = $('reports').querySelector('.report'); // 一番上は日付の見出しなので、最初の報告を探す
    if (document.body.dataset.theme) { // 標準以外は、見た目ごとの完了画面（themes.css）で祝う
      main.classList.remove('smash');
      row.classList.add('fresh');
      $('reports').scrollTop = 0;
      return;
    }
    row.scrollIntoView({ block: 'nearest' });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // 一覧の枠で切れないように、複製を最前面で飛ばして最後に本物と入れ替える
    const r = row.getBoundingClientRect();
    fx.style.setProperty('--x', r.left + r.width / 2 + 'px');
    fx.style.setProperty('--y', r.top + r.height / 2 + 'px');
    const ghost = row.cloneNode(true);
    ghost.classList.add('fx-card');
    ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;

    // \uFE0E は iOS / Android で ♥ が絵文字になるのを防ぐ
    const bits = Array.from({ length: 36 }, (_, i) => {
      const b = el('span', 'fx-bit', ['★', '♥\uFE0E', '●'][i % 3]);
      b.style.setProperty('--a', i * 10 + Math.random() * 10 + 'deg');
      b.style.setProperty('--d', 180 + Math.random() * 380 + 'px');
      b.style.fontSize = 16 + Math.random() * 30 + 'px';
      b.style.color = colors[i % colors.length];
      return b;
    });
    fx.append(el('div', 'fx-dim'), el('div', 'fx-lines'), el('div', 'fx-flash'), el('div', 'fx-ring'), el('div', 'fx-ring late'),
      ...bits, ghost, el('div', 'fx-text', 'ナイス報告!!'));
  }).observe($('reports'), { childList: true });
}
