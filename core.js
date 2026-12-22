// Tarayıcı arayüzü için hafif paylaşılan sabitler ve tarih/metin yardımcıları.

export const DAY_NAMES = {
  1: 'Pazartesi',
  2: 'Salı',
  3: 'Çarşamba',
  4: 'Perşembe',
  5: 'Cuma',
  6: 'Cumartesi',
  7: 'Pazar',
};

export const DAY_SHORT = {
  1: 'Pzt',
  2: 'Sal',
  3: 'Çar',
  4: 'Per',
  5: 'Cum',
  6: 'Cts',
  7: 'Paz',
};

export const MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export const DEFAULT_BELL_SCHEDULE = {
  mon_thu: [
    { period: 1, start: '08:30', end: '09:10' },
    { period: 2, start: '09:25', end: '10:05' },
    { period: 3, start: '10:15', end: '10:55' },
    { period: 4, start: '11:05', end: '11:45' },
    { period: 5, start: '11:55', end: '12:35' },
    { period: 6, start: '13:20', end: '14:00' },
    { period: 7, start: '14:10', end: '14:50' },
    { period: 8, start: '15:00', end: '15:40' },
  ],
  fri: [
    { period: 1, start: '08:30', end: '09:10' },
    { period: 2, start: '09:25', end: '10:05' },
    { period: 3, start: '10:20', end: '11:00' },
    { period: 4, start: '11:10', end: '11:50' },
    { period: 5, start: '12:00', end: '12:40' },
    { period: 6, start: '13:40', end: '14:20' },
    { period: 7, start: '14:25', end: '15:05' },
    { period: 8, start: '15:10', end: '15:50' },
  ],
};

export const LEAVE_TYPES = [
  'Görevli İzinli',
  'Mazeret İzinli',
  'Raporlu',
  'Sevkli',
  'İdari İzinli',
  'Seminer / Görev',
  'Ücretsiz İzin',
  'Diğer',
];

export function cleanName(str) {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

export function normTr(str) {
  if (!str) return '';
  return cleanName(str)
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleCaseTr(str) {
  const s = cleanName(str);
  if (!s) return '';
  return s.split(/\s+/).map(w => {
    const low = w.toLocaleLowerCase('tr-TR');
    return low ? low[0].toLocaleUpperCase('tr-TR') + low.slice(1) : '';
  }).join(' ');
}

export function parseIsoDate(isoDate) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysIso(isoDate, delta) {
  const dt = parseIsoDate(isoDate);
  if (!dt) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

// 1=Pazartesi .. 5=Cuma, 6=Cumartesi, 7=Pazar
export function dayOfDate(isoDate) {
  const dt = parseIsoDate(isoDate);
  if (!dt) return 0;
  const w = dt.getUTCDay();
  return w === 0 ? 7 : w;
}

export function isWeekend(isoDate) {
  const d = dayOfDate(isoDate);
  return d === 6 || d === 7;
}

export function formatDateTr(isoDate) {
  const dt = parseIsoDate(isoDate);
  if (!dt) return { card: String(isoDate || ''), full: String(isoDate || ''), short: String(isoDate || '') };
  const day = dt.getUTCDate();
  const mon = dt.getUTCMonth();
  const year = dt.getUTCFullYear();
  const dow = dayOfDate(isoDate);
  const dName = DAY_NAMES[dow] || '';
  const mName = MONTH_NAMES_TR[mon] || '';
  const dd = String(day).padStart(2, '0');
  const mm = String(mon + 1).padStart(2, '0');
  return {
    card: `${day} ${mName} - ${dName}`,
    full: `${dd}.${mm}.${year} ${dName}`,
    short: `${day} ${mName.slice(0, 3)} ${DAY_SHORT[dow] || ''}`,
  };
}

export function parsePeriods(periods) {
  if (periods == null || periods === '' || periods === 'all') return null;
  if (Array.isArray(periods)) {
    const clean = [...new Set(periods.map(p => +p).filter(p => Number.isInteger(p) && p >= 1 && p <= 12))].sort((a, b) => a - b);
    return clean.length ? clean : null;
  }
  if (typeof periods === 'string') {
    try {
      const parsed = JSON.parse(periods);
      if (Array.isArray(parsed)) return parsePeriods(parsed);
    } catch {}
    const nums = [...new Set(periods.split(/[,\s;]+/).map(p => +p).filter(p => Number.isInteger(p) && p >= 1 && p <= 12))].sort((a, b) => a - b);
    return nums.length ? nums : null;
  }
  return null;
}

export function formatPeriodsRange(periods) {
  const arr = parsePeriods(periods);
  if (!arr) return 'Tam Gün';
  const parts = [];
  let start = arr[0], prev = arr[0];
  for (let i = 1; i <= arr.length; i++) {
    if (i < arr.length && arr[i] === prev + 1) { prev = arr[i]; continue; }
    parts.push(start === prev ? `${start}` : `${start}-${prev}`);
    if (i < arr.length) start = prev = arr[i];
  }
  return `${parts.join(', ')}. ders`;
}
