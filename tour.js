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
