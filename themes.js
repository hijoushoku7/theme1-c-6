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
