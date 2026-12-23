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
