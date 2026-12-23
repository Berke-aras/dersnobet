// PNG kart, WhatsApp metni, A4 resmi imza föyü, güncel nöbet çizelgesi ve Excel raporu üretici.
import { DAY_NAMES, formatDateTr, formatPeriodsRange } from './core.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = cur + ' ' + words[i];
    if (ctx.measureText(next).width <= maxW) cur = next;
    else { lines.push(cur); cur = words[i]; }
  }
  lines.push(cur);
  return lines;
}

export function sortAssignments(list, sortKey = 'period', dir = 'asc') {
  const copy = [...(list || [])];
  const mult = dir === 'desc' ? -1 : 1;
  copy.sort((a, b) => {
    if (sortKey === 'name') {
      return mult * ((a.assigned_teacher_name || '').localeCompare(b.assigned_teacher_name || '', 'tr') || a.period - b.period);
    }
    if (sortKey === 'class') {
      return mult * ((a.class_name || '').localeCompare(b.class_name || '', 'tr', { numeric: true }) || a.period - b.period);
    }
    return mult * (a.period - b.period || (a.class_name || '').localeCompare(b.class_name || '', 'tr', { numeric: true }) || (a.assigned_teacher_name || '').localeCompare(b.assigned_teacher_name || '', 'tr'));
  });
  return copy;
}

const isWatermarked = (data, opts) => Boolean(opts?.watermarked ?? data?.license?.watermarked);

const WM_SVG_DATA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='170'%3E%3Ctext x='10' y='110' transform='rotate(-28 130 85)' font-family='Arial' font-weight='700' font-size='26' fill='rgba(217,68,58,0.22)'%3EDENEME S%C3%9CR%C3%9CM%C3%9C%3C/text%3E%3C/svg%3E";

// 2x Retina WhatsApp / Pano PNG Kartı
export function renderAssignmentCardCanvas(dayData, opts = {}) {
  const scale = opts.scale || 2;
  const wm = isWatermarked(dayData, opts);
  const W = 720;
  const pad = 28;
  const color = opts.color || dayData.org?.settings?.cardColor || '#1b7f4b';
  const showDuty = opts.showDutyChanges ?? dayData.org?.settings?.showDutyChangesOnCard ?? true;
  const showPeriods = opts.showLeavePeriods ?? dayData.org?.settings?.showLeavePeriodsOnCard ?? true;
  const rows = sortAssignments(dayData.activeAssignments || [], opts.sortKey || 'period', opts.sortDir || 'asc');
  const absent = dayData.absentTeachers || [];
  const dutySubs = showDuty ? (dayData.dutySubstitutions || []) : [];

  const fontFam = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  const measure = document.createElement('canvas').getContext('2d');

  // Dinamik satır yükseklikleri hesapla
  const rowFont = `500 22px ${fontFam}`;
  const hdrFont = `700 22px ${fontFam}`;
  const titleFont = `700 26px ${fontFam}`;
  const colNameW = 360;
  const absNameW = 320;
  const absReasonW = 260;

  measure.font = rowFont;
  const lessonHeights = rows.map(r => Math.max(46, wrapText(measure, r.assigned_teacher_name, colNameW).length * 29 + 16));
  const dutyHeights = dutySubs.map(d => Math.max(44, wrapText(measure, `${d.location} → ${d.substitute_teacher_name}`, W - 120).length * 28 + 16));
  const absentHeights = absent.map(a => {
    const label = (!a.fullDay && showPeriods) ? `${a.name} (${formatPeriodsRange(a.periods)})` : a.name;
    const nl = wrapText(measure, label, absNameW).length;
    const rl = wrapText(measure, a.reason, absReasonW).length;
    return Math.max(42, Math.max(nl, rl) * 28 + 14);
  });

  const bannerH = 68;
  const cardTop = bannerH + 22;
  let innerY = 24;
  innerY += 46; // tablo başlık
  innerY += rows.length ? lessonHeights.reduce((s, h) => s + h, 0) : 56;
  if (dutySubs.length) {
    innerY += 22 + 46 + 12 + dutyHeights.reduce((s, h) => s + h, 0);
  }
  innerY += 22 + 46 + 14; // GELEMEYENLER bandı
  innerY += absent.length ? absentHeights.reduce((s, h) => s + h, 0) : 50;
  innerY += 26;

  const schoolFooterH = 38;
  const H = cardTop + innerY + 24 + schoolFooterH;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  // Arka plan
  ctx.fillStyle = '#f8f9fb';
  ctx.fillRect(0, 0, W, H);

  // Üst yeşil başlık bandı
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.12)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color;
  roundRect(ctx, 18, 12, W - 36, bannerH - 8, 10);
  ctx.fill();
  ctx.restore();

  const dateLabel = formatDateTr(dayData.date).card;
  ctx.fillStyle = '#ffffff';
  ctx.font = titleFont;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${dateLabel} Günü Görevlendirilenler`, W / 2, 12 + (bannerH - 8) / 2 + 1);

  // Beyaz ana kart
  const cardX = pad;
  const cardW = W - pad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,50,0.08)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cardX, cardTop, cardW, innerY, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5e8ef';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Tablo başlıkları
  let y = cardTop + 26;
  const xName = cardX + 34;
  const xPeriod = cardX + 430;
  const xClass = cardX + 558;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = hdrFont;
  ctx.fillStyle = '#9f1d2e';
  const arrowName = opts.sortKey === 'name' ? (opts.sortDir === 'desc' ? '↓ ' : '↑ ') : '';
  const arrowPeriod = opts.sortKey === 'period' ? (opts.sortDir === 'desc' ? '↓ ' : '↑ ') : '';
  const arrowClass = opts.sortKey === 'class' ? (opts.sortDir === 'desc' ? '↓ ' : '↑ ') : '';

  const drawUnderlineText = (txt, x, yc, align = 'left') => {
    ctx.textAlign = align;
    ctx.fillText(txt, x, yc);
    const w = ctx.measureText(txt).width;
    const sx = align === 'center' ? x - w / 2 : x;
    ctx.beginPath();
    ctx.moveTo(sx, yc + 13);
    ctx.lineTo(sx + w, yc + 13);
    ctx.strokeStyle = '#9f1d2e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  drawUnderlineText(`${arrowName}Görevli İsmi`, xName, y + 14, 'left');
  drawUnderlineText(`${arrowPeriod}Ders`, xPeriod, y + 14, 'center');
  drawUnderlineText(`${arrowClass}Sınıf`, xClass, y + 14, 'center');
  y += 46;

  // Görevlendirme satırları
  ctx.font = rowFont;
  if (!rows.length) {
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'center';
    ctx.fillText('Bu gün için görevlendirme bulunmuyor.', W / 2, y + 26);
    y += 56;
  } else {
    rows.forEach((r, idx) => {
      const h = lessonHeights[idx];
      if (idx % 2 === 1) {
        ctx.fillStyle = 'rgba(243,245,248,0.65)';
        ctx.fillRect(cardX + 16, y, cardW - 32, h);
      }
      const lines = wrapText(ctx, r.assigned_teacher_name, colNameW);
      ctx.fillStyle = '#1f2937';
      ctx.textAlign = 'left';
      lines.forEach((ln, li) => {
        ctx.fillText(ln, xName, y + (h / 2) + (li - (lines.length - 1) / 2) * 26);
      });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111827';
      ctx.fillText(String(r.period), xPeriod, y + h / 2);
      ctx.fillStyle = '#374151';
      ctx.fillText(String(r.class_name || ''), xClass, y + h / 2);
      y += h;
    });
  }

  // Nöbet değişiklikleri bandı
  if (dutySubs.length) {
    y += 18;
    ctx.fillStyle = '#214d7c';
    ctx.fillRect(cardX + 26, y, cardW - 52, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 22px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.fillText('NÖBET DEĞİŞİKLİKLERİ', W / 2, y + 22);
    y += 50;
    ctx.font = `500 20px ${fontFam}`;
    dutySubs.forEach((d, idx) => {
      const h = dutyHeights[idx];
      const txt = `${d.location}: ${d.substitute_teacher_name} (${d.absent_teacher_name} yerine)`;
      const lines = wrapText(ctx, txt, cardW - 72);
      ctx.fillStyle = '#1f2937';
      ctx.textAlign = 'left';
      lines.forEach((ln, li) => {
        ctx.fillText(ln, xName, y + (h / 2) + (li - (lines.length - 1) / 2) * 24);
      });
      y += h;
    });
  }

  // GELEMEYENLER bandı
  y += 18;
  ctx.fillStyle = color;
  ctx.fillRect(cardX + 26, y, cardW - 52, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${fontFam}`;
  ctx.textAlign = 'center';
  const glText = 'GELEMEYENLER';
  ctx.fillText(glText, W / 2, y + 23);
  const gw = ctx.measureText(glText).width;
  ctx.beginPath();
  ctx.moveTo(W / 2 - gw / 2, y + 36);
  ctx.lineTo(W / 2 + gw / 2, y + 36);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  y += 56;

  // Gelemeyenler satırları
  ctx.font = rowFont;
  if (!absent.length) {
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'center';
    ctx.fillText('Gelemeyen öğretmen bulunmuyor.', W / 2, y + 22);
    y += 50;
  } else {
    absent.forEach((a, idx) => {
      const h = absentHeights[idx];
      const label = (!a.fullDay && showPeriods) ? `${a.name} (${formatPeriodsRange(a.periods)})` : a.name;
      const nLines = wrapText(ctx, label, absNameW);
      const rLines = wrapText(ctx, a.reason, absReasonW);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1f2937';
      nLines.forEach((ln, li) => ctx.fillText(ln, xName, y + (h / 2) + (li - (nLines.length - 1) / 2) * 26));
      ctx.fillStyle = '#374151';
      rLines.forEach((ln, li) => ctx.fillText(ln, cardX + 372, y + (h / 2) + (li - (rLines.length - 1) / 2) * 26));
      y += h;
    });
  }

  // Alt okul adı
  ctx.fillStyle = wm ? '#b91c1c' : '#6b7280';
  ctx.font = `600 15px ${fontFam}`;
  ctx.textAlign = 'center';
  ctx.fillText(wm ? `${dayData.org?.name || 'DersNöbet'} — DENEME SÜRÜMÜ (Lisanssız Önizleme)` : (dayData.org?.name || 'DersNöbet'), W / 2, H - 22);

  // Deneme sürümü filigranı (döşemeli + orta büyük çapraz damga)
  if (wm) {
    ctx.save();
    ctx.fillStyle = 'rgba(217, 68, 58, 0.22)';
    ctx.font = `700 28px ${fontFam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let wy = -40; wy < H + 120; wy += 160) {
      for (let wx = -60; wx < W + 140; wx += 270) {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(-28 * Math.PI / 180);
        ctx.fillText('DENEME SÜRÜMÜ', 0, 0);
        ctx.restore();
      }
    }
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-30 * Math.PI / 180);
    ctx.fillStyle = 'rgba(217, 68, 58, 0.28)';
    ctx.font = `800 50px ${fontFam}`;
    ctx.fillText('DENEME SÜRÜMÜ · DERSNÖBET', 0, 0);
    ctx.restore();
  }

  return canvas;
}

export async function downloadOrShareCard(dayData, opts = {}, mode = 'download') {
  const canvas = renderAssignmentCardCanvas(dayData, opts);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const fname = `gorevlendirme-${dayData.date}.png`;
  if (mode === 'share' && navigator.canShare) {
    const file = new File([blob], fname, { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `${formatDateTr(dayData.date).card} Görevlendirme` });
      return { shared: true };
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { downloaded: true };
}

export function formatWhatsAppText(dayData, opts = {}) {
  const wm = isWatermarked(dayData, opts);
  const dateLabel = formatDateTr(dayData.date).card;
  const rows = sortAssignments(dayData.activeAssignments || [], opts.sortKey || 'period', opts.sortDir || 'asc');
  const lines = [];
  if (wm) lines.push('⚠️ *[DENEME SÜRÜMÜ — DersNöbet]*', '');
  lines.push(`*${dateLabel} Günü Görevlendirilenler*`);
  if (dayData.org?.name) lines.push(dayData.org.name);
  lines.push('');
  if (rows.length) {
    for (const r of rows) {
      lines.push(`• ${r.period}. ders | *${r.class_name}* → ${r.assigned_teacher_name}`);
    }
  } else {
    lines.push('• Görevlendirme bulunmuyor.');
  }
  if (dayData.dutySubstitutions?.length) {
    lines.push('', '*NÖBET DEĞİŞİKLİKLERİ*');
    for (const d of dayData.dutySubstitutions) {
      lines.push(`• ${d.location}: *${d.substitute_teacher_name}* (${d.absent_teacher_name} yerine)`);
    }
  }
  lines.push('', '*GELEMEYENLER*');
  if (dayData.absentTeachers?.length) {
    for (const a of dayData.absentTeachers) {
      const pTxt = !a.fullDay ? ` (${formatPeriodsRange(a.periods)})` : '';
      lines.push(`• ${a.name}${pTxt} — ${a.reason}`);
    }
  } else {
    lines.push('• Yok');
  }
  if (wm) lines.push('', '_Deneme sürümü çıktısı — Lisanssız önizleme._');
  return lines.join('\n');
}

// Kişiye özel WhatsApp görev bildirim mesajları
export function buildPersonalMessages(dayData) {
  const wm = isWatermarked(dayData);
  const dateLabel = formatDateTr(dayData.date).card;
  const bellList = (dayData.day === 5 ? dayData.org?.settings?.bellSchedule?.fri : dayData.org?.settings?.bellSchedule?.mon_thu) || [];
  const bellMap = new Map(bellList.map(b => [+b.period, `${b.start}–${b.end}`]));
  const byTeacher = new Map();

  const ensure = (tid, name, phone) => {
    const id = String(tid || name);
    if (!byTeacher.has(id)) {
      byTeacher.set(id, { teacher_id: tid, name: name || '', phone: phone || '', lessons: [], duties: [] });
    }
    const entry = byTeacher.get(id);
    if (!entry.phone && phone) entry.phone = phone;
    return entry;
  };

  for (const r of sortAssignments(dayData.activeAssignments || [], 'period', 'asc')) {
    const e = ensure(r.assigned_teacher_id, r.assigned_teacher_name, r.assigned_teacher_phone);
    e.lessons.push(r);
  }
  for (const d of (dayData.dutySubstitutions || [])) {
    if (!d.substitute_teacher_name) continue;
    const e = ensure(d.substitute_teacher_id, d.substitute_teacher_name, d.substitute_teacher_phone);
    e.duties.push(d);
  }

  return [...byTeacher.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    .map(entry => {
      const msg = [];
      if (wm) msg.push('⚠️ *[DENEME SÜRÜMÜ — DersNöbet]*');
      msg.push(`Sayın *${entry.name}*,`);
      msg.push(`*${dateLabel}* tarihli görevlendirmeniz:`);
      if (entry.lessons.length) {
        msg.push('');
        for (const l of entry.lessons) {
          const bt = bellMap.get(+l.period);
          const kind = l.paid === 0 ? ' (Gözetim)' : ' (Ek Ders)';
          msg.push(`• ${l.period}. ders${bt ? ` (${bt})` : ''} — *${l.class_name}*${l.subject_code ? ` ${l.subject_code}` : ''}${kind}`);
        }
      }
      if (entry.duties.length) {
        msg.push('');
        for (const d of entry.duties) {
          msg.push(`• Yedek Nöbet: *${d.location}* (${d.absent_teacher_name} yerine)`);
        }
      }
      if (dayData.org?.name) msg.push('', dayData.org.name);
      return { ...entry, text: msg.join('\n') };
    });
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function openPrintDoc(html) {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) return alert('Yazdırma penceresi açılamadı. Tarayıcı açılır pencere engelleyicisini kontrol edin.');
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}

const PRINT_WM_CSS = `
  body.wm { position: relative; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .wm-bg { position: fixed; inset: 0; pointer-events: none; z-index: 9999; background-repeat: repeat; background-image: url("${WM_SVG_DATA}"); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .wm-center { position: fixed; left: -10%; right: -10%; top: 42%; text-align: center; transform: rotate(-30deg); font-size: 46pt; font-weight: 800; color: rgba(217,68,58,0.22); pointer-events: none; z-index: 10000; letter-spacing: 3px; }
  .wm-top { background: #b91c1c; color: #fff; text-align: center; font-weight: 700; font-size: 9.5pt; padding: 5px 8px; margin-bottom: 10px; border-radius: 3px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
`;
const PRINT_WM_HTML = `<div class="wm-bg"></div><div class="wm-center">DENEME SÜRÜMÜ</div><div class="wm-top">DENEME SÜRÜMÜ — Lisanssız Önizleme</div>`;

// Resmi A4 Günlük Görevlendirme Tebliğ / İmza Föyü
export function printOfficialSheet(dayData) {
  const wm = isWatermarked(dayData);
  const org = dayData.org || {};
  const dInfo = formatDateTr(dayData.date);
  const rows = sortAssignments(dayData.activeAssignments || [], 'period', 'asc');
  const dutySubs = dayData.dutySubstitutions || [];
  const absent = dayData.absentTeachers || [];

  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Görevlendirme İmza Föyü - ${esc(dayData.date)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 11pt; }
    .head { text-align: center; line-height: 1.35; margin-bottom: 14px; font-weight: bold; }
    .meta { display: flex; justify-content: space-between; margin: 10px 0; font-size: 10.5pt; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; }
    th, td { border: 1px solid #222; padding: 6px 8px; text-align: left; }
    th { background: #efefef; font-size: 10pt; }
    h3 { font-size: 11pt; margin: 16px 0 6px; }
    .sign { margin-top: 34px; display: flex; justify-content: flex-end; }
    .sign > div { text-align: center; min-width: 220px; }
    ${wm ? PRINT_WM_CSS : ''}
  </style></head><body class="${wm ? 'wm' : ''}">
  ${wm ? PRINT_WM_HTML : ''}
  <div class="head">T.C.<br>${esc(org.district || '')}<br>${esc(org.name || '')}<br>GÜNLÜK BOŞ DERS GÖREVLENDİRME VE TEBLİĞ ÇİZELGESİ</div>
  <div class="meta"><span><strong>Tarih:</strong> ${esc(dInfo.full)}</span><span><strong>Toplam Görev:</strong> ${rows.length} ders saati</span></div>
  <table>
    <thead><tr><th style="width:36px">S.No</th><th style="width:52px">Ders</th><th style="width:70px">Sınıf</th><th>Görevlendirilen Öğretmen</th><th>Gelmeyen Öğretmen / Nedeni</th><th style="width:74px">Nitelik</th><th style="width:110px">İmza</th></tr></thead>
    <tbody>
      ${rows.length ? rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.period)}.</td><td>${esc(r.class_name)}</td><td>${esc(r.assigned_teacher_name)}</td><td>${esc(r.absent_teacher_name)} (${esc(r.absent_reason || 'İzinli')})</td><td>${r.paid === 0 ? 'Gözetim' : 'Ek Ders'}</td><td>&nbsp;</td></tr>`).join('') : '<tr><td colspan="7" style="text-align:center">Görevlendirme bulunmuyor.</td></tr>'}
    </tbody>
  </table>
  ${dutySubs.length ? `<h3>Yedek Nöbet Görevlendirmeleri</h3><table><thead><tr><th>Nöbet Yeri</th><th>Asıl Nöbetçi</th><th>Görevlendirilen Yedek Nöbetçi</th><th style="width:120px">İmza</th></tr></thead><tbody>${dutySubs.map(d => `<tr><td>${esc(d.location)}</td><td>${esc(d.absent_teacher_name)}</td><td>${esc(d.substitute_teacher_name)}</td><td>&nbsp;</td></tr>`).join('')}</tbody></table>` : ''}
  <h3>Gelmeyen Öğretmenler</h3>
  <table><thead><tr><th>Adı Soyadı</th><th>Süre</th><th>Nedeni</th></tr></thead><tbody>
    ${absent.length ? absent.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(a.periodsLabel)}</td><td>${esc(a.reason)}</td></tr>`).join('') : '<tr><td colspan="3" style="text-align:center">Gelemeyen öğretmen yok.</td></tr>'}
  </tbody></table>
  <p style="font-size:10pt">Yukarıda belirtilen tarih ve ders saatlerinde görevlendirilen öğretmenlerin ilgili sınıflara derse girmeleri hususunda gereğini rica ederim.</p>
  <div class="sign"><div>${esc(dInfo.full.split(' ')[0])}<br><strong>${esc(org.principal || 'Okul Müdürü')}</strong><br>Okul Müdürü</div></div>
  </body></html>`;
  openPrintDoc(html);
}

// A4 Güncel Günlük Nöbet Çizelgesi
export function printDutyRoster(dayData) {
  const wm = isWatermarked(dayData);
  const org = dayData.org || {};
  const dInfo = formatDateTr(dayData.date);
  const roster = dayData.dayDutyRoster || [];
  const grouped = new Map();
  for (const r of roster) {
    if (!grouped.has(r.location)) grouped.set(r.location, []);
    grouped.get(r.location).push(r);
  }
  const rowsHtml = [...grouped.entries()].map(([loc, items]) => `<tr>
    <td><strong>${esc(loc)}</strong></td>
    <td>${items.map(it => it.absent ? `<span style="text-decoration:line-through;color:#888">${esc(it.teacher_name)}</span> (${esc(it.reason || 'İzinli')})` : esc(it.teacher_name)).join('<br>')}</td>
    <td>${items.filter(it => it.absent).map(it => it.substitute_teacher_name ? `<strong>${esc(it.substitute_teacher_name)}</strong>` : '<span style="color:#c00">Atanmadı</span>').join('<br>') || '—'}</td>
  </tr>`).join('');

  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Günlük Nöbet Çizelgesi - ${esc(dayData.date)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 11pt; }
    .head { text-align: center; line-height: 1.35; margin-bottom: 14px; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th, td { border: 1px solid #222; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #efefef; }
    .rules { font-size: 9.5pt; line-height: 1.45; margin-top: 16px; }
    .sign { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sign > div { text-align: center; min-width: 220px; }
    ${wm ? PRINT_WM_CSS : ''}
  </style></head><body class="${wm ? 'wm' : ''}">
  ${wm ? PRINT_WM_HTML : ''}
  <div class="head">T.C.<br>${esc(org.district || '')}<br>${esc(org.name || '')}<br>GÜNCEL NÖBET ÇİZELGESİ (${esc(DAY_NAMES[dayData.day] || '')} — ${esc(dInfo.full.split(' ')[0])})</div>
  <table>
    <thead><tr><th style="width:28%">Nöbet Yeri</th><th style="width:38%">Asıl Nöbetçi</th><th style="width:34%">Yedek Görevlendirilen</th></tr></thead>
    <tbody>${rowsHtml || '<tr><td colspan="3" style="text-align:center">Bu gün için nöbet kaydı bulunmuyor.</td></tr>'}</tbody>
  </table>
  <div class="rules"><strong>NÖBETÇİ ÖĞRETMENLERİN GÖREVLERİ:</strong><br>
  1- Nöbet başlama saatinde okulda bulunmak ve günlük vakit çizelgesini uygulamak.<br>
  2- Öğretmeni gelmeyen sınıfları okul yönetimine bildirmek ve görevlendirildiği derslerde müfredatı işlemek.<br>
  3- Teneffüs ve öğle aralarında sorumlu olduğu kat/bahçe/giriş alanlarında öğrencilerin güvenliğini sağlamak.<br>
  4- Koridor, bahçe, tuvalet ve ortak alanların temizlik ile düzen kontrollerini yürütmek.<br>
  5- Ziyaretçi ve okul giriş-çıkış düzenini takip etmek, şüpheli durumları idareye derhal bildirmek.<br>
  6- Acil durum, sağlık sorunu veya disiplin olaylarında gerekli ilk müdahale ve yönlendirmeyi yapmak.<br>
  7- Nöbet görevini devretmeden okuldan ayrılmamak ve önemli aksaklıkları nöbetçi idareciye iletmek.<br>
  8- Nöbet sonunda okul nöbet defterine günün önemli olay, tedbir ve gözlemlerini yazıp imzalamak.</div>
  <div class="sign"><div>${esc(dInfo.full.split(' ')[0])}<br><strong>${esc(org.principal || 'Okul Müdürü')}</strong><br>Okul Müdürü</div></div>
  </body></html>`;
  openPrintDoc(html);
}

// A4 Kesilebilir Bireysel Görevlendirme Tebliğ Fişleri
export function printTeacherSlips(dayData) {
  const wm = isWatermarked(dayData);
  const org = dayData.org || {};
  const dInfo = formatDateTr(dayData.date);
  const msgs = buildPersonalMessages(dayData);
  const bellList = (dayData.day === 5 ? org.settings?.bellSchedule?.fri : org.settings?.bellSchedule?.mon_thu) || [];
  const bellMap = new Map(bellList.map(b => [+b.period, `${b.start}–${b.end}`]));

  const slipsHtml = msgs.length ? msgs.map(m => `<div class="slip">
    <div class="s-head"><strong>${esc(org.name || 'Okul Müdürlüğü')}</strong><span>${esc(dInfo.full)}</span></div>
    <div class="s-title">GÖREVLENDİRME TEBLİĞ FİŞİ — <strong>${esc(m.name)}</strong></div>
    ${m.lessons.length ? `<table><thead><tr><th>Ders</th><th>Saat</th><th>Sınıf</th><th>Ders Kodu</th><th>Gelmeyen</th><th>Nitelik</th></tr></thead><tbody>
      ${m.lessons.map(l => `<tr><td>${esc(l.period)}.</td><td>${esc(bellMap.get(+l.period) || '—')}</td><td><strong>${esc(l.class_name)}</strong></td><td>${esc(l.subject_code || '—')}</td><td>${esc(l.absent_teacher_name)}</td><td>${l.paid === 0 ? 'Gözetim' : 'Ek Ders'}</td></tr>`).join('')}
    </tbody></table>` : ''}
    ${m.duties.length ? `<div class="s-duty"><strong>Yedek Nöbet Görevi:</strong> ${m.duties.map(d => `${esc(d.location)} (${esc(d.absent_teacher_name)} yerine)`).join(' · ')}</div>` : ''}
    <p class="s-note">Yukarıda belirtilen ders saatlerinde ilgili sınıflarda müfredatı uygulayarak derse girmeniz / yedek nöbet görevini yürütmeniz hususunda gereğini rica ederim.</p>
    <div class="s-signs">
      <div>Tebellüğ Eden<br><br>_____________________<br><strong>${esc(m.name)}</strong></div>
      <div>${esc(dInfo.full.split(' ')[0])}<br><br>_____________________<br><strong>${esc(org.principal || 'Okul Müdürü')}</strong><br>Okul Müdürü</div>
    </div>
  </div>`).join('') : '<p style="text-align:center;margin-top:40px">Bu gün için görevlendirme bulunmuyor.</p>';

  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Tebliğ Fişleri - ${esc(dayData.date)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9.5pt; margin: 0; }
    .slip { border: 1px dashed #333; border-radius: 4px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; break-inside: avoid; }
    .s-head { display: flex; justify-content: space-between; font-size: 9pt; color: #333; margin-bottom: 4px; border-bottom: 1px solid #bbb; padding-bottom: 3px; }
    .s-title { font-size: 10.5pt; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; font-size: 9pt; }
    th, td { border: 1px solid #444; padding: 4px 6px; text-align: left; }
    th { background: #efefef; }
    .s-duty { background: #f4f6f8; border: 1px solid #ccc; padding: 5px 7px; margin: 6px 0; font-size: 9pt; }
    .s-note { font-size: 8.5pt; color: #333; margin: 6px 0 8px; }
    .s-signs { display: flex; justify-content: space-between; text-align: center; font-size: 8.5pt; margin-top: 8px; }
    ${wm ? PRINT_WM_CSS : ''}
  </style></head><body class="${wm ? 'wm' : ''}">
  ${wm ? PRINT_WM_HTML : ''}
  ${slipsHtml}
  </body></html>`;
  openPrintDoc(html);
}

// A4 Resmi Aylık Özet Çizelge
export function printMonthlyReport(reportData) {
  const wm = isWatermarked(reportData);
  const org = reportData.org || {};
  const rows = reportData.summary || [];
  const totals = reportData.totals || {};

  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Aylık Görevlendirme Çizelgesi - ${esc(reportData.from)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9.5pt; }
    .head { text-align: center; line-height: 1.35; margin-bottom: 10px; font-weight: bold; }
    .meta { display: flex; justify-content: space-between; margin: 8px 0 10px; font-size: 9.5pt; border-bottom: 1px solid #333; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; }
    th, td { border: 1px solid #222; padding: 5px 6px; text-align: left; }
    th { background: #efefef; font-size: 8.5pt; text-align: center; }
    td.num { text-align: center; font-family: monospace; }
    .sign { margin-top: 22px; display: flex; justify-content: flex-end; }
    .sign > div { text-align: center; min-width: 220px; }
    ${wm ? PRINT_WM_CSS : ''}
  </style></head><body class="${wm ? 'wm' : ''}">
  ${wm ? PRINT_WM_HTML : ''}
  <div class="head">T.C.<br>${esc(org.district || '')}<br>${esc(org.name || '')}<br>AYLIK BOŞ DERS VE YEDEK NÖBET GÖREVLENDİRME ÖZET ÇİZELGESİ</div>
  <div class="meta">
    <span><strong>Dönem:</strong> ${esc(reportData.from)} — ${esc(reportData.to)}</span>
    <span><strong>Toplam Ders:</strong> ${totals.totalAssignedLessons ?? 0} (Ek Ders: ${totals.totalPaidLessons ?? 0} · Gözetim: ${totals.totalSupervisionLessons ?? 0}) · <strong>Yedek Nöbet:</strong> ${totals.totalDutySubs ?? 0}</span>
  </div>
  <table>
    <thead><tr>
      <th style="width:30px">S.No</th><th style="text-align:left">Öğretmen Adı</th><th style="text-align:left">Branş</th>
      <th>Toplam</th><th>Ek Ders</th><th>Gözetim</th><th>Nöbetçi</th><th>Boş Saat</th><th>Yedek Nöbet</th><th>İzin (Gün/Ders)</th>
    </tr></thead>
    <tbody>
      ${rows.length ? rows.map((r, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><strong>${esc(r.name)}</strong></td>
        <td>${esc(r.branch || '—')}</td>
        <td class="num"><strong>${r.assignedTotal}</strong></td>
        <td class="num">${r.assignedPaid ?? r.assignedTotal}</td>
        <td class="num">${r.assignedSupervision ?? 0}</td>
        <td class="num">${r.assignedAsDuty}</td>
        <td class="num">${r.assignedAsFree}</td>
        <td class="num">${r.dutySubCount}</td>
        <td class="num">${r.absentDays} / ${r.absentLessons}</td>
      </tr>`).join('') : '<tr><td colspan="10" style="text-align:center">Bu dönemde kayıt bulunmuyor.</td></tr>'}
    </tbody>
  </table>
  <div class="sign"><div><strong>${esc(org.principal || 'Okul Müdürü')}</strong><br>Okul Müdürü</div></div>
  </body></html>`;
  openPrintDoc(html);
}

// Aylık Excel raporu (.xlsx) — vendored SheetJS kullanır
export function exportMonthlyXlsx(reportData) {
  const XLSX = globalThis.XLSX;
  if (!XLSX) return alert('Excel kütüphanesi yüklenemedi.');
  const wm = isWatermarked(reportData);
  const wb = XLSX.utils.book_new();

  const summaryRows = (reportData.summary || []).map(r => ({
    'Öğretmen Adı': r.name,
    'Branş': r.branch,
    'Toplam Doldurulan Ders': r.assignedTotal,
    'Ek Ders (Müfredat)': r.assignedPaid ?? r.assignedTotal,
    'Gözetim': r.assignedSupervision ?? 0,
    'Nöbetçi Olarak': r.assignedAsDuty,
    'Nöbet Dışı Boş Saatte': r.assignedAsFree,
    'Yedek Nöbet Sayısı': r.dutySubCount,
    'İzinli Gün': r.absentDays,
    'İzinli Ders Saati': r.absentLessons,
    'İzin Türleri': Object.entries(r.absentReasons || {}).map(([k, v]) => `${k} (${v})`).join(', '),
  }));
  if (wm) summaryRows.unshift({ 'Öğretmen Adı': '⚠️ DENEME SÜRÜMÜ — Lisanssız çıktı (DersNöbet)' });
  const ws1 = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, ws1, 'Ogretmen Ozet');

  const detailRows = (reportData.assignments || []).map(a => ({
    'Tarih': a.date,
    'Ders Saati': a.period,
    'Sınıf': a.class_name,
    'Ders Kodu': a.subject_code,
    'Görevlendirilen': a.assigned_name,
    'Görev Türü': a.assigned_role === 'nobetci' ? 'Nöbetçi' : 'Boş Saat',
    'Nitelik': a.paid === 0 ? 'Gözetim' : 'Ek Ders',
    'Gelmeyen Öğretmen': a.absent_name,
    'Manuel Kilit': a.manual_override ? 'Evet' : 'Hayır',
  }));
  if (wm) detailRows.unshift({ 'Tarih': '⚠️ DENEME SÜRÜMÜ — Lisanssız çıktı (DersNöbet)' });
  const ws2 = XLSX.utils.json_to_sheet(detailRows);
  XLSX.utils.book_append_sheet(wb, ws2, 'Gunluk Detay');

  XLSX.writeFile(wb, `dersnobet-rapor-${reportData.from}-${reportData.to}.xlsx`);
}

// A4 Resmi Aylık Gelmeyen Öğretmen / Ek Ders Kesinti Puantajı
export function printAbsenceLedger(reportData) {
  const wm = isWatermarked(reportData);
  const org = reportData.org || {};
  const ledger = reportData.absenceLedger || [];
  const totalMissed = ledger.reduce((s, r) => s + (+r.missedLessons || 0), 0);

  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Gelmeyen Puantajı - ${esc(reportData.from)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9.5pt; }
    .head { text-align: center; line-height: 1.35; margin-bottom: 10px; font-weight: bold; }
    .meta { display: flex; justify-content: space-between; margin: 8px 0 10px; font-size: 9.5pt; border-bottom: 1px solid #333; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 16px; }
    th, td { border: 1px solid #222; padding: 5px 6px; text-align: left; }
    th { background: #efefef; font-size: 8.5pt; }
    td.num { text-align: center; font-family: monospace; }
    .sign { margin-top: 22px; display: flex; justify-content: flex-end; }
    .sign > div { text-align: center; min-width: 220px; }
    ${wm ? PRINT_WM_CSS : ''}
  </style></head><body class="${wm ? 'wm' : ''}">
  ${wm ? PRINT_WM_HTML : ''}
  <div class="head">T.C.<br>${esc(org.district || '')}<br>${esc(org.name || '')}<br>AYLIK GELMEYEN ÖĞRETMEN VE EK DERS KESİNTİ PUANTAJI</div>
  <div class="meta">
    <span><strong>Dönem:</strong> ${esc(reportData.from)} — ${esc(reportData.to)}</span>
    <span><strong>Toplam Kayıt:</strong> ${ledger.length} gün · <strong>Toplam Girilmeyen Ders:</strong> ${totalMissed}</span>
  </div>
  <table>
    <thead><tr>
      <th style="width:32px">S.No</th><th>Öğretmen Adı</th><th>Branş</th><th style="width:82px">Tarih</th><th>Sebep</th><th style="width:86px">Saat</th><th style="width:70px;text-align:center">Ders</th>
    </tr></thead>
    <tbody>
      ${ledger.length ? ledger.map((r, i) => `<tr>
        <td class="num">${i + 1}</td>
        <td><strong>${esc(r.name)}</strong></td>
        <td>${esc(r.branch || '—')}</td>
        <td class="num">${esc(r.date)}</td>
        <td>${esc(r.reason)}</td>
        <td>${esc(r.periodsLabel)}</td>
        <td class="num"><strong>${r.missedLessons}</strong></td>
      </tr>`).join('') : '<tr><td colspan="7" style="text-align:center">Bu dönemde devamsızlık kaydı bulunmuyor.</td></tr>'}
      ${ledger.length ? `<tr><td colspan="6" style="text-align:right"><strong>GENEL TOPLAM GİRİLMEYEN DERS</strong></td><td class="num"><strong>${totalMissed}</strong></td></tr>` : ''}
    </tbody>
  </table>
  <div class="sign"><div><strong>${esc(org.principal || 'Okul Müdürü')}</strong><br>Okul Müdürü</div></div>
  </body></html>`;
  openPrintDoc(html);
}

// Tek öğretmen aylık görevlendirme Excel dosyası (.xlsx)
export function exportTeacherXlsx(reportData, teacherId) {
  const XLSX = globalThis.XLSX;
  if (!XLSX) return alert('Excel kütüphanesi yüklenemedi.');
  const wm = isWatermarked(reportData);
  const t = (reportData.summary || []).find(r => +r.teacher_id === +teacherId);
  const rows = (reportData.assignments || [])
    .filter(a => +a.assigned_teacher_id === +teacherId)
    .map(a => ({
      'Tarih': a.date,
      'Ders Saati': a.period,
      'Sınıf': a.class_name,
      'Ders Kodu': a.subject_code,
      'Görev Türü': a.assigned_role === 'nobetci' ? 'Nöbetçi' : 'Boş Saat',
      'Nitelik': a.paid === 0 ? 'Gözetim' : 'Ek Ders',
      'Gelmeyen Öğretmen': a.absent_name,
    }));
  if (wm) rows.unshift({ 'Tarih': '⚠️ DENEME SÜRÜMÜ — Lisanssız çıktı (DersNöbet)' });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'Bilgi': 'Bu dönemde görevlendirme bulunmuyor.' }]);
  XLSX.utils.book_append_sheet(wb, ws, 'Gorev Gecmisi');
  const slug = String(t?.name || teacherId).toLowerCase().replace(/[^a-z0-9çğıöşü]+/gi, '-').replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `dersnobet-${slug || 'ogretmen'}-${reportData.from}.xlsx`);
}
