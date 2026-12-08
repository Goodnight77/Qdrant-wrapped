import { avatarUrl, evidenceBadge, summaryStats, summaryTrace } from './presentation.js';
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error('Your profile image could not load. Please retry the download.'));
    image.src = src;
  });
}

export async function createCardImage(card, view = 'archetype') {
  const [logo, portrait] = await Promise.all([
    loadImage('./assets/qdrant-logo.svg'),
    card.demo
      ? Promise.resolve(null)
      : loadImage(`/api/avatar/${encodeURIComponent(card.user.login)}`).catch(() =>
          loadImage(avatarUrl(card.user.login)),
        ),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14182a';
  ctx.fillRect(0, 0, 1080, 1350);
  const glow = ctx.createRadialGradient(540, 660, 20, 540, 660, 600);
  glow.addColorStop(0, '#38213f');
  glow.addColorStop(1, '#14182a');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.fillStyle = '#53516c';
  for (let x = 35; x < 1080; x += 38)
    for (let y = 35; y < 1350; y += 38) {
      ctx.beginPath();
      ctx.arc(x, y, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.drawImage(logo, 70, 65, 225, 60);
  ctx.strokeStyle = '#59516f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(320, 72);
  ctx.lineTo(320, 118);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui';
  ctx.fillText('Wrapped', 345, 108);
  if (card.demo) {
    ctx.font = '20px system-ui';
    ctx.fillText('EXAMPLE', 820, 105);
  }
  function wrap(text, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  if (view === 'summary') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(112, 270, 42, 0, Math.PI * 2);
    ctx.clip();
    if (portrait) ctx.drawImage(portrait, 70, 228, 84, 84);
    else {
      ctx.fillStyle = '#dc244c';
      ctx.fillRect(70, 228, 84, 84);
    }
    ctx.restore();
    ctx.fillStyle = '#b9bfd6';
    ctx.font = '24px monospace';
    ctx.fillText(`@${card.user.login} is a`, 175, 280, 830);
    ctx.fillStyle = '#eadfff';
    ctx.font = 'bold 72px system-ui';
    let y = 405;
    for (const line of wrap(card.archetype[0], 940)) {
      ctx.fillText(line, 70, y);
      y += 82;
    }
    ctx.font = '500 27px system-ui';
    ctx.fillStyle = '#e7e7f3';
    y += 10;
    for (const line of wrap(card.archetype[1], 920)) {
      ctx.fillText(line, 70, y);
      y += 37;
    }
    y += 26;
    summaryStats(card).forEach(([value, label], index) => {
      const x = 70 + index * 318;
      ctx.fillStyle = '#292b49';
      ctx.beginPath();
      ctx.roundRect(x, y, 304, 125, 15);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 52px system-ui';
      ctx.fillText(String(value), x + 20, y + 62);
      ctx.fillStyle = '#b9bfd6';
      ctx.font = '21px system-ui';
      ctx.fillText(label, x + 20, y + 100);
    });
    y += 160;
    ctx.fillStyle = '#191c32';
    ctx.beginPath();
    ctx.roundRect(70, y, 940, 260, 18);
    ctx.fill();
    ctx.fillStyle = '#a9a2c9';
    ctx.font = '18px monospace';
    ctx.fillText('YOUR CONTRIBUTION TRAIL', 96, y + 37);
    ctx.font = '21px monospace';
    summaryTrace(card).forEach(([label, value], index) => {
      const row = y + 85 + index * 43;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#b9bfd6';
      ctx.fillText(label, 96, row);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.fillText(value, 984, row, 580);
    });
  } else {
    ctx.beginPath();
    ctx.arc(540, 305, 102, 0, Math.PI * 2);
    ctx.fillStyle = '#dc244c';
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, 305, 95, 0, Math.PI * 2);
    ctx.clip();
    if (portrait) ctx.drawImage(portrait, 445, 210, 190, 190);
    else {
      ctx.fillStyle = '#24283e';
      ctx.fillRect(445, 210, 190, 190);
      ctx.fillStyle = '#ff98af';
      ctx.font = 'bold 90px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Q', 540, 338);
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9bfd6';
    ctx.font = '25px monospace';
    ctx.fillText(`@${card.user.login} is a`, 540, 465, 940);
    ctx.strokeStyle = '#c7baff';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(540, 510);
    ctx.lineTo(580, 533);
    ctx.lineTo(540, 556);
    ctx.lineTo(500, 533);
    ctx.closePath();
    ctx.moveTo(500, 550);
    ctx.lineTo(540, 573);
    ctx.lineTo(580, 550);
    ctx.moveTo(500, 567);
    ctx.lineTo(540, 590);
    ctx.lineTo(580, 567);
    ctx.stroke();
    ctx.font = 'bold 94px system-ui';
    ctx.fillStyle = '#eadfff';
    ctx.shadowColor = '#6047ff55';
    ctx.shadowBlur = 40;
    const titleLines = wrap(card.archetype[0], 920);
    let y = 710;
    for (const line of titleLines) {
      ctx.fillText(line, 540, y);
      y += 104;
    }
    ctx.shadowBlur = 0;
    ctx.font = '500 29px system-ui';
    ctx.fillStyle = '#e7e7f3';
    y += 15;
    for (const line of wrap(card.archetype[1], 850)) {
      ctx.fillText(line, 540, y);
      y += 40;
    }
    y += 30;
    ctx.font = '22px monospace';
    const badge = evidenceBadge(card);
    const width = Math.min(920, ctx.measureText(badge).width + 40);
    ctx.fillStyle = '#2b2b4b';
    ctx.beginPath();
    ctx.roundRect(540 - width / 2, y - 27, width, 48, 8);
    ctx.fill();
    ctx.fillStyle = '#ded6ff';
    ctx.fillText(badge, 540, y + 5, 880);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ece7f6';
  ctx.font = 'bold 21px system-ui';
  ctx.fillText(card.period === 'all' ? 'THE JOURNEY SO FAR' : card.period, 70, 1255);
  ctx.textAlign = 'right';
  ctx.fillText('#QdrantWrapped', 1010, 1255);
  ctx.font = '18px system-ui';
  ctx.fillStyle = '#929bb3';
  ctx.fillText('Community edition', 1010, 1290);
  ctx.textAlign = 'left';
  ctx.fillText('Qdrant Wrapped', 70, 1290);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Image export failed. Please try again.');

  return blob;
}
