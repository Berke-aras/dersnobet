import { h, html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import {
  DAY_NAMES,
  LEAVE_TYPES,
  DEFAULT_BELL_SCHEDULE,
  todayIso,
  addDaysIso,
  dayOfDate,
  formatDateTr,
  formatPeriodsRange,
  parsePeriods,
  normTr,
} from './core.js';
import { extractPdfPages } from './pdf-extract.js';
import { ImportReviewStudio, SlotEditModal, DutyCellModal } from './import-studio.js';
import {
  sortAssignments,
  downloadOrShareCard,
  formatWhatsAppText,
  printOfficialSheet,
  printDutyRoster,
  exportMonthlyXlsx,
} from './card-export.js';

let API = '', picking = null;
const isPages = () => location.hostname.endsWith('github.io');
const getTok = () => { try { return localStorage.getItem('dn-token') || ''; } catch { return ''; } };
const setTok = t => { try { t ? localStorage.setItem('dn-token', t) : localStorage.removeItem('dn-token'); } catch {} };

function pickApi(force) {
  if (!isPages()) return Promise.resolve();
  if (picking && !force) return picking;
  picking = (async () => {
    let list = [];
    try {
      const c = await (await fetch('api.json?' + Date.now(), { cache: 'no-store' })).json();
      if (Array.isArray(c.api) && c.api.length) list = c.api;
    } catch {}
    let last = '';
    try { last = localStorage.getItem('dn-api') || ''; } catch {}
    const cands = [...new Set([...list, last].filter(Boolean))];
    if (!cands.length) { API = ''; return; }
    const probe = base => new Promise((ok, no) => {
      const ctl = new AbortController();
      const t = setTimeout(() => { ctl.abort(); no(); }, 7000);
      fetch(base + '/api/health', { signal: ctl.signal, cache: 'no-store' })
        .then(r => { clearTimeout(t); r.ok ? ok(base) : no(); }, () => { clearTimeout(t); no(); });
    });
    try {
      API = await Promise.any(cands.map(probe));
      try { localStorage.setItem('dn-api', API); } catch {}
    } catch {
      API ||= cands[0];
    }
  })();
  return picking;
}

async function api(path, opts = {}) {
  if (!API && isPages()) await pickApi();
  let res;
  for (let i = 0; ; i++) {
    try {
      const tok = getTok();
      const headers = {
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(tok ? { Authorization: 'Bearer ' + tok } : {}),
        ...(opts.headers || {}),
      };
      res = await fetch(API + path, {
        ...opts,
        credentials: isPages() ? 'omit' : 'same-origin',
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
      break;
    } catch {
      if (i < 2 && isPages()) {
        await pickApi(true);
        await new Promise(ok => setTimeout(ok, 600 * (i + 1)));
        continue;
      }
      throw new Error('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin. Okul ağındaysanız bir süre sonra tekrar deneyin.');
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path === '/api/me') setTok('');
    const err = new Error(data.error || `Hata (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function getMonday(iso) {
  const d = dayOfDate(iso);
  return addDaysIso(iso, -(d - 1));
}

function monthBounds(ym) {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` };
}

// --- AUTH SCREEN ---
function AuthScreen({ onAuth, toast }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', schoolName: '', district: '', principal: '', name: '' });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const path = mode === 'login' ? '/api/login' : '/api/register';
      const data = await api(path, { method: 'POST', body: form });
      if (data.token) setTok(data.token);
      onAuth(data);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="narrow">
    <div class="card stack">
      <div class="row">
        <span class="brand-mark">D</span>
        <div>
          <h1 style="margin:0;font-size:1.35rem">DersNöbet</h1>
          <div class="small mute">Okul Boş Ders, İzin ve Nöbet Görevlendirme Sistemi</div>
        </div>
      </div>
      <div class="tabs-sub" style="margin-bottom:0">
        <button type="button" class=${mode === 'login' ? 'on' : ''} onClick=${() => setMode('login')}>Giriş Yap</button>
        <button type="button" class=${mode === 'register' ? 'on' : ''} onClick=${() => setMode('register')}>Yeni Okul Kaydı</button>
      </div>
      <form class="stack" onSubmit=${submit}>
        ${mode === 'register' && html`
          <label>Okul Adı<input required value=${form.schoolName} onInput=${e => set('schoolName', e.target.value)} placeholder="Örn: Aydın Lisesi Müdürlüğü" /></label>
          <div class="fields">
            <label>İlçe / Kaymakamlık<input value=${form.district} onInput=${e => set('district', e.target.value)} placeholder="Örn: Efeler Kaymakamlığı" /></label>
            <label>Okul Müdürü<input value=${form.principal} onInput=${e => set('principal', e.target.value)} placeholder="Ad Soyad" /></label>
          </div>
          <label>Yetkili Adı<input value=${form.name} onInput=${e => set('name', e.target.value)} placeholder="Müdür Yardımcısı / İdareci" /></label>
        `}
        <label>E-posta<input type="email" required value=${form.email} onInput=${e => set('email', e.target.value)} placeholder="idare@okul.meb.k12.tr" /></label>
        <label>Şifre<input type="password" required minlength="6" value=${form.password} onInput=${e => set('password', e.target.value)} placeholder="••••••" /></label>
        <button class="primary" style="justify-content:center" disabled=${busy}>${busy ? 'Bekleyin...' : (mode === 'login' ? 'Giriş Yap' : 'Okul Hesabı Oluştur')}</button>
      </form>
      <div class="small mute">Program PDF'lerinizi yükleyip anlık ve planlı izinleri yönetebilir, tek tıkla nöbetçi eşleştirmesi ve WhatsApp/A4 çıktısı alabilirsiniz.</div>
    </div>
  </div>`;
}

// --- LIVE CARD PREVIEW ---
function ShareCardPreview({ dayData, sortKey, sortDir, onSort, onDownload, onShare, onCopyText, onPrintSheet, onPrintDuty }) {
  const color = dayData.org?.settings?.cardColor || '#1b7f4b';
  const showDuty = dayData.org?.settings?.showDutyChangesOnCard ?? true;
  const showPeriods = dayData.org?.settings?.showLeavePeriodsOnCard ?? true;
  const rows = useMemo(() => sortAssignments(dayData.activeAssignments || [], sortKey, sortDir), [dayData.activeAssignments, sortKey, sortDir]);
  const absent = dayData.absentTeachers || [];
  const dutySubs = showDuty ? (dayData.dutySubstitutions || []) : [];
  const arrow = k => sortKey === k ? (sortDir === 'desc' ? '↓ ' : '↑ ') : '';

  return html`<div class="stack">
    <div class="share-card">
      <div class="sc-banner" style=${{ background: color }}>${formatDateTr(dayData.date).card} Günü Görevlendirilenler</div>
      <div class="sc-inner">
        <table class="sc-table">
          <thead>
            <tr>
              <th><button type="button" onClick=${() => onSort('name')}>${arrow('name')}Görevli İsmi</button></th>
              <th style="text-align:center;width:58px"><button type="button" onClick=${() => onSort('period')}>${arrow('period')}Ders</button></th>
              <th style="text-align:center;width:64px"><button type="button" onClick=${() => onSort('class')}>${arrow('class')}Sınıf</button></th>
            </tr>
          </thead>
          <tbody>
            ${rows.length ? rows.map(r => html`<tr key=${`${r.period}-${r.class_name}-${r.absent_teacher_id}`}>
              <td>${r.assigned_teacher_name}</td>
              <td style="text-align:center">${r.period}</td>
              <td style="text-align:center">${r.class_name}</td>
            </tr>`) : html`<tr><td colspan="3" style="text-align:center;color:#6b7280;padding:12px">Henüz görevlendirme yok.</td></tr>`}
          </tbody>
        </table>

        ${dutySubs.length > 0 && html`
          <div class="sc-band duty">NÖBET DEĞİŞİKLİKLERİ</div>
          ${dutySubs.map(d => html`<div class="sc-abs" key=${`${d.location}-${d.absent_teacher_id}`}>
            <span><b>${d.location}</b></span>
            <span>${d.substitute_teacher_name}</span>
          </div>`)}
        `}

        <div class="sc-band" style=${{ background: color }}>GELEMEYENLER</div>
        ${absent.length ? absent.map(a => html`<div class="sc-abs" key=${a.teacher_id}>
          <span>${a.name}${(!a.fullDay && showPeriods) ? html` <small style="color:#6b7280">(${formatPeriodsRange(a.periods)})</small>` : ''}</span>
          <span style="color:#374151;text-align:right">${a.reason}</span>
        </div>`) : html`<div class="small" style="text-align:center;color:#6b7280;padding:8px">Gelemeyen öğretmen yok.</div>`}
      </div>
      <div class="sc-foot">${dayData.org?.name || ''}</div>
    </div>

    <div class="card tight stack">
      <div class="small mute" style="font-weight:700">Paylaşım & Çıktılar</div>
      <div class="row">
        <button class="primary grow" style="justify-content:center" onClick=${onDownload}>PNG Kart İndir</button>
        ${navigator.canShare && html`<button onClick=${onShare}>Paylaş</button>`}
      </div>
      <button onClick=${onCopyText} style="justify-content:center">WhatsApp Metni Kopyala</button>
      <div class="row">
        <button class="grow" style="justify-content:center" onClick=${onPrintSheet}>A4 İmza Föyü</button>
        <button class="grow" style="justify-content:center" onClick=${onPrintDuty}>A4 Nöbet Çizelgesi</button>
      </div>
    </div>
  </div>`;
}

// --- TEACHER SEARCH PICKER ---
function TeacherPicker({ teachers, value, onChange, placeholder = 'Öğretmen adı veya branş yazın...' }) {
  const selected = useMemo(() => teachers.find(t => String(t.id) === String(value)) || null, [teachers, value]);
  const [query, setQuery] = useState(selected ? selected.name : '');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(selected ? selected.name : '');
  }, [value, selected?.name]);

  const filtered = useMemo(() => {
    const q = normTr(query);
    if (!q) return teachers.slice(0, 14);
    return teachers.filter(t => normTr(t.name).includes(q) || normTr(t.branch || '').includes(q)).slice(0, 14);
  }, [teachers, query]);

  function pick(t) {
    onChange(String(t.id));
    setQuery(t.name);
    setOpen(false);
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && open && filtered.length) {
      e.preventDefault();
      pick(filtered[0]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery(selected ? selected.name : '');
    }
  }

  return html`<div class="picker">
    <div class="picker-input">
      <input
        type="text"
        value=${query}
        placeholder=${placeholder}
        onFocus=${() => setOpen(true)}
        onBlur=${() => setTimeout(() => setOpen(false), 160)}
        onInput=${e => { setQuery(e.target.value); setOpen(true); if (value) onChange(''); }}
        onKeyDown=${onKeyDown}
        autocomplete="off"
      />
      ${selected && html`<button type="button" class="picker-clear" title="Seçimi temizle" onMouseDown=${e => { e.preventDefault(); onChange(''); setQuery(''); setOpen(true); }}>×</button>`}
    </div>
    ${open && html`<div class="picker-list">
      ${filtered.length ? filtered.map(t => html`<button
        type="button"
        key=${t.id}
        class=${'picker-item' + (String(t.id) === String(value) ? ' on' : '')}
        onMouseDown=${e => { e.preventDefault(); pick(t); }}
      >
        <b>${t.name}</b>
        ${t.branch && html`<span class="small mute">${t.branch}</span>`}
      </button>`) : html`<div class="picker-empty small mute">Eşleşen öğretmen yok</div>`}
    </div>`}
  </div>`;
}

// --- ABSENCE EDIT MODAL ---
function AbsenceEditModal({ absence, periodsPerDay = 8, onClose, onSaved, toast }) {
  const initPeriods = parsePeriods(absence.periods);
  const [startDate, setStartDate] = useState(absence.start_date);
  const [endDate, setEndDate] = useState(absence.end_date);
  const [reason, setReason] = useState(absence.reason || LEAVE_TYPES[0]);
  const [allDay, setAllDay] = useState(!initPeriods);
  const [periods, setPeriods] = useState(initPeriods || []);
  const [note, setNote] = useState(absence.note || '');
  const [autoReassign, setAutoReassign] = useState(true);
  const [busy, setBusy] = useState(false);

  const togglePeriod = p => setPeriods(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p].sort((a, b) => a - b));

  async function submit(e) {
    e.preventDefault();
    if (!allDay && !periods.length) return toast('En az bir ders saati seçin veya Tam Gün işaretleyin.', 'bad');
    if (endDate < startDate) return toast('Bitiş tarihi başlangıçtan önce olamaz.', 'bad');
    setBusy(true);
    try {
      const res = await api(`/api/absences/${absence.id}`, {
        method: 'PUT',
        body: {
          start_date: startDate,
          end_date: endDate,
          periods: allDay ? null : periods,
          reason,
          planned: startDate !== endDate || startDate > todayIso(),
          note,
        },
      });
      if (autoReassign) {
        const seen = new Set();
        const pushRange = (s, en) => {
          let d = s, g = 0;
          while (d <= en && g < 31) {
            if (dayOfDate(d) <= 5) seen.add(d);
            d = addDaysIso(d, 1);
            g++;
          }
        };
        pushRange(absence.start_date, absence.end_date);
        pushRange(startDate, endDate);
        for (const d of seen) {
          await api(`/api/day/${d}/auto-assign`, { method: 'POST', body: { includeDuties: true } });
        }
      }
      toast(autoReassign ? 'İzin güncellendi ve tekrar eşleştirildi.' : 'İzin güncellendi.', 'ok');
      onSaved(res);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <form class="card modal stack" onSubmit=${submit}>
      <div class="row between">
        <h3 style="margin:0">İzni Düzenle — ${absence.teacher_name}</h3>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>
      <div class="fields">
        <label>Başlangıç<input type="date" required value=${startDate} onChange=${e => { setStartDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value); }} /></label>
        <label>Bitiş<input type="date" required value=${endDate} onChange=${e => setEndDate(e.target.value)} /></label>
        <label>İzin Türü
          <select value=${reason} onChange=${e => setReason(e.target.value)}>
            ${LEAVE_TYPES.map(lt => html`<option value=${lt}>${lt}</option>`)}
          </select>
        </label>
        <label>Not<input value=${note} onInput=${e => setNote(e.target.value)} placeholder="İsteğe bağlı not" /></label>
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" checked=${allDay} onChange=${e => setAllDay(e.target.checked)} /> Tam Gün</label>
        ${!allDay && html`<div class="pill-bar">
          ${Array.from({ length: periodsPerDay }, (_, i) => i + 1).map(p => html`
            <button type="button" class=${'pill' + (periods.includes(p) ? ' on' : '')} onClick=${() => togglePeriod(p)}>${p}. ders</button>
          `)}
        </div>`}
      </div>
      <div class="row between">
        <label class="chk"><input type="checkbox" checked=${autoReassign} onChange=${e => setAutoReassign(e.target.checked)} /> Güncelleyince o günü tekrar otomatik eşleştir</label>
        <div class="row">
          <button type="button" onClick=${onClose}>Vazgeç</button>
          <button class="primary" disabled=${busy}>${busy ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</button>
        </div>
      </div>
    </form>
  </div>`;
}

// --- ABSENCE QUICK FORM ---
function AbsenceForm({ teachers, defaultDate, periodsPerDay = 8, allowRange = false, onSaved, toast }) {
  const [teacherId, setTeacherId] = useState('');
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [reason, setReason] = useState(LEAVE_TYPES[0]);
  const [allDay, setAllDay] = useState(true);
  const [periods, setPeriods] = useState([]);
  const [note, setNote] = useState('');
  const [autoAssign, setAutoAssign] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setStartDate(defaultDate);
    setEndDate(defaultDate);
  }, [defaultDate]);

  const togglePeriod = p => setPeriods(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p].sort((a, b) => a - b));

  async function submit(e) {
    e.preventDefault();
    if (!teacherId) return toast('Öğretmen seçin.', 'bad');
    if (!allDay && !periods.length) return toast('En az bir ders saati seçin veya Tam Gün işaretleyin.', 'bad');
    setBusy(true);
    try {
      const res = await api('/api/absences', {
        method: 'POST',
        body: {
          teacher_id: +teacherId,
          start_date: startDate,
          end_date: allowRange ? endDate : startDate,
          periods: allDay ? null : periods,
          reason,
          planned: allowRange || startDate > todayIso(),
          note,
          autoAssign,
        },
      });
      setTeacherId('');
      setNote('');
      setAllDay(true);
      setPeriods([]);
      toast(autoAssign ? 'İzin eklendi ve otomatik eşleştirildi.' : 'İzin kaydedildi.', 'ok');
      onSaved(res);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  return html`<form class="stack" onSubmit=${submit}>
    <div class="fields">
      <label>Öğretmen
        <${TeacherPicker} teachers=${teachers} value=${teacherId} onChange=${setTeacherId} />
      </label>
      <label>İzin Türü
        <select value=${reason} onChange=${e => setReason(e.target.value)}>
          ${LEAVE_TYPES.map(lt => html`<option value=${lt}>${lt}</option>`)}
        </select>
      </label>
      ${allowRange && html`
        <label>Başlangıç<input type="date" required value=${startDate} onChange=${e => { setStartDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value); }} /></label>
        <label>Bitiş<input type="date" required value=${endDate} onChange=${e => setEndDate(e.target.value)} /></label>
      `}
      <label>Not (isteğe bağlı)<input value=${note} onInput=${e => setNote(e.target.value)} placeholder="Örn: İl dışı görev" /></label>
    </div>
    <div class="row between">
      <div class="row">
        <label class="chk"><input type="checkbox" checked=${allDay} onChange=${e => setAllDay(e.target.checked)} /> Tam Gün</label>
        ${!allDay && html`<div class="pill-bar">
          ${Array.from({ length: periodsPerDay }, (_, i) => i + 1).map(p => html`
            <button type="button" class=${'pill' + (periods.includes(p) ? ' on' : '')} onClick=${() => togglePeriod(p)}>${p}. ders</button>
          `)}
        </div>`}
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" checked=${autoAssign} onChange=${e => setAutoAssign(e.target.checked)} /> Kaydedince otomatik eşleştir</label>
        <button class="primary" disabled=${busy}>${busy ? 'Kaydediliyor...' : 'İzin Ekle'}</button>
      </div>
    </div>
  </form>`;
}

// --- DAILY VIEW ---
function DailyView({ date, setDate, teachers, onNeedSchoolData, onGoImport, toast }) {
  const [dayData, setDayData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState('period');
  const [sortDir, setSortDir] = useState('asc');
  const [showAddAbs, setShowAddAbs] = useState(false);
  const [editingAbs, setEditingAbs] = useState(null);

  async function load(d = date) {
    setLoading(true);
    try {
      const data = await api(`/api/day/${d}`);
      setDayData(data);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(date); }, [date]);

  async function runAuto() {
    try {
      const res = await api(`/api/day/${date}/auto-assign`, { method: 'POST', body: { includeDuties: true } });
      setDayData(res.day);
      const r = res.result;
      toast(`${r.assignedLessons} ders, ${r.assignedDuties} nöbet eşleştirildi.${r.unassignedLessons ? ` (${r.unassignedLessons} ders boş kaldı)` : ''}`, r.unassignedLessons ? 'warn' : 'ok');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function resetAuto() {
    try {
      const res = await api(`/api/day/${date}/assignments`, { method: 'DELETE' });
      setDayData(res.day);
      toast('Kilitli olmayan otomatik atamalar temizlendi.');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function deleteAbsence(id) {
    try {
      await api(`/api/absences/${id}`, { method: 'DELETE' });
      await load(date);
      toast('İzin kaldırıldı.');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function setAssignment(lesson, val) {
    try {
      let body = { period: lesson.period, class_name: lesson.class_name, subject_code: lesson.subject_code, absent_teacher_id: lesson.absent_teacher_id };
      if (!val) body.action = 'clear';
      else if (val === '__merged__') body.status = 'merged';
      else body.assigned_teacher_id = +val;
      const res = await api(`/api/day/${date}/assignment`, { method: 'PUT', body });
      setDayData(res.day);
    } catch (err) {
      if (err.status === 409) {
        if (confirm(`${err.message}\n\nYine de bu öğretmeni atamak istiyor musunuz?`)) {
          try {
            const res = await api(`/api/day/${date}/assignment`, {
              method: 'PUT',
              body: { period: lesson.period, class_name: lesson.class_name, subject_code: lesson.subject_code, absent_teacher_id: lesson.absent_teacher_id, assigned_teacher_id: +val, force: true },
            });
            setDayData(res.day);
          } catch (e2) { toast(e2.message, 'bad'); }
        }
      } else {
        toast(err.message, 'bad');
      }
    }
  }

  async function toggleLock(lesson) {
    const a = lesson.assignment;
    if (!a || !a.assigned_teacher_id) return;
    try {
      const res = await api(`/api/day/${date}/assignment`, {
        method: 'PUT',
        body: {
          period: lesson.period,
          class_name: lesson.class_name,
          subject_code: lesson.subject_code,
          absent_teacher_id: lesson.absent_teacher_id,
          assigned_teacher_id: a.assigned_teacher_id,
          manual_override: !a.manual_override,
          force: true,
        },
      });
      setDayData(res.day);
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function setDutySub(dn, val) {
    try {
      const res = await api(`/api/day/${date}/duty-sub`, {
        method: 'PUT',
        body: { location: dn.location, absent_teacher_id: dn.absent_teacher_id, substitute_teacher_id: val ? +val : null },
      });
      setDayData(res.day);
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  function handleSort(k) {
    if (sortKey === k) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(k); setSortDir('asc'); }
  }

  async function loadDemo() {
    try {
      const res = await api('/api/demo', { method: 'POST', body: { date: '2026-12-22' } });
      await onNeedSchoolData();
      setDate(res.demoDate);
      await load(res.demoDate);
      toast('Aydın Lisesi örnek verisi ve 22 Aralık Salı izinleri yüklendi.', 'ok');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  const opts = { sortKey, sortDir };

  if (!teachers.length) {
    return html`<div class="card stack" style="max-width:680px;margin:24px auto;text-align:center;padding:28px">
      <h2>Okul verisi henüz yüklenmedi</h2>
      <p class="mute">Başlamak için Öğretmen Ders Programı, Haftalık Nöbet Çizelgesi veya Sınıf Ders Programı PDF'lerini yükleyin. İsterseniz sistemi hemen denemek için örnek lise verisini tek tıkla kurabilirsiniz.</p>
      <div class="row" style="justify-content:center">
        <button class="primary" onClick=${onGoImport}>PDF Program Yükle</button>
        <button class="dark" onClick=${loadDemo}>Örnek Veri Yükle (Demo)</button>
      </div>
    </div>`;
  }

  return html`<div class="stack">
    <div class="row between">
      <div class="date-nav">
        <button class="icon" onClick=${() => setDate(addDaysIso(date, -1))} title="Önceki gün">◄</button>
        <input type="date" value=${date} onChange=${e => setDate(e.target.value)} />
        <button class="icon" onClick=${() => setDate(addDaysIso(date, 1))} title="Sonraki gün">►</button>
        <button class="sm" onClick=${() => setDate(todayIso())}>Bugün</button>
        <button class="sm" onClick=${() => setDate(addDaysIso(todayIso(), 1))}>Yarın</button>
        ${dayData && html`<strong style="margin-left:6px">${formatDateTr(date).full}</strong>`}
      </div>
      <div class="row">
        <button class="accent" onClick=${() => setShowAddAbs(v => !v)}>${showAddAbs ? 'İzin Formunu Kapat' : '+ Anlık İzin Ekle'}</button>
        <button class="primary" onClick=${runAuto} disabled=${dayData?.weekend}>Otomatik Eşleştir</button>
        <button onClick=${resetAuto} title="Kilitli olmayan atamaları temizle">Sıfırla</button>
      </div>
    </div>

    ${dayData?.weekend && html`<div class="notice warn">Seçilen tarih hafta sonu (${DAY_NAMES[dayData.day]}). Hafta sonu için normal ders/nöbet programı bulunmuyor.</div>`}

    ${showAddAbs && html`<div class="card">
      <h3 style="margin-bottom:10px">Hızlı İzin Girişi (${formatDateTr(date).short})</h3>
      <${AbsenceForm}
        teachers=${teachers}
        defaultDate=${date}
        periodsPerDay=${dayData?.org?.settings?.periodsPerDay || 8}
        onSaved=${() => { setShowAddAbs(false); load(date); }}
        toast=${toast}
      />
    </div>`}

    ${dayData && html`
      <div class="stats">
        <div class="stat"><b>${dayData.stats.absentCount}</b><span>Gelmeyen Öğretmen</span></div>
        <div class="stat"><b>${dayData.stats.totalNeeds}</b><span>Boş Kalan Ders</span></div>
        <div class="stat ok"><b>${dayData.stats.assignedCount + dayData.stats.mergedCount}</b><span>Atanan / Birleştirilen</span></div>
        <div class=${'stat ' + (dayData.stats.unassignedCount > 0 ? 'bad' : '')}><b>${dayData.stats.unassignedCount}</b><span>Açıkta Kalan Ders</span></div>
        <div class=${'stat ' + (dayData.stats.dutyNeedCount > dayData.stats.dutyCoveredCount ? 'warn' : '')}><b>${dayData.stats.dutyCoveredCount}/${dayData.stats.dutyNeedCount}</b><span>Yedek Nöbetçi</span></div>
      </div>

      <div class="split">
        <div class="stack">
          <div class="card tight">
            <div class="row between" style="margin-bottom:8px">
              <h3 style="margin:0">Gelmeyen Öğretmenler (${dayData.absences.length})</h3>
              <button class="sm" onClick=${() => setShowAddAbs(true)}>+ İzin Ekle</button>
            </div>
            ${dayData.absences.length ? html`<div class="row">
              ${dayData.absences.map(a => html`<span class="chip" key=${a.id}>
                <b>${a.teacher_name}</b>
                <span class="mute">${a.reason}${a.periods ? ` (${formatPeriodsRange(a.periods)})` : ''}</span>
                ${a.start_date !== a.end_date && html`<span class="badge warn">Planlı</span>`}
                <button title="İzni düzenle" onClick=${() => setEditingAbs(a)}>✎</button>
                <button title="İzni sil" onClick=${() => deleteAbsence(a.id)}>×</button>
              </span>`)}
            </div>` : html`<div class="small mute">Bu gün izinli öğretmen yok.</div>`}
          </div>

          <div class="card tight">
            <div class="row between" style="margin-bottom:8px">
              <h3 style="margin:0">Boş Ders Görevlendirme Tablosu</h3>
              ${loading && html`<span class="small mute">Yükleniyor...</span>`}
            </div>
            ${dayData.lockedConflicts?.length > 0 && html`<div class="notice bad" style="margin-bottom:10px">
              <b>Kilitli atama çakışmaları tespit edildi:</b>
              <ul style="margin:4px 0 0;padding-left:18px">${dayData.lockedConflicts.map(c => html`<li>${c}</li>`)}</ul>
            </div>`}
            ${dayData.lessons.length ? html`<div class="table-wrap">
              <table>
                <thead><tr>
                  <th>Ders / Saat</th>
                  <th>Sınıf</th>
                  <th>Ders & Gelmeyen</th>
                  <th style="min-width:255px">Görevlendirilen Öğretmen</th>
                  <th style="width:62px">Kilit</th>
                </tr></thead>
                <tbody>
                  ${dayData.lessons.map(l => {
                    const a = l.assignment;
                    const curVal = a?.status === 'merged' ? '__merged__' : (a?.assigned_teacher_id ? String(a.assigned_teacher_id) : '');
                    const isUn = !l.coveredByCoTeacher && !curVal;
                    const dutyCands = l.candidates.filter(c => c.tier === 'nobetci');
                    const freeCands = l.candidates.filter(c => c.tier === 'okulda_bos');
                    const offCands = l.candidates.filter(c => c.tier === 'bos_gun');
                    return html`<tr key=${l.key} class=${isUn ? 'unassigned' : (a?.status === 'merged' ? 'merged' : '')}>
                      <td><b class="mono">${l.period}.</b><div class="small mute mono">${l.bellTime}</div></td>
                      <td><b>${l.class_name}</b></td>
                      <td>
                        <div><b>${l.subject_code}</b> <span class="mute">${l.absent_teacher_name}</span></div>
                        <div class="small mute">${l.reason}${l.coTeachers.length ? ` · Ortak ders: ${l.coTeachers.length} kişi daha` : ''}</div>
                        ${l.coveredByCoTeacher && html`<span class="badge ok">Diğer öğretmen derste</span>`}
                      </td>
                      <td>
                        <select value=${curVal} onChange=${e => setAssignment(l, e.target.value)}>
                          <option value="">— Seçilmedi —</option>
                          <option value="__merged__">⇄ Sınıf Birleştirildi</option>
                          ${dutyCands.length > 0 && html`<optgroup label="★ Nöbetçiler (Öncelikli)">
                            ${dutyCands.map(c => html`<option value=${c.teacher_id}>★ ${c.name} [${c.dutyLoc} · ay:${c.monthCount} · gün:${c.todayCount}${c.sameBranch ? ' · Aynı branş' : ''}]</option>`)}
                          </optgroup>`}
                          ${freeCands.length > 0 && html`<optgroup label="Okulda Boş Öğretmenler">
                            ${freeCands.map(c => html`<option value=${c.teacher_id}>${c.name} [${c.isGap ? 'Ara boşluk · ' : ''}ay:${c.monthCount} · gün:${c.todayCount}${c.sameBranch ? ' · Aynı branş' : ''}]</option>`)}
                          </optgroup>`}
                          ${offCands.length > 0 && html`<optgroup label="Boş Günü Olanlar (Manuel)">
                            ${offCands.map(c => html`<option value=${c.teacher_id}>${c.name} [ay:${c.monthCount}]</option>`)}
                          </optgroup>`}
                        </select>
                        ${a?.assigned_role === 'nobetci' && html`<span class="badge ok" style="margin-top:4px">Nöbetçi</span>`}
                        ${a?.assigned_role === 'bos_saat' && html`<span class="badge warn" style="margin-top:4px">Boş saat</span>`}
                        ${a?.status === 'merged' && html`<span class="badge" style="margin-top:4px">Birleştirildi</span>`}
                      </td>
                      <td>
                        ${a?.assigned_teacher_id ? html`<button class=${'sm ' + (a.manual_override ? 'dark' : '')} onClick=${() => toggleLock(l)} title="Kilitli atamalar otomatik eşleştirmede değişmez">${a.manual_override ? '🔒' : '🔓'}</button>` : html`<span class="mute">—</span>`}
                      </td>
                    </tr>`;
                  })}
                </tbody>
              </table>
            </div>` : html`<div class="small mute" style="padding:10px 0">Bu gün boş kalan ders bulunmuyor.</div>`}
          </div>

          ${dayData.duties.length > 0 && html`<div class="card tight">
            <h3 style="margin-bottom:8px">Gelmeyen Nöbetçiler & Yedek Nöbetçi Atama</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Nöbet Yeri</th><th>Gelmeyen Nöbetçi</th><th>Süre</th><th style="min-width:240px">Yedek Nöbetçi</th></tr></thead>
                <tbody>
                  ${dayData.duties.map(dn => {
                    const cur = dn.substitution?.substitute_teacher_id ? String(dn.substitution.substitute_teacher_id) : '';
                    const okulda = dn.candidates.filter(c => c.tier === 'okulda');
                    const bos = dn.candidates.filter(c => c.tier === 'bos_gun');
                    return html`<tr key=${dn.key} class=${!cur ? 'unassigned' : ''}>
                      <td><b>${dn.location}</b></td>
                      <td>${dn.absent_teacher_name} <div class="small mute">${dn.reason}${dn.presentCoDutyNames.length ? ` · Ortak nöbetçi: ${dn.presentCoDutyNames.join(', ')}` : ''}</div></td>
                      <td>${dn.partialLabel}</td>
                      <td>
                        <select value=${cur} onChange=${e => setDutySub(dn, e.target.value)}>
                          <option value="">— Yedek Seç —</option>
                          ${okulda.length > 0 && html`<optgroup label="Okulda Bulunanlar (Nöbeti Yok)">
                            ${okulda.map(c => html`<option value=${c.teacher_id}>${c.name} [${c.lessonCountToday} ders · yedek:${c.monthSubCount}${c.hasDutyAdj ? ' · dün/yarın nöbetçi' : ''}]</option>`)}
                          </optgroup>`}
                          ${bos.length > 0 && html`<optgroup label="Boş Günü Olanlar">
                            ${bos.map(c => html`<option value=${c.teacher_id}>${c.name}</option>`)}
                          </optgroup>`}
                        </select>
                      </td>
                    </tr>`;
                  })}
                </tbody>
              </table>
            </div>
          </div>`}
        </div>

        <${ShareCardPreview}
          dayData=${dayData}
          sortKey=${sortKey}
          sortDir=${sortDir}
          onSort=${handleSort}
          onDownload=${() => downloadOrShareCard(dayData, opts, 'download').catch(e => toast(e.message, 'bad'))}
          onShare=${() => downloadOrShareCard(dayData, opts, 'share').catch(e => toast(e.message, 'bad'))}
          onCopyText=${async () => {
            try { await navigator.clipboard.writeText(formatWhatsAppText(dayData, opts)); toast('WhatsApp metni kopyalandı.', 'ok'); }
            catch { toast('Kopyalanamadı.', 'bad'); }
          }}
          onPrintSheet=${() => printOfficialSheet(dayData)}
          onPrintDuty=${() => printDutyRoster(dayData)}
        />
      </div>
    `}
    ${editingAbs && html`<${AbsenceEditModal}
      absence=${editingAbs}
      periodsPerDay=${dayData?.org?.settings?.periodsPerDay || 8}
      onClose=${() => setEditingAbs(null)}
      onSaved=${() => { setEditingAbs(null); load(date); }}
      toast=${toast}
    />`}
  </div>`;
}

// --- PLANNED ABSENCES VIEW ---
function AbsencesView({ teachers, periodsPerDay = 8, onOpenDate, toast }) {
  const [list, setList] = useState([]);
  const [qStr, setQStr] = useState('');
  const [focusDate, setFocusDate] = useState(todayIso());
  const [editingAbs, setEditingAbs] = useState(null);

  async function load() {
    try {
      const data = await api('/api/absences');
      setList(data.absences || []);
    } catch (err) { toast(err.message, 'bad'); }
  }
  useEffect(() => { load(); }, []);

  const monday = useMemo(() => getMonday(focusDate), [focusDate]);
  const weekDays = [0, 1, 2, 3, 4].map(i => addDaysIso(monday, i));

  const filtered = useMemo(() => {
    const q = qStr.trim().toLocaleLowerCase('tr-TR');
    return list.filter(a => !q || a.teacher_name.toLocaleLowerCase('tr-TR').includes(q) || a.reason.toLocaleLowerCase('tr-TR').includes(q));
  }, [list, qStr]);

  async function del(id) {
    if (!confirm('Bu izin kaydını silmek istiyor musunuz?')) return;
    await api(`/api/absences/${id}`, { method: 'DELETE' });
    load();
    toast('İzin silindi.');
  }

  return html`<div class="stack">
    <div class="card">
      <h2 style="margin-bottom:10px">Planlı İzin Ekle (Tek Gün veya Tarih Aralığı)</h2>
      <${AbsenceForm} teachers=${teachers} defaultDate=${focusDate} periodsPerDay=${periodsPerDay} allowRange=${true} onSaved=${load} toast=${toast} />
    </div>

    <div class="card tight stack">
      <div class="row between">
        <h3 style="margin:0">Haftalık Özet</h3>
        <div class="row">
          <button class="sm" onClick=${() => setFocusDate(addDaysIso(focusDate, -7))}>◄ Önceki Hafta</button>
          <button class="sm" onClick=${() => setFocusDate(todayIso())}>Bu Hafta</button>
          <button class="sm" onClick=${() => setFocusDate(addDaysIso(focusDate, 7))}>Sonraki Hafta ►</button>
        </div>
      </div>
      <div class="week-strip">
        ${weekDays.map(d => {
          const cnt = list.filter(a => a.start_date <= d && a.end_date >= d).length;
          return html`<button type="button" class=${'week-cell' + (cnt ? ' on' : '')} onClick=${() => onOpenDate(d)}>
            <div class="small mute">${DAY_NAMES[dayOfDate(d)]}</div>
            <div style="font-weight:700">${formatDateTr(d).short}</div>
            <div class=${'small ' + (cnt ? 'ok' : 'mute')}>${cnt ? `${cnt} izinli` : 'İzin yok'}</div>
          </button>`;
        })}
      </div>
    </div>

    <div class="card tight stack">
      <div class="row between">
        <h3 style="margin:0">Tüm İzin Kayıtları (${filtered.length})</h3>
        <input style="max-width:260px" placeholder="Öğretmen veya tür ara..." value=${qStr} onInput=${e => setQStr(e.target.value)} />
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Öğretmen</th><th>Tarih Aralığı</th><th>Saatler</th><th>Tür</th><th>Not</th><th></th></tr></thead>
          <tbody>
            ${filtered.length ? filtered.map(a => html`<tr key=${a.id}>
              <td><b>${a.teacher_name}</b></td>
              <td class="mono">${a.start_date === a.end_date ? a.start_date : `${a.start_date} → ${a.end_date}`}</td>
              <td>${a.periods ? formatPeriodsRange(a.periods) : 'Tam Gün'}</td>
              <td><span class="badge">${a.reason}</span> ${a.planned ? html`<span class="badge warn">Planlı</span>` : ''}</td>
              <td class="small mute">${a.note || ''}</td>
              <td class="row end">
                <button class="sm" onClick=${() => setEditingAbs(a)}>Düzenle</button>
                <button class="sm" onClick=${() => onOpenDate(a.start_date)}>O Güne Git</button>
                <button class="sm danger" onClick=${() => del(a.id)}>Sil</button>
              </td>
            </tr>`) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:16px">Kayıtlı izin bulunmuyor.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
    ${editingAbs && html`<${AbsenceEditModal}
      absence=${editingAbs}
      periodsPerDay=${periodsPerDay}
      onClose=${() => setEditingAbs(null)}
      onSaved=${() => { setEditingAbs(null); load(); }}
      toast=${toast}
    />`}
  </div>`;
}

// --- IMPORT & DATA MANAGEMENT VIEW ---
function ImportView({ schoolData, reloadSchoolData, onGoDaily, toast }) {
  const [sub, setSub] = useState('pdf');
  const [parsedDocs, setParsedDocs] = useState([]);
  const [draft, setDraft] = useState(null);
  const [draftIssues, setDraftIssues] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('replace');
  const [newTeacher, setNewTeacher] = useState({ name: '', branch: '', homeroom: '' });
  const [selTeacherId, setSelTeacherId] = useState('');
  const [selClass, setSelClass] = useState('');
  const [viewMode, setViewMode] = useState('teacher');
  const [slotModal, setSlotModal] = useState(null);
  const [dutyModal, setDutyModal] = useState(null);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const fileRef = useRef(null);

  async function syncDocs(docs) {
    if (!docs.length) {
      setParsedDocs([]);
      setDraft(null);
      setDraftIssues([]);
      return 0;
    }
    const res = await api('/api/pdf/parse', {
      method: 'POST',
      body: {
        files: docs.map(d => ({
          fileName: d.fileName,
          pages: d.pages,
          ...(d.forceType ? { forceType: d.forceType } : {}),
        })),
      },
    });
    const nextDocs = [];
    let okCount = 0;
    (res.results || []).forEach((r, idx) => {
      const src = docs[idx];
      if (r.ok && src) {
        nextDocs.push({ ...src, type: r.type, pageCount: r.pageCount });
        okCount++;
      } else if (r.error) {
        toast(`${r.fileName}: ${r.error}`, 'bad');
      }
    });
    setParsedDocs(nextDocs);
    setDraft(res.draft || null);
    setDraftIssues(res.issues || []);
    return okCount;
  }

  async function handleFiles(files) {
    setBusy(true);
    try {
      const additions = [];
      for (const file of files) {
        const buf = await file.arrayBuffer();
        const pages = await extractPdfPages(buf);
        additions.push({ fileName: file.name, pageCount: pages.length, type: 'unknown', pages });
      }
      if (additions.length) {
        const next = [...parsedDocs, ...additions];
        const okCount = await syncDocs(next);
        if (okCount > 0) {
          toast(`${additions.length} PDF sunucuda ayrıştırıldı. Aşağıdaki Kontrol Gerektirenler ve diğer sekmelerden inceleyip düzenleyebilirsiniz.`, 'ok');
        }
      }
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function changeDocType(idx, newType) {
    setBusy(true);
    try {
      const next = parsedDocs.map((d, i) => (i === idx ? { ...d, forceType: newType, type: newType } : d));
      await syncDocs(next);
      toast('Belge yeni türle yeniden ayrıştırıldı.', 'ok');
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function removeDoc(idx) {
    setBusy(true);
    try {
      await syncDocs(parsedDocs.filter((_, j) => j !== idx));
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function saveDraft(cleanDraft) {
    setBusy(true);
    try {
      const res = await api('/api/import', { method: 'POST', body: { ...cleanDraft, mode } });
      await reloadSchoolData();
      setParsedDocs([]);
      setDraft(null);
      setDraftIssues([]);
      toast(`Kaydedildi: ${res.summary.teacherCount} öğretmen, ${res.summary.slotCount} ders, ${res.summary.dutyCount} nöbet.`, 'ok');
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function loadDemo() {
    setBusy(true);
    try {
      await api('/api/demo', { method: 'POST', body: { date: '2026-12-22' } });
      await reloadSchoolData();
      toast('Örnek Aydın Lisesi verisi yüklendi.', 'ok');
      onGoDaily('2026-12-22');
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function toggleExclude(t) {
    await api(`/api/teachers/${t.id}`, { method: 'PUT', body: { exclude_auto: !t.exclude_auto } });
    reloadSchoolData();
  }

  async function saveTeacherField(t, patch) {
    try {
      await api(`/api/teachers/${t.id}`, { method: 'PUT', body: patch });
      await reloadSchoolData();
      toast('Öğretmen güncellendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function addTeacher(e) {
    e.preventDefault();
    try {
      await api('/api/teachers', { method: 'POST', body: newTeacher });
      setNewTeacher({ name: '', branch: '', homeroom: '' });
      reloadSchoolData();
      toast('Öğretmen eklendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function deleteTeacher(t) {
    if (!confirm(`${t.name} silinsin mi?`)) return;
    await api(`/api/teachers/${t.id}`, { method: 'DELETE' });
    reloadSchoolData();
  }

  const activeTeacherId = +(selTeacherId || schoolData.teachers[0]?.id || 0);
  const activeTeacherName = schoolData.teachers.find(t => t.id === activeTeacherId)?.name || '';
  const activeClass = selClass || schoolData.classNames[0] || '';

  return html`<div class="stack">
    <div class="tabs-sub">
      <button class=${sub === 'pdf' ? 'on' : ''} onClick=${() => setSub('pdf')}>PDF Yükle & İncele</button>
      <button class=${sub === 'teachers' ? 'on' : ''} onClick=${() => setSub('teachers')}>Öğretmenler (${schoolData.teachers.length})</button>
      <button class=${sub === 'schedule' ? 'on' : ''} onClick=${() => setSub('schedule')}>Ders Programı</button>
      <button class=${sub === 'duties' ? 'on' : ''} onClick=${() => setSub('duties')}>Nöbet Çizelgesi</button>
    </div>

    ${sub === 'pdf' && html`<div class="card stack">
      <div class="row between">
        <div>
          <h2 style="margin:0">Okul Belgelerini Yükle (PDF)</h2>
          <div class="small mute">Öğretmen El Programı, Haftalık Nöbet Çizelgesi ve Sınıf Ders Programı PDF'lerini tek tek veya birlikte bırakın. Emin olunmayan her kayıt işaretlenir ve elle düzeltilebilir.</div>
        </div>
        <button class="dark" disabled=${busy} onClick=${loadDemo}>Örnek Veri Yükle (Demo)</button>
      </div>

      <div class="dropzone" onClick=${() => fileRef.current?.click()}
        onDragOver=${e => e.preventDefault()}
        onDrop=${e => { e.preventDefault(); if (e.dataTransfer.files?.length) handleFiles([...e.dataTransfer.files]); }}>
        <input ref=${fileRef} type="file" accept=".pdf,application/pdf" multiple style="display:none"
          onChange=${e => { if (e.target.files?.length) handleFiles([...e.target.files]); e.target.value = ''; }} />
        <strong>${busy ? 'PDF işleniyor...' : 'PDF dosyalarını buraya sürükleyin veya tıklayıp seçin'}</strong>
        <div class="small mute" style="margin-top:4px">PDF sayfaları güvenle okunup analiz edilir; kaydetmeden önce her alanı düzenleyebilirsiniz.</div>
      </div>

      ${parsedDocs.length > 0 && html`<div class="stack">
        <div class="row">
          ${parsedDocs.map((d, i) => html`<span class="chip" key=${i}>
            <select style="width:auto;padding:2px 6px;font-size:.78rem" value=${d.type} onChange=${e => changeDocType(i, e.target.value)}>
              <option value="teacher_schedule">Öğretmen Ders Programı</option>
              <option value="duty_schedule">Haftalık Nöbet Çizelgesi</option>
              <option value="class_schedule">Sınıf Ders Programı</option>
            </select>
            <span class="mute">${d.fileName} (${d.pageCount} s.)</span>
            <button onClick=${() => removeDoc(i)}>×</button>
          </span>`)}
        </div>

        ${draft && html`<${ImportReviewStudio}
          draft=${draft}
          setDraft=${setDraft}
          initialIssues=${draftIssues}
          onValidateDraft=${d => api('/api/pdf/validate', { method: 'POST', body: { draft: d } }).then(r => r.issues || [])}
          mode=${mode}
          setMode=${setMode}
          busy=${busy}
          onSave=${saveDraft}
          TeacherPicker=${TeacherPicker}
          toast=${toast}
        />`}
      </div>`}
    </div>`}

    ${sub === 'teachers' && html`<div class="card stack">
      <form class="row" onSubmit=${addTeacher}>
        <input class="grow" required placeholder="Ad Soyad" value=${newTeacher.name} onInput=${e => setNewTeacher(x => ({ ...x, name: e.target.value }))} />
        <input class="grow" placeholder="Branş" value=${newTeacher.branch} onInput=${e => setNewTeacher(x => ({ ...x, branch: e.target.value }))} />
        <input style="max-width:110px" placeholder="Sınıf Ögr." value=${newTeacher.homeroom} onInput=${e => setNewTeacher(x => ({ ...x, homeroom: e.target.value }))} />
        <button class="primary">+ Ekle</button>
      </form>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Ad Soyad</th><th>Branş</th><th>Sınıf</th><th>Nöbet</th><th>Haftalık Ders</th><th>Otomatik Hariç</th><th></th></tr></thead>
          <tbody>
            ${schoolData.teachers.map(t => {
              const hs = schoolData.slots.filter(s => s.teacher_id === t.id).length;
              const td = schoolData.duties.filter(d => d.teacher_id === t.id).map(d => `${DAY_NAMES[d.day].slice(0, 3)} ${d.location}`).join(', ');
              return html`<tr key=${t.id}>
                <td><b>${t.name}</b></td>
                <td>${t.branch || '—'}</td>
                <td>${t.homeroom || '—'}</td>
                <td class="small">${td || '—'}</td>
                <td class="mono">${hs}</td>
                <td><label class="chk"><input type="checkbox" checked=${!!t.exclude_auto} onChange=${() => toggleExclude(t)} /> Hariç</label></td>
                <td class="row end" style="flex-wrap:nowrap;gap:4px">
                  <button class="sm" onClick=${() => setEditingTeacher({ ...t })}>Düzenle</button>
                  <button class="sm danger" onClick=${() => deleteTeacher(t)}>Sil</button>
                </td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>
    </div>`}

    ${sub === 'schedule' && html`<div class="card stack">
      <div class="row between">
        <div class="row">
          <button class=${'sm ' + (viewMode === 'teacher' ? 'dark' : '')} onClick=${() => setViewMode('teacher')}>Öğretmen Bazlı</button>
          <button class=${'sm ' + (viewMode === 'class' ? 'dark' : '')} onClick=${() => setViewMode('class')}>Sınıf Bazlı</button>
        </div>
        ${viewMode === 'teacher'
          ? html`<select style="max-width:280px" value=${activeTeacherId} onChange=${e => setSelTeacherId(e.target.value)}>
              ${schoolData.teachers.map(t => html`<option value=${t.id}>${t.name}</option>`)}
            </select>`
          : html`<select style="max-width:160px" value=${activeClass} onChange=${e => setSelClass(e.target.value)}>
              ${schoolData.classNames.map(c => html`<option value=${c}>${c}</option>`)}
            </select>`
        }
      </div>
      <div class="small mute">Öğretmen görünümünde herhangi bir hücreye tıklayarak dersi düzenleyebilir veya silebilirsiniz.</div>
      <div class="table-wrap">
        <table class="grid-schedule">
          <thead><tr><th>Gün</th>${Array.from({ length: Math.max(6, schoolData.org?.settings?.periodsPerDay || 8, ...schoolData.slots.map(s => +s.period || 0)) }, (_, i) => i + 1).map(p => html`<th>${p}. Ders</th>`)}</tr></thead>
          <tbody>
            ${[1, 2, 3, 4, 5].map(day => html`<tr key=${day}>
              <td><b>${DAY_NAMES[day]}</b></td>
              ${Array.from({ length: Math.max(6, schoolData.org?.settings?.periodsPerDay || 8, ...schoolData.slots.map(s => +s.period || 0)) }, (_, i) => i + 1).map(p => {
                if (viewMode === 'teacher') {
                  const sl = schoolData.slots.find(s => s.teacher_id === activeTeacherId && s.day === day && s.period === p);
                  return html`<td class="slot" onClick=${() => setSlotModal({ teacher_id: activeTeacherId, teacher_name: activeTeacherName, day, period: p, slot: sl || null })}>
                    ${sl ? html`<strong>${sl.class_name}</strong><span class="mute">${sl.subject_code}</span>` : ''}
                  </td>`;
                }
                const sls = schoolData.slots.filter(s => s.class_name === activeClass && s.day === day && s.period === p);
                return html`<td>
                  ${sls.map(s => {
                    const tn = schoolData.teachers.find(t => t.id === s.teacher_id)?.name || '';
                    return html`<div key=${s.id}><strong>${s.subject_code}</strong> <span class="mute">${tn.split(' ')[0]}</span></div>`;
                  })}
                </td>`;
              })}
            </tr>`)}
          </tbody>
        </table>
      </div>
    </div>`}

    ${sub === 'duties' && html`<div class="card stack">
      <div class="small mute">Bir hücreye tıklayarak o gün/yerdeki nöbetçi öğretmenleri güncelleyebilirsiniz.</div>
      <div class="table-wrap">
        <table class="grid-schedule">
          <thead><tr><th>Gün</th>${schoolData.locations.map(loc => html`<th>${loc}</th>`)}</tr></thead>
          <tbody>
            ${[1, 2, 3, 4, 5].map(day => html`<tr key=${day}>
              <td><b>${DAY_NAMES[day]}</b></td>
              ${schoolData.locations.map(loc => {
                const items = schoolData.duties.filter(d => d.day === day && d.location === loc);
                const entries = items.map(it => {
                  const t = schoolData.teachers.find(x => x.id === it.teacher_id);
                  return { teacher_name: t?.name || '', raw_name: t?.name || '', matched: !!t };
                });
                return html`<td class="slot" onClick=${() => setDutyModal({ day, location: loc, entries })}>
                  ${items.map(it => {
                    const nm = schoolData.teachers.find(t => t.id === it.teacher_id)?.name || '';
                    return html`<div key=${it.id}>${nm}</div>`;
                  })}
                </td>`;
              })}
            </tr>`)}
          </tbody>
        </table>
      </div>
    </div>`}

    ${editingTeacher && html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) setEditingTeacher(null); }}>
      <form class="card modal stack" onSubmit=${async e => {
        e.preventDefault();
        await saveTeacherField(editingTeacher, {
          name: editingTeacher.name,
          branch: editingTeacher.branch,
          homeroom: editingTeacher.homeroom,
          short_code: editingTeacher.short_code,
          club: editingTeacher.club,
          exclude_auto: !!editingTeacher.exclude_auto,
        });
        setEditingTeacher(null);
      }}>
        <div class="row between"><h3 style="margin:0">Öğretmeni Düzenle</h3><button type="button" class="sm" onClick=${() => setEditingTeacher(null)}>Kapat</button></div>
        <div class="fields">
          <label>Ad Soyad<input required value=${editingTeacher.name} onInput=${e => setEditingTeacher(x => ({ ...x, name: e.target.value }))} /></label>
          <label>Branş<input value=${editingTeacher.branch || ''} onInput=${e => setEditingTeacher(x => ({ ...x, branch: e.target.value }))} /></label>
          <label>Sınıf Öğr.<input value=${editingTeacher.homeroom || ''} onInput=${e => setEditingTeacher(x => ({ ...x, homeroom: e.target.value }))} /></label>
          <label>Kısaltma<input value=${editingTeacher.short_code || ''} onInput=${e => setEditingTeacher(x => ({ ...x, short_code: e.target.value }))} /></label>
        </div>
        <label>Kulüp / Eğitici Kol<input value=${editingTeacher.club || ''} onInput=${e => setEditingTeacher(x => ({ ...x, club: e.target.value }))} /></label>
        <label class="chk"><input type="checkbox" checked=${!!editingTeacher.exclude_auto} onChange=${e => setEditingTeacher(x => ({ ...x, exclude_auto: e.target.checked }))} /> Otomatik görevlendirmeden hariç tut</label>
        <div class="row end"><button type="button" onClick=${() => setEditingTeacher(null)}>Vazgeç</button><button class="primary">Kaydet</button></div>
      </form>
    </div>`}

    ${slotModal && html`<${SlotEditModal}
      title=${`${slotModal.teacher_name} — ${DAY_NAMES[slotModal.day]} ${slotModal.period}. ders`}
      slot=${slotModal.slot}
      onClose=${() => setSlotModal(null)}
      onSave=${async patch => {
        await api('/api/schedule/slot', { method: 'PUT', body: { teacher_id: slotModal.teacher_id, day: slotModal.day, period: slotModal.period, ...patch } });
        setSlotModal(null);
        reloadSchoolData();
        toast('Ders güncellendi.', 'ok');
      }}
      onDelete=${slotModal.slot ? async () => {
        await api('/api/schedule/slot', { method: 'PUT', body: { teacher_id: slotModal.teacher_id, day: slotModal.day, period: slotModal.period, class_name: '' } });
        setSlotModal(null);
        reloadSchoolData();
        toast('Ders silindi.');
      } : null}
    />`}

    ${dutyModal && html`<${DutyCellModal}
      title=${`${DAY_NAMES[dutyModal.day]} — ${dutyModal.location}`}
      teachers=${schoolData.teachers}
      entries=${dutyModal.entries}
      TeacherPicker=${TeacherPicker}
      onClose=${() => setDutyModal(null)}
      onSave=${async list => {
        const ids = list.map(it => schoolData.teachers.find(t => t.name === it.teacher_name)?.id).filter(Boolean);
        await api('/api/duties/cell', { method: 'PUT', body: { day: dutyModal.day, location: dutyModal.location, teacher_ids: ids } });
        setDutyModal(null);
        reloadSchoolData();
        toast('Nöbet hücresi güncellendi.', 'ok');
      }}
    />`}
  </div>`;
}

// --- REPORTS VIEW ---
function ReportsView({ toast }) {
  const [ym, setYm] = useState(todayIso().slice(0, 7));
  const [data, setData] = useState(null);

  async function load(targetYm = ym) {
    try {
      const { from, to } = monthBounds(targetYm);
      const r = await api(`/api/reports?from=${from}&to=${to}`);
      setData(r);
    } catch (err) { toast(err.message, 'bad'); }
  }
  useEffect(() => { load(ym); }, [ym]);

  const maxLoad = useMemo(() => Math.max(1, ...(data?.summary || []).map(r => r.assignedTotal)), [data]);

  return html`<div class="stack">
    <div class="row between">
      <div class="row">
        <label style="display:flex;align-items:center;gap:8px">Ay: <input type="month" style="width:auto" value=${ym} onChange=${e => setYm(e.target.value)} /></label>
      </div>
      <div class="row">
        <button class="primary" disabled=${!data} onClick=${() => exportMonthlyXlsx(data)}>Excel İndir (.xlsx)</button>
        <button onClick=${() => window.print()}>Yazdır</button>
      </div>
    </div>

    ${data && html`
      <div class="stats">
        <div class="stat"><b>${data.totals.totalAssignedLessons}</b><span>Toplam Doldurulan Ders</span></div>
        <div class="stat"><b>${data.totals.totalDutySubs}</b><span>Yedek Nöbet Görevi</span></div>
        <div class="stat"><b>${data.totals.totalAbsenceRecords}</b><span>İzin Kaydı</span></div>
      </div>

      <div class="card tight">
        <h3 style="margin-bottom:8px">Öğretmen Bazlı Adalet & Ek Ders Özeti</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Öğretmen</th><th>Branş</th><th>Doldurulan Ders</th><th>Dağılım</th><th>Nöbetçi / Boş</th><th>Yedek Nöbet</th><th>İzin (Gün / Ders)</th></tr></thead>
            <tbody>
              ${data.summary.map(r => html`<tr key=${r.teacher_id}>
                <td><b>${r.name}</b></td>
                <td class="small mute">${r.branch || '—'}</td>
                <td class="mono"><b>${r.assignedTotal}</b></td>
                <td><div class="bar-track"><div class="bar-fill" style=${{ width: `${(r.assignedTotal / maxLoad) * 100}%` }}></div></div></td>
                <td class="mono small">${r.assignedAsDuty} / ${r.assignedAsFree}</td>
                <td class="mono">${r.dutySubCount}</td>
                <td class="mono small">${r.absentDays} gün / ${r.absentLessons} ders</td>
              </tr>`)}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card tight">
        <h3 style="margin-bottom:8px">Günlük Görevlendirme Dökümü (${data.assignments.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tarih</th><th>Ders</th><th>Sınıf</th><th>Görevlendirilen</th><th>Tür</th><th>Gelmeyen</th></tr></thead>
            <tbody>
              ${data.assignments.length ? data.assignments.map(a => html`<tr key=${a.id}>
                <td class="mono">${a.date}</td>
                <td class="mono">${a.period}.</td>
                <td><b>${a.class_name}</b></td>
                <td>${a.assigned_name}</td>
                <td><span class=${'badge ' + (a.assigned_role === 'nobetci' ? 'ok' : 'warn')}>${a.assigned_role === 'nobetci' ? 'Nöbetçi' : 'Boş Saat'}</span></td>
                <td class="mute">${a.absent_name}</td>
              </tr>`) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:14px">Bu ay kayıtlı görevlendirme yok.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `}
  </div>`;
}

function normalizeBellList(list, fallback, count) {
  const src = Array.isArray(list) ? list : [];
  const base = Array.isArray(fallback) ? fallback : [];
  return Array.from({ length: count }, (_, i) => {
    const p = i + 1;
    const found = src.find(x => +x.period === p) || base.find(x => +x.period === p);
    return { period: p, start: found?.start || '', end: found?.end || '' };
  });
}

// --- SETTINGS VIEW ---
function SettingsView({ org, user, onOrgUpdated, toast }) {
  const initCount = Math.max(4, Math.min(12, +org.settings.periodsPerDay || 8));
  const [form, setForm] = useState({
    name: org.name,
    district: org.district || '',
    principal: org.principal || '',
    settings: {
      ...org.settings,
      periodsPerDay: initCount,
      bellSchedule: {
        mon_thu: normalizeBellList(org.settings.bellSchedule?.mon_thu, DEFAULT_BELL_SCHEDULE.mon_thu, initCount),
        fri: normalizeBellList(org.settings.bellSchedule?.fri, DEFAULT_BELL_SCHEDULE.fri, initCount),
      },
    },
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const restoreRef = useRef(null);

  const setS = (k, v) => setForm(f => ({ ...f, settings: { ...f.settings, [k]: v } }));
  const setBell = (group, idx, field, val) => setForm(f => {
    const next = [...f.settings.bellSchedule[group]];
    next[idx] = { ...next[idx], [field]: val };
    return { ...f, settings: { ...f.settings, bellSchedule: { ...f.settings.bellSchedule, [group]: next } } };
  });
  const resetBells = () => setForm(f => {
    const c = Math.max(4, Math.min(12, +f.settings.periodsPerDay || 8));
    return {
      ...f,
      settings: {
        ...f.settings,
        bellSchedule: {
          mon_thu: normalizeBellList(DEFAULT_BELL_SCHEDULE.mon_thu, DEFAULT_BELL_SCHEDULE.mon_thu, c),
          fri: normalizeBellList(DEFAULT_BELL_SCHEDULE.fri, DEFAULT_BELL_SCHEDULE.fri, c),
        },
      },
    };
  });

  async function save(e) {
    e.preventDefault();
    try {
      const res = await api('/api/org', { method: 'PUT', body: form });
      onOrgUpdated(res.org);
      toast('Ayarlar kaydedildi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function changePw(e) {
    e.preventDefault();
    try {
      await api('/api/me/password', { method: 'PUT', body: pw });
      setPw({ currentPassword: '', newPassword: '' });
      toast('Şifre güncellendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function downloadBackup() {
    const data = await api('/api/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dersnobet-yedek-${todayIso()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleRestore(file) {
    if (!confirm('Mevcut tüm okul verisi yedek dosyasıyla değiştirilecek. Emin misiniz?')) return;
    try {
      const json = JSON.parse(await file.text());
      const res = await api('/api/restore', { method: 'POST', body: json });
      onOrgUpdated(res.org);
      toast('Yedek geri yüklendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  return html`<div class="stack" style="max-width:860px">
    <form class="card stack" onSubmit=${save}>
      <h2>Okul Bilgileri & Görevlendirme Kuralları</h2>
      <div class="fields">
        <label>Okul Adı<input required value=${form.name} onInput=${e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
        <label>İlçe / Kaymakamlık<input value=${form.district} onInput=${e => setForm(f => ({ ...f, district: e.target.value }))} /></label>
        <label>Okul Müdürü<input value=${form.principal} onInput=${e => setForm(f => ({ ...f, principal: e.target.value }))} /></label>
      </div>
      <div class="fields">
        <label>Öncelik Sırası
          <select value=${form.settings.priorityMode} onChange=${e => setS('priorityMode', e.target.value)}>
            <option value="duty_first">Önce Nöbetçi, yetmezse Okulda Boş Öğretmen</option>
            <option value="duty_only">Yalnızca Nöbetçiler (yetmeyen boş kalsın)</option>
            <option value="branch_first">Önce Aynı Branş (nöbetçi → okulda boş)</option>
          </select>
        </label>
        <label>Çok Öğretmenli Dersler (BGM / GRSMÜZ)
          <select value=${form.settings.splitLessonMode} onChange=${e => setS('splitLessonMode', e.target.value)}>
            <option value="per_absent">Her gelmeyen öğretmen için 1 görevli ata</option>
            <option value="only_if_none_present">Ortak öğretmen dersteyse ekstra atama</option>
          </select>
        </label>
        <label>Günlük Üst Sınır (ders)<input type="number" min="1" max="12" value=${form.settings.maxDailyAssignments} onInput=${e => setS('maxDailyAssignments', +e.target.value)} /></label>
        <label>Günlük Ders Saati (6–12)
          <input type="number" min="6" max="12" value=${form.settings.periodsPerDay} onInput=${e => {
            const c = Math.max(6, Math.min(12, +e.target.value || 8));
            setForm(f => ({
              ...f,
              settings: {
                ...f.settings,
                periodsPerDay: c,
                bellSchedule: {
                  mon_thu: normalizeBellList(f.settings.bellSchedule.mon_thu, DEFAULT_BELL_SCHEDULE.mon_thu, c),
                  fri: normalizeBellList(f.settings.bellSchedule.fri, DEFAULT_BELL_SCHEDULE.fri, c),
                },
              },
            }));
          }} />
        </label>
        <label>Kart Başlık Rengi<input type="color" value=${form.settings.cardColor || '#1b7f4b'} onInput=${e => setS('cardColor', e.target.value)} /></label>
      </div>
      <div class="row">
        ${form.settings.priorityMode !== 'duty_only' && html`<label class="chk"><input type="checkbox" checked=${form.settings.allowNonDutyFallback !== false} onChange=${e => setS('allowNonDutyFallback', e.target.checked)} /> Nöbetçi yetmezse okulda boş öğretmene düş</label>`}
        <label class="chk"><input type="checkbox" checked=${!!form.settings.keepBlocksTogether} onChange=${e => setS('keepBlocksTogether', e.target.checked)} /> Blok dersleri aynı öğretmene ver</label>
        <label class="chk"><input type="checkbox" checked=${!!form.settings.showDutyChangesOnCard} onChange=${e => setS('showDutyChangesOnCard', e.target.checked)} /> Kartta nöbet değişikliklerini göster</label>
        <label class="chk"><input type="checkbox" checked=${!!form.settings.showLeavePeriodsOnCard} onChange=${e => setS('showLeavePeriodsOnCard', e.target.checked)} /> Saatlik izinlerde saat aralığını göster</label>
        <label class="chk"><input type="checkbox" checked=${!!form.settings.autoAssignOnAbsence} onChange=${e => setS('autoAssignOnAbsence', e.target.checked)} /> İzin eklenince varsayılan otomatik eşleştir</label>
      </div>
      <div class="row between" style="padding-top:8px;border-top:1px solid var(--line)">
        <h3 style="margin:0">Zil Saatleri</h3>
        <button type="button" class="sm" onClick=${resetBells}>Varsayılan Saatlere Dön</button>
      </div>
      <div class="bell-grid">
        <div>
          <div class="small mute" style="font-weight:700;margin-bottom:6px">Pazartesi – Perşembe</div>
          <table class="bell-table">
            <thead><tr><th>Ders</th><th>Başlangıç</th><th>Bitiş</th></tr></thead>
            <tbody>
              ${form.settings.bellSchedule.mon_thu.map((b, i) => html`<tr key=${b.period}>
                <td class="mono"><b>${b.period}.</b></td>
                <td><input type="text" class="mono" placeholder="08:30" pattern="\\d{2}:\\d{2}" value=${b.start} onInput=${e => setBell('mon_thu', i, 'start', e.target.value)} /></td>
                <td><input type="text" class="mono" placeholder="09:10" pattern="\\d{2}:\\d{2}" value=${b.end} onInput=${e => setBell('mon_thu', i, 'end', e.target.value)} /></td>
              </tr>`)}
            </tbody>
          </table>
        </div>
        <div>
          <div class="small mute" style="font-weight:700;margin-bottom:6px">Cuma</div>
          <table class="bell-table">
            <thead><tr><th>Ders</th><th>Başlangıç</th><th>Bitiş</th></tr></thead>
            <tbody>
              ${form.settings.bellSchedule.fri.map((b, i) => html`<tr key=${b.period}>
                <td class="mono"><b>${b.period}.</b></td>
                <td><input type="text" class="mono" placeholder="08:30" pattern="\\d{2}:\\d{2}" value=${b.start} onInput=${e => setBell('fri', i, 'start', e.target.value)} /></td>
                <td><input type="text" class="mono" placeholder="09:10" pattern="\\d{2}:\\d{2}" value=${b.end} onInput=${e => setBell('fri', i, 'end', e.target.value)} /></td>
              </tr>`)}
            </tbody>
          </table>
        </div>
      </div>
      <div class="row end"><button class="primary">Ayarları Kaydet</button></div>
    </form>

    <div class="card stack">
      <h3>Yedekleme & Veri Taşıma</h3>
      <div class="row">
        <button onClick=${downloadBackup}>JSON Yedek İndir</button>
        <button onClick=${() => restoreRef.current?.click()}>JSON Yedekten Geri Yükle</button>
        <input ref=${restoreRef} type="file" accept=".json,application/json" style="display:none"
          onChange=${e => { if (e.target.files?.[0]) handleRestore(e.target.files[0]); e.target.value = ''; }} />
      </div>
    </div>

    <form class="card stack" onSubmit=${changePw}>
      <h3>Hesap & Şifre (${user.email})</h3>
      <div class="fields">
        <label>Mevcut Şifre<input type="password" required value=${pw.currentPassword} onInput=${e => setPw(x => ({ ...x, currentPassword: e.target.value }))} /></label>
        <label>Yeni Şifre<input type="password" required minlength="6" value=${pw.newPassword} onInput=${e => setPw(x => ({ ...x, newPassword: e.target.value }))} /></label>
      </div>
      <div class="row end"><button>Şifreyi Güncelle</button></div>
    </form>
  </div>`;
}

// --- SITE ADMIN VIEW ---
function AdminView({ toast }) {
  const [orgs, setOrgs] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await api('/api/admin/orgs');
      setOrgs(data.orgs || []);
      const next = {};
      for (const o of data.orgs || []) next[o.id] = { plan: o.plan || 'free', months: 12 };
      setDrafts(next);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function saveOrgPlan(o) {
    const d = drafts[o.id] || { plan: o.plan || 'free', months: 12 };
    try {
      await api(`/api/admin/orgs/${o.id}`, { method: 'PUT', body: { plan: d.plan, months: +d.months || 12 } });
      toast(`${o.name} planı güncellendi.`, 'ok');
      load();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  return html`<div class="card stack">
    <div class="row between">
      <h2 style="margin:0">Site Yönetimi — Kurumlar (${orgs.length})</h2>
      <button class="sm" onClick=${load} disabled=${loading}>${loading ? 'Yükleniyor...' : 'Yenile'}</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Okul Adı</th><th>İlçe</th><th>Öğretmen</th><th>Görevlendirme</th><th>Plan</th><th>Bitiş</th><th style="min-width:210px">Güncelle</th></tr></thead>
        <tbody>
          ${orgs.length ? orgs.map(o => {
            const d = drafts[o.id] || { plan: o.plan || 'free', months: 12 };
            const untilTxt = o.plan_until ? new Date(o.plan_until).toLocaleDateString('tr-TR') : '—';
            return html`<tr key=${o.id}>
              <td><b>${o.name}</b></td>
              <td class="small mute">${o.district || '—'}</td>
              <td class="mono">${o.teacher_count}</td>
              <td class="mono">${o.assignment_count}</td>
              <td><span class=${'badge ' + (o.plan === 'free' ? '' : 'ok')}>${o.plan}</span></td>
              <td class="mono small">${untilTxt}</td>
              <td>
                <div class="row" style="flex-wrap:nowrap;gap:6px">
                  <select style="width:90px" value=${d.plan} onChange=${e => setDrafts(x => ({ ...x, [o.id]: { ...d, plan: e.target.value } }))}>
                    <option value="free">free</option>
                    <option value="okul">okul</option>
                    <option value="pro">pro</option>
                  </select>
                  <input type="number" min="1" max="60" style="width:62px" title="Eklenecek ay" value=${d.months} onInput=${e => setDrafts(x => ({ ...x, [o.id]: { ...d, months: +e.target.value } }))} />
                  <button class="sm primary" onClick=${() => saveOrgPlan(o)}>Kaydet</button>
                </div>
              </td>
            </tr>`;
          }) : html`<tr><td colspan="7" class="mute" style="text-align:center;padding:16px">Kayıtlı kurum yok.</td></tr>`}
        </tbody>
      </table>
    </div>
  </div>`;
}

// --- APP ROOT ---
function App() {
  const [auth, setAuth] = useState({ loading: true, user: null, org: null });
  const [tab, setTab] = useState('daily');
  const [date, setDate] = useState(todayIso());
  const [schoolData, setSchoolData] = useState({ teachers: [], slots: [], duties: [], classNames: [], locations: [] });
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);

  const toast = (msg, kind = '') => {
    setToastMsg({ msg, kind });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 3500);
  };

  async function loadSchool() {
    const sd = await api('/api/school-data');
    setSchoolData(sd);
    if (sd.org) setAuth(a => ({ ...a, org: sd.org }));
  }

  useEffect(() => {
    api('/api/me')
      .then(async d => {
        setAuth({ loading: false, user: d.user, org: d.org });
        await loadSchool();
      })
      .catch(() => setAuth({ loading: false, user: null, org: null }));
  }, []);

  async function logout() {
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    setTok('');
    setAuth({ loading: false, user: null, org: null });
    setSchoolData({ teachers: [], slots: [], duties: [], classNames: [], locations: [] });
  }

  if (auth.loading) return html`<div class="wrap mute">Yükleniyor...</div>`;
  if (!auth.user) return html`<${AuthScreen}
    onAuth=${async d => { setAuth({ loading: false, user: d.user, org: d.org }); await loadSchool(); }}
    toast=${toast}
  />${toastMsg && html`<div class=${'toast ' + toastMsg.kind}>${toastMsg.msg}</div>`}`;

  return html`<div>
    <header class="top">
      <div class="brand">
        <span class="brand-mark">D</span>
        <div>
          <div style="line-height:1.1">DersNöbet</div>
          <div class="small mute" style="font-weight:500">${auth.org?.name || ''}</div>
        </div>
      </div>
      <nav class="nav">
        <button class=${tab === 'daily' ? 'on' : ''} onClick=${() => setTab('daily')}>Günlük</button>
        <button class=${tab === 'absences' ? 'on' : ''} onClick=${() => setTab('absences')}>Planlı İzinler</button>
        <button class=${tab === 'import' ? 'on' : ''} onClick=${() => setTab('import')}>Program & Nöbet</button>
        <button class=${tab === 'reports' ? 'on' : ''} onClick=${() => setTab('reports')}>Raporlar</button>
        <button class=${tab === 'settings' ? 'on' : ''} onClick=${() => setTab('settings')}>Ayarlar</button>
        ${auth.user.super === 1 && html`<button class=${tab === 'admin' ? 'on' : ''} onClick=${() => setTab('admin')}>Yönetim</button>`}
      </nav>
      <button class="sm" onClick=${logout}>Çıkış</button>
    </header>

    <main class="wrap">
      ${tab === 'daily' && html`<${DailyView}
        date=${date}
        setDate=${setDate}
        teachers=${schoolData.teachers}
        onNeedSchoolData=${loadSchool}
        onGoImport=${() => setTab('import')}
        toast=${toast}
      />`}
      ${tab === 'absences' && html`<${AbsencesView}
        teachers=${schoolData.teachers}
        periodsPerDay=${auth.org?.settings?.periodsPerDay || 8}
        onOpenDate=${d => { setDate(d); setTab('daily'); }}
        toast=${toast}
      />`}
      ${tab === 'import' && html`<${ImportView}
        schoolData=${schoolData}
        reloadSchoolData=${loadSchool}
        onGoDaily=${d => { setDate(d); setTab('daily'); }}
        toast=${toast}
      />`}
      ${tab === 'reports' && html`<${ReportsView} toast=${toast} />`}
      ${tab === 'settings' && html`<${SettingsView}
        org=${auth.org}
        user=${auth.user}
        onOrgUpdated=${async org => { setAuth(a => ({ ...a, org })); await loadSchool(); }}
        toast=${toast}
      />`}
      ${tab === 'admin' && auth.user.super === 1 && html`<${AdminView} toast=${toast} />`}
    </main>

    ${toastMsg && html`<div class=${'toast ' + toastMsg.kind}>${toastMsg.msg}</div>`}
  </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
