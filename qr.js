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
