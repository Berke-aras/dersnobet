import { h, html, render, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import {
  DAY_NAMES,
  DAY_SHORT,
  MONTH_NAMES_TR,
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
import { LegalModal } from './legal.js';
import { ic } from './icons.js';
import {
  sortAssignments,
  downloadOrShareCard,
  formatWhatsAppText,
  buildPersonalMessages,
  printOfficialSheet,
  printDutyRoster,
  printTeacherSlips,
  printMonthlyReport,
  printAbsenceLedger,
  exportMonthlyXlsx,
  exportTeacherXlsx,
} from './card-export.js';

const tl = n => Number(n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL';

function waHref(phone, text) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('0')) digits = '90' + digits.slice(1);
  else if (digits.length === 10 && digits.startsWith('5')) digits = '90' + digits;
  if (digits.length < 10) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(text || '')}`;
}

function PricingModal({ cfg, onClose, onStartTrial, onOpenLegal }) {
  const price = cfg?.price ?? 400;
  const kurumPrice = cfg?.kurumPrice ?? 360;
  const stopajRate = cfg?.stopaj ?? 0.17;
  const pct = Math.round(stopajRate * 100);
  const trialLimit = cfg?.trialLimit ?? 3;
  const kurumGross = Math.round((kurumPrice / (1 - stopajRate)) * 100) / 100;
  const kurumStopaj = Math.round((kurumGross - kurumPrice) * 100) / 100;
  const wa = waHref(cfg?.contact, `Merhaba, DersNöbet yıllık okul lisansı (${tl(price)} / kurum gider pusulalı ${tl(kurumPrice)} net) hakkında bilgi ve IBAN alabilir miyim?`);

  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="card modal stack">
      <div class="row between">
        <div>
          <h2 style="margin:0">Fiyatlar & Ödeme Yöntemi</h2>
          <div class="small mute">Gizli ücret yok. Tüm okullar ${trialLimit} ücretsiz deneme hakkıyla başlar.</div>
        </div>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>

      <div class="plans">
        <div class="plan">
          <div class="row between"><h3 style="margin:0">Ücretsiz Deneme</h3><span class="badge warn">${trialLimit} hak</span></div>
          <div class="price-val">0 TL</div>
          <div class="small mute">Her okula başlangıçta bir kez</div>
          <ul>
            <li>${ic('check', 15)} <span>${trialLimit} gerçek görevlendirme hakkı</span></li>
            <li>${ic('check', 15)} <span>PDF yükleme & inceleme stüdyosu</span></li>
            <li>${ic('alert', 15)} <span>Çıktılarda DENEME SÜRÜMÜ filigranı</span></li>
          </ul>
        </div>
        <div class="plan featured">
          <div class="row between"><h3 style="margin:0;color:var(--ok)">Okul Yıllık Lisansı</h3><span class="badge ok">Önerilen</span></div>
          <div class="price-val ok">${tl(price)} <span class="small mute" style="font-family:inherit;font-weight:500">/ yıl</span></div>
          <div class="small mute">Okul / OAB gider pusulası ile <b>${tl(kurumPrice)} net</b></div>
          <ul>
            <li>${ic('check', 15)} <span>Sınırsız boş ders ve yedek nöbet atama</span></li>
            <li>${ic('check', 15)} <span>Filigransız PNG kart, WhatsApp, A4 & Excel</span></li>
            <li>${ic('check', 15)} <span>12 ay tam erişim ve günlük otomatik yedek</span></li>
          </ul>
        </div>
      </div>

      <div class="pay-box">
        <div class="pay-line"><span class="mute">Bireysel (EFT/Havale)</span><b>${tl(price)} (tüm vergiler dahil)</b></div>
        <div class="pay-line"><span class="mute">Okul / OAB Net</span><b>${tl(kurumPrice)} (hesaba yatan indirimli tutar)</b></div>
        <div class="pay-line"><span class="mute">Stopaj (%${pct}, GVK md. 18)</span><b>${tl(kurumStopaj)} (kurum vergi dairesine öder)</b></div>
        <div class="pay-line"><span class="mute">Gider Pusulası Brüt</span><b>${tl(kurumGross)}</b></div>
        ${cfg?.seller && html`<div class="pay-line"><span class="mute">Satıcı</span><b>${cfg.seller}</b></div>`}
        ${cfg?.contact && html`<div class="pay-line"><span class="mute">Telefon / WhatsApp</span><b>${cfg.contact}</b></div>`}
        ${cfg?.email && html`<div class="pay-line"><span class="mute">E-posta</span><b>${cfg.email}</b></div>`}
      </div>

      <ol class="pay-steps">
        <li>Ücretsiz hesap açıp PDF ders programınızı ve nöbet çizelgenizi deneyin.</li>
        <li>Giriş yaptıktan sonra <b>Lisans & Ödeme</b> ekranından bireysel veya okul/OAB seçeneğiyle Havale/EFT bilgilerini alın.</li>
        <li>Ödemeniz onaylandığında 12 aylık lisansınız ve filigransız tüm çıktılar hemen açılır.</li>
      </ol>

      <div class="row between">
        <div class="row">
          ${wa && html`<a class="btn" href=${wa} target="_blank" rel="noopener">${ic('message', 15)} WhatsApp'tan Sor</a>`}
          <button type="button" class="sm ghost" onClick=${() => { onClose(); onOpenLegal?.('onbilgi'); }}>Ön Bilgilendirme</button>
        </div>
        <div class="row">
          <button type="button" onClick=${onClose}>Kapat</button>
          <button type="button" class="primary" onClick=${onStartTrial}>${trialLimit} Ücretsiz Deneme ile Başla</button>
        </div>
      </div>
    </div>
  </div>`;
}

function HelpModal({ cfg, onClose, onGoImport, onGoLicense }) {
  const wa = waHref(cfg?.contact, 'Merhaba, DersNöbet kullanımı hakkında desteğe ihtiyacım var.');
  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="card modal stack">
      <div class="row between">
        <div>
          <h2 style="margin:0">Nasıl Kullanılır?</h2>
          <div class="small mute">3 kısa adımda günlük boş ders ve nöbet görevlendirme</div>
        </div>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>

      <div class="roadmap" style="grid-template-columns:1fr">
        <div class="step-card">
          <span class="step-circle">1</span>
          <div>
            <b>PDF Program & Nöbet Yükleyin</b>
            <small><b>Program & Nöbet</b> sekmesinden Öğretmen, Sınıf ve Nöbet çizelgesi PDF'lerini yükleyin. Emin olunmayan hücreler kırmızı/sarı ile işaretlenir; kaydetmeden önce düzenleyebilirsiniz.</small>
          </div>
        </div>
        <div class="step-card">
          <span class="step-circle">2</span>
          <div>
            <b>İzinli Öğretmeni Ekleyin</b>
            <small>Sabah anlık izin için <b>Günlük → + Gelmeyen Ekle</b>, ileri tarihli veya çok günlü rapor/görev için aynı formdaki <b>Çok günlü</b> seçeneğini ya da <b>Takvim & İzinler</b> sekmesini kullanın.</small>
          </div>
        </div>
        <div class="step-card">
          <span class="step-circle">3</span>
          <div>
            <b>Otomatik Eşleştirin & Paylaşın</b>
            <small><b>Otomatik Eşleştir</b> düğmesi nöbetçi öncelikli ve adil dağıtım yapar. Ardından <b>PNG Kart İndir</b>, <b>WhatsApp Metni</b>, <b>A4 İmza Föyü</b> veya <b>Excel</b> çıktısını alın.</small>
          </div>
        </div>
      </div>

      <div class="legend-bar">
        <span><i class="legend-dot ok"></i><b>Yeşil:</b> Nöbetçi (öncelikli)</span>
        <span><i class="legend-dot warn"></i><b>Sarı:</b> Okulda Boş</span>
        <span><i class="legend-dot bad"></i><b>Kırmızı:</b> Açıkta / Atanmadı</span>
        <span>${ic('lock', 13)}&nbsp;<b>Kilit:</b> Otomatik eşleştirme ve sıfırlamada korunur</span>
      </div>

      <div class="pay-box">
        ${cfg?.seller && html`<div class="pay-line"><span class="mute">Satıcı / Destek</span><b>${cfg.seller}</b></div>`}
        ${cfg?.contact && html`<div class="pay-line"><span class="mute">Telefon / WhatsApp</span><b>${cfg.contact}</b></div>`}
        ${cfg?.email && html`<div class="pay-line"><span class="mute">E-posta</span><b>${cfg.email}</b></div>`}
      </div>

      <div class="row between">
        <div class="row">
          <button type="button" class="sm" onClick=${() => { onClose(); onGoImport?.(); }}>${ic('upload', 14)} Program & Nöbet</button>
          <button type="button" class="sm" onClick=${() => { onClose(); onGoLicense?.(); }}>${ic('key', 14)} Lisans & Ödeme</button>
          ${wa && html`<a class="btn sm" href=${wa} target="_blank" rel="noopener">${ic('message', 14)} WhatsApp</a>`}
        </div>
        <button type="button" class="primary" onClick=${onClose}>Anladım</button>
      </div>
    </div>
  </div>`;
}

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

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabelTr(ym) {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTH_NAMES_TR[(m - 1) % 12] || ''} ${y}`;
}

function nextMondayIso(iso) {
  const dow = dayOfDate(iso) || 1;
  return addDaysIso(iso, 8 - dow);
}

// --- TÜRKÇE AÇILIR TAKVİM SEÇİCİ ---
function CalendarPopover({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [ym, setYm] = useState(String(value || todayIso()).slice(0, 7));
  const [calDays, setCalDays] = useState([]);
  const wrapRef = useRef(null);

  useEffect(() => { setYm(String(value || todayIso()).slice(0, 7)); }, [value]);

  useEffect(() => {
    if (!open) return;
    api(`/api/calendar?month=${ym}`).then(r => setCalDays(r.days || [])).catch(() => setCalDays([]));
  }, [open, ym]);

  useEffect(() => {
    if (!open) return;
    const onDoc = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const byDate = useMemo(() => new Map(calDays.map(d => [d.date, d])), [calDays]);
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstDow = dayOfDate(`${ym}-01`) || 1;
  const cells = [];
  for (let i = 1; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= lastDay; d++) cells.push(`${ym}-${String(d).padStart(2, '0')}`);
  const tIso = todayIso();

  return html`<div class="cal-wrap" ref=${wrapRef}>
    <button type="button" class="cal-trigger" onClick=${() => setOpen(v => !v)} aria-label="Takvim aç">
      ${ic('calendar', 16)}
      <span>${formatDateTr(value).full}</span>
      <span class="small mute">▾</span>
    </button>
    ${open && html`<div class="cal-pop">
      <div class="cal-head">
        <button type="button" class="icon sm" onClick=${() => setYm(shiftMonth(ym, -1))} aria-label="Önceki ay">${ic('left', 14)}</button>
        <b>${monthLabelTr(ym)}</b>
        <button type="button" class="icon sm" onClick=${() => setYm(shiftMonth(ym, 1))} aria-label="Sonraki ay">${ic('right', 14)}</button>
      </div>
      <div class="row" style="gap:5px;margin-bottom:8px;justify-content:center">
        <button type="button" class="sm" onClick=${() => setYm(todayIso().slice(0, 7))}>Bu Ay</button>
        <button type="button" class="sm" onClick=${() => setYm(shiftMonth(todayIso().slice(0, 7), 1))}>Gelecek Ay</button>
      </div>
      <div class="cal-grid">
        ${[1, 2, 3, 4, 5, 6, 7].map(d => html`<div class="cal-dow" key=${d}>${DAY_SHORT[d]}</div>`)}
        ${cells.map((iso, i) => {
          if (!iso) return html`<div key=${'e' + i}></div>`;
          const info = byDate.get(iso);
          const dow = dayOfDate(iso);
          const cls = 'cal-day'
            + (dow > 5 ? ' wknd' : '')
            + (iso === tIso ? ' today' : '')
            + (iso === value ? ' sel' : '')
            + (info?.absenceCount > 0 ? (info.unassignedCount > 0 ? ' has-bad' : ' has-ok') : '');
          return html`<button type="button" key=${iso} class=${cls} title=${info?.versionName || ''} onClick=${() => { onChange(iso); setOpen(false); }}>
            <span>${+iso.slice(8)}</span>
            ${info?.absenceCount > 0 && html`<span class="cal-dot"></span>`}
          </button>`;
        })}
      </div>
    </div>`}
  </div>`;
}

// --- AUTH SCREEN ---
function AuthScreen({ cfg, onAuth, onOpenLegal, toast }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', schoolName: '', district: '', principal: '', name: '', kvkk: false });
  const [busy, setBusy] = useState(false);
  const [showPricing, setShowPricing] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (mode === 'register' && !form.kvkk) {
      toast('Devam etmek için aydınlatma metnini ve sözleşmeyi onaylayın.', 'bad');
      return;
    }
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

  return html`<div class="login">
    <div class="login-side">
      <div class="brand-row">
        <span class="brand-mark" style="width:40px;height:40px;font-size:1.25rem">D</span>
        <div>
          <b>DersNöbet</b>
          <small>Okul Boş Ders, İzin ve Nöbet Sistemi</small>
        </div>
      </div>
      <h1>Sabah boş ders krizi 30 saniyede biter.</h1>
      <p class="lead">MEB ve Bilsa PDF ders programlarını yükleyin. Anlık veya planlı izin girdiğinizde sistem nöbetçileri ve boş öğretmenleri adilce eşleştirsin, WhatsApp kartını ve A4 imza föyünü anında üretsin.</p>
      <ul>
        <li>${ic('upload', 18)} <span>Öğretmen, sınıf ve nöbet PDF'lerini otomatik ayrıştırır</span></li>
        <li>${ic('sparkles', 18)} <span>Çakışmasız, blok dersleri koruyan adil görevlendirme</span></li>
        <li>${ic('share', 18)} <span>WhatsApp PNG kartı, metni, A4 imza föyü ve Excel raporu</span></li>
        <li>${ic('shield', 18)} <span>Her okulun verisi ayrı ve günlük yedekli</span></li>
      </ul>
      <div class="login-price">
        <b>Ücretsiz Deneyin</b>
        <span>Okul hesabınızı açın; ${cfg?.trialLimit || 3} ücretsiz görevlendirme hakkıyla PDF programlarınızı yükleyip sistemi hemen test edin.</span>
        <button type="button" class="sm" style="margin-top:10px;background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.35)" onClick=${() => setShowPricing(true)}>Lisans & Fiyat Bilgileri →</button>
      </div>
    </div>

    <div class="login-form-wrap">
      <div class="card stack login-form">
        <div>
          <h2 style="margin:0 0 4px">${mode === 'login' ? 'Okul Girişi' : 'Yeni Okul Hesabı Aç'}</h2>
          <div class="small mute">${mode === 'login' ? 'Kayıtlı e-posta ve şifrenizle giriş yapın.' : `${cfg?.trialLimit || 3} ücretsiz deneme hakkıyla hemen başlayın.`}</div>
        </div>
        <div class="seg-tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
          <button type="button" class=${mode === 'login' ? 'on' : ''} style="justify-content:center" onClick=${() => setMode('login')}>Giriş Yap</button>
          <button type="button" class=${mode === 'register' ? 'on' : ''} style="justify-content:center" onClick=${() => setMode('register')}>Ücretsiz Dene / Kayıt</button>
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
          <label>E-posta<input type="email" required autocomplete="email" value=${form.email} onInput=${e => set('email', e.target.value)} placeholder="idare@okul.meb.k12.tr" /></label>
          <label>Şifre<input type="password" required minlength="6" autocomplete=${mode === 'login' ? 'current-password' : 'new-password'} value=${form.password} onInput=${e => set('password', e.target.value)} placeholder="En az 6 karakter" /></label>
          ${mode === 'register' && html`<label class="chk" style="align-items:flex-start">
            <input type="checkbox" checked=${form.kvkk} onChange=${e => set('kvkk', e.target.checked)} />
            <span class="small"><a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('aydinlatma'); }}>Aydınlatma Metni</a>'ni ve <a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('sozlesme'); }}>Veri İşleme Sözleşmesi</a>'ni okudum, kabul ediyorum.</span>
          </label>`}
          <button class="primary big" style="justify-content:center;width:100%" disabled=${busy}>${busy ? 'Bekleyin...' : (mode === 'login' ? 'Giriş Yap' : 'Denemeyi Başlat')}</button>
        </form>
        <div class="small mute" style="text-align:center">
          <a href="#" onClick=${e => { e.preventDefault(); setShowPricing(true); }}>Fiyatlar & Ödeme</a> · <a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('aydinlatma'); }}>KVKK</a> · <a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('sozlesme'); }}>Sözleşme</a> · <a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('onbilgi'); }}>Ön Bilgilendirme</a>
        </div>
      </div>
    </div>
    ${showPricing && html`<${PricingModal}
      cfg=${cfg}
      onClose=${() => setShowPricing(false)}
      onStartTrial=${() => { setShowPricing(false); setMode('register'); }}
      onOpenLegal=${onOpenLegal}
    />`}
  </div>`;
}

// --- ÖĞRETMENLER ODASI DİJİTAL PANO (TV EKRANI) ---
function BoardView({ token }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(() => new Date());

  async function loadBoard() {
    try {
      const d = await api(`/api/board/${encodeURIComponent(token)}`);
      setData(d);
      setErr('');
    } catch (e) {
      setErr(e.message || 'Pano yüklenemedi.');
    }
  }

  useEffect(() => {
    loadBoard();
    const t1 = setInterval(loadBoard, 60000);
    const t2 = setInterval(() => setNow(new Date()), 1000);
    return () => { clearInterval(t1); clearInterval(t2); };
  }, [token]);

  const trNow = useMemo(() => {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
    const [hh, mm, ss] = p.split(':').map(Number);
    return { text: p, secs: hh * 3600 + mm * 60 + ss };
  }, [now]);

  const bellInfo = useMemo(() => {
    if (!data || data.weekend) return null;
    const list = (data.day === 5 ? data.org?.settings?.bellSchedule?.fri : data.org?.settings?.bellSchedule?.mon_thu) || [];
    const toSec = s => {
      const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
      return m ? (+m[1]) * 3600 + (+m[2]) * 60 : null;
    };
    const items = list.map(b => ({ period: +b.period, start: toSec(b.start), end: toSec(b.end), raw: b })).filter(x => x.start != null && x.end != null);
    if (!items.length) return null;
    const cur = items.find(x => trNow.secs >= x.start && trNow.secs < x.end);
    if (cur) {
      const rem = Math.max(0, cur.end - trNow.secs);
      return { kind: 'lesson', period: cur.period, label: `${cur.period}. Ders · Bitişe ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}` };
    }
    const next = items.find(x => x.start > trNow.secs);
    if (next) {
      const rem = Math.max(0, next.start - trNow.secs);
      return { kind: 'break', period: 0, label: `Teneffüs · ${next.period}. Derse ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}` };
    }
    return { kind: 'done', period: 0, label: 'Dersler tamamlandı' };
  }, [data, trNow.secs]);

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  };

  if (err && !data) {
    return html`<div class="board-wrap"><div class="board-card"><h1>Pano Açılamadı</h1><p class="sub">${err}</p></div></div>`;
  }
  if (!data) {
    return html`<div class="board-wrap"><div class="board-card"><h1>Pano Yükleniyor...</h1></div></div>`;
  }

  const rows = sortAssignments(data.activeAssignments || [], 'period', 'asc');
  const absent = data.absentTeachers || [];
  const dutySubs = data.dutySubstitutions || [];
  const roster = data.dayDutyRoster || [];
  const announcements = data.announcements || [];

  return html`<div class="board-wrap">
    ${data.watermarked && html`<div class="board-wm">DENEME SÜRÜMÜ — Lisanssız Önizleme</div>`}
    <div class="board-head">
      <div>
        <h1>${data.org?.name || 'DersNöbet Pano'}</h1>
        <div class="sub">${formatDateTr(data.date).full} · Öğretmenler Odası Günlük Görevlendirme Panosu</div>
      </div>
      <div class="board-clock-box">
        ${bellInfo && html`<div class=${'board-bell' + (bellInfo.kind === 'break' ? ' break' : '')}>${bellInfo.label}</div>`}
        <div class="board-clock">${trNow.text}</div>
        <button type="button" class="sm" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)" onClick=${loadBoard} title="Yenile">${ic('refresh', 16)}</button>
        <button type="button" class="sm" style="background:rgba(255,255,255,.1);color:#fff;border-color:rgba(255,255,255,.25)" onClick=${toggleFull} title="Tam Ekran">${ic('maximize', 16)}</button>
      </div>
    </div>

    ${announcements.length > 0 && html`<div class="board-news">
      ${announcements.map(a => html`<div key=${a.id}>📢 ${a.title}</div>`)}
    </div>`}

    <div class="board-grid">
      <div class="board-card">
        <h2>Boş Ders Görevlendirmeleri (${rows.length})</h2>
        ${rows.length ? rows.map((r, i) => html`<div key=${i} class=${'board-row' + (bellInfo?.period === +r.period ? ' now' : '')}>
          <span class="per">${r.period}. Ders</span>
          <span class="cls">${r.class_name}</span>
          <b>${r.assigned_teacher_name}</b>
          <span class="badge">${r.paid === 0 ? 'Gözetim' : 'Ek Ders'}</span>
        </div>`) : html`<div class="sub">Bugün için boş ders görevlendirmesi bulunmuyor.</div>`}
      </div>

      <div class="stack">
        <div class="board-card">
          <h2>Gelmeyen Öğretmenler (${absent.length})</h2>
          ${absent.length ? absent.map((a, i) => html`<div key=${i} class="board-list-item">
            <b>${a.name}${!a.fullDay && data.org?.settings?.showLeavePeriodsOnCard ? html` <span style="opacity:.75;font-weight:400">(${formatPeriodsRange(a.periods)})</span>` : ''}</b>
            <span style="opacity:.82">${a.reason}</span>
          </div>`) : html`<div class="sub">Gelmeyen öğretmen yok.</div>`}
        </div>

        ${dutySubs.length > 0 && html`<div class="board-card">
          <h2>Yedek Nöbet Değişiklikleri</h2>
          ${dutySubs.map((d, i) => html`<div key=${i} class="board-list-item">
            <span><b>${d.location}</b></span>
            <span style="color:#86efac;font-weight:700">${d.substitute_teacher_name}</span>
          </div>`)}
        </div>`}

        ${roster.length > 0 && html`<div class="board-card">
          <h2>Günün Nöbetçileri</h2>
          ${roster.map((r, i) => html`<div key=${i} class="board-list-item">
            <span style="opacity:.85">${r.location}</span>
            <span>${r.absent ? html`<span style="text-decoration:line-through;opacity:.55">${r.teacher_name}</span> → <b style="color:#86efac">${r.substitute_teacher_name || 'Bekliyor'}</b>` : html`<b>${r.teacher_name}</b>`}</span>
          </div>`)}
        </div>`}
      </div>
    </div>
  </div>`;
}

// --- NÖBETÇİ × DERS MATRİSİ (SÜRÜKLE-BIRAK & TEK-TIK TAŞIMA) ---
function DutyMatrixPanel({ dayData, onMoveAssignment, toast }) {
  const [picked, setPicked] = useState(null); // { period, class_name, subject_code, absent_teacher_id, from_teacher_id }
  const scrollRef = useRef(null);
  const ppd = dayData.periodsPerDay || dayData.org?.settings?.periodsPerDay || 8;
  const periods = Array.from({ length: ppd }, (_, i) => i + 1);
  const matrix = dayData.dutyMatrix || [];
  const absMatrix = dayData.absentMatrix || [];
  const nudge = dx => scrollRef.current?.scrollBy({ left: dx, behavior: 'smooth' });

  const openByPeriod = useMemo(() => {
    const m = new Map();
    for (const l of dayData.lessons || []) {
      const hasAsg = l.assignment && (l.assignment.status === 'merged' || l.assignment.assigned_teacher_id);
      if (!l.coveredByCoTeacher && !hasAsg) {
        if (!m.has(+l.period)) m.set(+l.period, []);
        m.get(+l.period).push(l);
      }
    }
    return m;
  }, [dayData.lessons]);

  const handleAssignToTeacher = async (task, targetTid) => {
    if (!task || !targetTid || +task.from_teacher_id === +targetTid) { setPicked(null); return; }
    await onMoveAssignment(task, String(targetTid));
    setPicked(null);
  };

  return html`<div class="card tight stack">
    <div class="row between">
      <div>
        <h3 style="margin:0">Nöbetçi × Ders Matrisi</h3>
        <div class="small mute">${picked
          ? html`<b>${picked.period}. Ders ${picked.class_name}</b> seçildi — taşımak için aynı sütundaki yeşil kesikli boş hücreye tıklayın.`
          : 'Kırmızı kalın görevleri sürükleyip veya tıklayıp aynı saatteki boş nöbetçiye taşıyabilirsiniz.'}</div>
      </div>
      <div class="row" style="gap:6px">
        ${picked && html`<button type="button" class="sm" onClick=${() => setPicked(null)}>Seçimi Bırak</button>`}
        <div class="scroll-bar-hint">
          <span>Sağa / sola kaydır</span>
          <button type="button" class="icon sm" onClick=${() => nudge(-220)} title="Tabloyu sola kaydır" aria-label="Tabloyu sola kaydır">${ic('left', 14)}</button>
          <button type="button" class="icon sm" onClick=${() => nudge(220)} title="Tabloyu sağa kaydır" aria-label="Tabloyu sağa kaydır">${ic('right', 14)}</button>
        </div>
      </div>
    </div>
    <div class="table-wrap" ref=${scrollRef}>
      <table class="matrix-tbl">
        <thead>
          <tr>
            <th class="sticky-col">Nöbetçi</th>
            <th>Konum</th>
            ${periods.map(p => html`<th key=${p}>${p}. Ders</th>`)}
          </tr>
        </thead>
        <tbody>
          ${matrix.length ? matrix.map(row => html`<tr key=${row.teacher_id}>
            <td class="sticky-col">
              <b style=${row.absent ? 'text-decoration:line-through;opacity:.55' : ''}>${row.name}</b>
              ${row.isSubstitute && html` <span class="badge ok">Yedek</span>`}
              ${row.absent && html` <span class="badge bad">İzinli</span>`}
            </td>
            <td class="small mute">${row.location || '—'}</td>
            ${periods.map(p => {
              const own = row.ownSlots[p];
              const asg = row.assignedSlots[p];
              if (row.absent) return html`<td key=${p} class="mx-cell mx-abs-off">—</td>`;
              if (own) {
                return html`<td key=${p} class="mx-cell"><span class="mx-own" title="Kendi dersi (kilitli)">${ic('lock', 11)}${own.class_name}</span></td>`;
              }
              if (asg) {
                const isPicked = picked && picked.period === p && picked.class_name === asg.class_name && picked.absent_teacher_id === asg.absent_teacher_id;
                const task = { period: p, class_name: asg.class_name, subject_code: asg.subject_code, absent_teacher_id: asg.absent_teacher_id, from_teacher_id: row.teacher_id };
                return html`<td key=${p} class="mx-cell">
                  <button
                    type="button"
                    draggable="true"
                    class=${'mx-asg' + (isPicked ? ' picked' : '')}
                    title=${`${asg.class_name} (${asg.absent_teacher_name} yerine) — sürükle veya tıkla taşı`}
                    onDragStart=${e => { setPicked(task); e.dataTransfer?.setData('text/plain', '1'); }}
                    onClick=${() => setPicked(isPicked ? null : task)}
                  >${asg.class_name}</button>
                </td>`;
              }
              const canDrop = picked && picked.period === p && picked.from_teacher_id !== row.teacher_id;
              const openNeeds = openByPeriod.get(p) || [];
              return html`<td
                key=${p}
                class=${'mx-cell mx-free' + (canDrop ? ' drop-ok' : (openNeeds.length ? ' open-need' : ''))}
                onDragOver=${e => { if (canDrop) e.preventDefault(); }}
                onDrop=${e => { e.preventDefault(); if (canDrop) handleAssignToTeacher(picked, row.teacher_id); }}
                onClick=${() => {
                  if (canDrop) handleAssignToTeacher(picked, row.teacher_id);
                  else if (openNeeds.length) {
                    const nl = openNeeds[0];
                    handleAssignToTeacher({ period: nl.period, class_name: nl.class_name, subject_code: nl.subject_code, absent_teacher_id: nl.absent_teacher_id, from_teacher_id: 0 }, row.teacher_id);
                    toast?.(`${nl.class_name} (${p}. ders) → ${row.name} olarak atandı.`, 'ok');
                  }
                }}
              >${canDrop ? html`<small class="ok">Buraya Bırak</small>` : (openNeeds.length ? html`<small>+ ${openNeeds[0].class_name}</small>` : '')}</td>`;
            })}
          </tr>`) : html`<tr><td colspan=${ppd + 2} class="mute" style="padding:14px">Bu gün için nöbetçi kaydı bulunmuyor.</td></tr>`}
          ${absMatrix.length > 0 && html`
            <tr class="mx-abs-band"><td colspan=${ppd + 2}>GELMEYENLER</td></tr>
            ${absMatrix.map(ab => html`<tr key=${'ab' + ab.teacher_id}>
              <td class="sticky-col"><b>${ab.name}</b></td>
              <td class="small mute">${ab.reason}</td>
              ${periods.map(p => {
                const l = ab.lessons[p];
                if (!l) return html`<td key=${p} class="mx-cell mx-abs-off">—</td>`;
                const ok = l.status === 'assigned' || l.status === 'merged' || l.status === 'co_teacher';
                return html`<td key=${p} class=${'mx-cell ' + (ok ? 'mx-abs-ok' : 'mx-abs-bad')} title=${l.assigned_teacher_name || 'Açıkta'}>
                  <div><b>${l.class_name}</b></div>
                  <div class="small">${l.assigned_teacher_name ? l.assigned_teacher_name.split(' ')[0] : (l.status === 'merged' ? 'Birleşti' : (l.status === 'co_teacher' ? 'Ortak' : 'Açıkta'))}</div>
                </td>`;
              })}
            </tr>`)}
          `}
        </tbody>
      </table>
    </div>
  </div>`;
}

// --- LIVE CARD PREVIEW ---
function ShareCardPreview({ dayData, watermarked, sortKey, sortDir, onSort, onDownload, onShare, onCopyText, onPrintSheet, onPrintDuty, onPrintSlips, onCopyPersonal }) {
  const [cleanOpen, setCleanOpen] = useState(false);
  const [channel, setChannel] = useState(() => {
    try {
      const saved = localStorage.getItem('dn-out-channel');
      return saved === 'print' || saved === 'wa' ? saved : 'card';
    } catch {
      return 'card';
    }
  });
  const pickChannel = next => {
    setChannel(next);
    try { localStorage.setItem('dn-out-channel', next); } catch {}
  };
  const wm = Boolean(watermarked ?? dayData.license?.watermarked);
  const color = dayData.org?.settings?.cardColor || '#1b7f4b';
  const showDuty = dayData.org?.settings?.showDutyChangesOnCard ?? true;
  const showPeriods = dayData.org?.settings?.showLeavePeriodsOnCard ?? true;
  const rows = useMemo(() => sortAssignments(dayData.activeAssignments || [], sortKey, sortDir), [dayData.activeAssignments, sortKey, sortDir]);
  const absent = dayData.absentTeachers || [];
  const dutySubs = showDuty ? (dayData.dutySubstitutions || []) : [];
  const personalMsgs = useMemo(() => buildPersonalMessages(dayData), [dayData]);
  const boardUrl = dayData.org?.board_token ? `${location.origin}${location.pathname}?pano=${encodeURIComponent(dayData.org.board_token)}` : '';
  const arrow = k => sortKey === k ? (sortDir === 'desc' ? '↓' : '↑') : '⇅';

  return html`<div class="stack">
    <div class=${'share-card' + (wm ? ' wm-card' : '')}>
      ${wm && html`<div class="wm-overlay"><span>DENEME SÜRÜMÜ</span></div>`}
      <div class="sc-banner" style=${{ background: color }}>${formatDateTr(dayData.date).card} Günü Görevlendirilenler</div>
      <div class="sc-inner">
        <table class="sc-table">
          <thead>
            <tr>
              <th><button type="button" onClick=${() => onSort('name')}>Görevli İsmi <span>${arrow('name')}</span></button></th>
              <th style="text-align:center;width:72px"><button type="button" onClick=${() => onSort('period')}>Ders <span>${arrow('period')}</span></button></th>
              <th style="text-align:center;width:72px"><button type="button" onClick=${() => onSort('class')}>Sınıf <span>${arrow('class')}</span></button></th>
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
      <div class="sc-foot">${dayData.org?.name || ''}${wm ? ' — DENEME SÜRÜMÜ' : ''}</div>
    </div>

    <div class="card tight out-dock stack">
      <div class="row between">
        <span class="small mute" style="font-weight:700">Çıktı & Paylaşım</span>
        <div class="row" style="gap:6px">
          ${wm && html`<span class="badge warn">Deneme Filigranı</span>`}
          ${boardUrl && html`<a class="small" style="font-weight:600" href=${boardUrl} target="_blank" rel="noopener">Dijital Pano ↗</a>`}
        </div>
      </div>

      <div class="seg-tabs compact" role="tablist" aria-label="Çıktı kanalı">
        <button type="button" class=${channel === 'card' ? 'on' : ''} onClick=${() => pickChannel('card')}>Kart</button>
        <button type="button" class=${channel === 'print' ? 'on' : ''} onClick=${() => pickChannel('print')}>Yazdır</button>
        <button type="button" class=${channel === 'wa' ? 'on' : ''} onClick=${() => pickChannel('wa')}>WhatsApp</button>
      </div>

      ${channel === 'card' && html`<div class="stack" style="gap:8px">
        <div class="row">
          <button type="button" class="primary grow" style="justify-content:center" onClick=${onDownload}>${ic('download', 16)} PNG İndir</button>
          <button type="button" onClick=${() => setCleanOpen(true)}>${ic('maximize', 15)} Tam Ekran</button>
          ${navigator.canShare && html`<button type="button" onClick=${onShare}>${ic('share', 15)} Paylaş</button>`}
        </div>
        <div class="small mute">Başlıklara tıklayıp sıralayabilir, Tam Ekran ile doğrudan ekran görüntüsü alabilirsiniz.</div>
      </div>`}

      ${channel === 'print' && html`<div class="out-list">
        <button type="button" class="out-row" onClick=${onPrintSheet}>
          ${ic('printer', 17)}
          <span class="out-row-tx"><b>A4 İmza Föyü</b><small>Günlük tebliğ & müdür onayı</small></span>
        </button>
        <button type="button" class="out-row" onClick=${onPrintDuty}>
          ${ic('printer', 17)}
          <span class="out-row-tx"><b>A4 Nöbet Çizelgesi</b><small>Güncel nöbetçiler ve talimatname</small></span>
        </button>
        <button type="button" class="out-row" onClick=${onPrintSlips}>
          ${ic('file', 17)}
          <span class="out-row-tx"><b>Kişi Tebliğ Fişleri</b><small>Öğretmen başına kesilebilir fiş</small></span>
        </button>
      </div>`}

      ${channel === 'wa' && html`<div class="stack" style="gap:8px">
        <button type="button" class="primary" style="justify-content:center;width:100%" onClick=${onCopyText}>${ic('copy', 16)} Grup Metnini Kopyala</button>
        ${personalMsgs.length > 0 ? html`
          <div class="small mute" style="font-weight:700;margin-top:2px">Kişiye Özel Mesaj (${personalMsgs.length})</div>
          <div class="personal-list" style="margin-top:0">
            ${personalMsgs.map(m => {
              const url = waHref(m.phone, m.text) || `https://wa.me/?text=${encodeURIComponent(m.text)}`;
              return html`<div class="personal-item" key=${m.teacher_id || m.name}>
                <span><b>${m.name}</b> <span class="mute">(${m.lessons.length} ders${m.duties.length ? ` + ${m.duties.length} nöbet` : ''})</span></span>
                <div class="row" style="gap:4px">
                  <button type="button" class="sm" onClick=${() => onCopyPersonal(m.text)}>${ic('copy', 13)} Kopyala</button>
                  <a class="btn sm primary" href=${url} target="_blank" rel="noopener">${ic('message', 13)} WhatsApp</a>
                </div>
              </div>`;
            })}
          </div>
        ` : html`<div class="small mute">Görevlendirme yapıldığında kişiye özel mesaj listesi burada oluşur.</div>`}
      </div>`}

      ${cleanOpen && html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) setCleanOpen(false); }}>
        <div class="card modal stack" style="max-width:460px;padding:14px">
          <div class=${'share-card' + (wm ? ' wm-card' : '')}>
            ${wm && html`<div class="wm-overlay"><span>DENEME SÜRÜMÜ</span></div>`}
            <div class="sc-banner" style=${{ background: color }}>${formatDateTr(dayData.date).card} Günü Görevlendirilenler</div>
            <div class="sc-inner">
              <table class="sc-table">
                <thead>
                  <tr>
                    <th><button type="button" onClick=${() => onSort('name')}>Görevli İsmi <span>${arrow('name')}</span></button></th>
                    <th style="text-align:center;width:72px"><button type="button" onClick=${() => onSort('period')}>Ders <span>${arrow('period')}</span></button></th>
                    <th style="text-align:center;width:72px"><button type="button" onClick=${() => onSort('class')}>Sınıf <span>${arrow('class')}</span></button></th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.length ? rows.map(r => html`<tr key=${`c-${r.period}-${r.class_name}-${r.absent_teacher_id}`}>
                    <td>${r.assigned_teacher_name}</td>
                    <td style="text-align:center">${r.period}</td>
                    <td style="text-align:center">${r.class_name}</td>
                  </tr>`) : html`<tr><td colspan="3" style="text-align:center;color:#6b7280;padding:12px">Henüz görevlendirme yok.</td></tr>`}
                </tbody>
              </table>
              ${dutySubs.length > 0 && html`<div class="sc-band duty">NÖBET DEĞİŞİKLİKLERİ</div>
                ${dutySubs.map(d => html`<div class="sc-abs" key=${`c-${d.location}-${d.absent_teacher_id}`}><span><b>${d.location}</b></span><span>${d.substitute_teacher_name}</span></div>`)}`}
              <div class="sc-band" style=${{ background: color }}>GELEMEYENLER</div>
              ${absent.length ? absent.map(a => html`<div class="sc-abs" key=${`c-${a.teacher_id}`}>
                <span>${a.name}${(!a.fullDay && showPeriods) ? html` <small style="color:#6b7280">(${formatPeriodsRange(a.periods)})</small>` : ''}</span>
                <span style="color:#374151;text-align:right">${a.reason}</span>
              </div>`) : html`<div class="small" style="text-align:center;color:#6b7280;padding:8px">Gelemeyen öğretmen yok.</div>`}
            </div>
            <div class="sc-foot">${dayData.org?.name || ''}${wm ? ' — DENEME SÜRÜMÜ' : ''}</div>
          </div>
          <div class="row between">
            <div class="row">
              <button type="button" class="primary" onClick=${onDownload}>${ic('download', 15)} PNG İndir</button>
              ${navigator.canShare && html`<button type="button" onClick=${onShare}>${ic('share', 15)} Paylaş</button>`}
            </div>
            <button type="button" onClick=${() => setCleanOpen(false)}>Kapat</button>
          </div>
        </div>
      </div>`}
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
function AbsenceEditModal({ absence, periodsPerDay = 8, license, onLicenseChange, onGoLicense, onClose, onSaved, toast }) {
  const initPeriods = parsePeriods(absence.periods);
  const [startDate, setStartDate] = useState(absence.start_date);
  const [endDate, setEndDate] = useState(absence.end_date);
  const [reason, setReason] = useState(absence.reason || LEAVE_TYPES[0]);
  const [allDay, setAllDay] = useState(!initPeriods);
  const [periods, setPeriods] = useState(initPeriods || []);
  const [note, setNote] = useState(absence.note || '');
  const [autoReassign, setAutoReassign] = useState(license?.status !== 'trial');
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
          const r = await api(`/api/day/${d}/auto-assign`, { method: 'POST', body: { includeDuties: true } });
          if (r?.day?.license) onLicenseChange?.(r.day.license);
        }
      }
      toast(autoReassign ? 'İzin güncellendi ve tekrar eşleştirildi.' : 'İzin güncellendi.', 'ok');
      onSaved(res);
    } catch (err) {
      if (err?.data?.license) onLicenseChange?.(err.data.license);
      toast(err.message, 'bad');
      if (err.status === 402) { onClose(); onGoLicense?.(); }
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
            <button type="button" class=${'pill' + (periods.includes(p) ? ' on' : '')} onClick=${() => togglePeriod(p)}>${p}. Ders</button>
          `)}
        </div>`}
      </div>
      <div class="row between">
        <label class="chk"><input type="checkbox" checked=${autoReassign} onChange=${e => setAutoReassign(e.target.checked)} /> Güncelleyince o günü tekrar otomatik eşleştir${license?.status === 'trial' ? ' (her gün 1 deneme hakkı kullanır)' : ''}</label>
        <div class="row">
          <button type="button" onClick=${onClose}>Vazgeç</button>
          <button class="primary" disabled=${busy}>${busy ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</button>
        </div>
      </div>
    </form>
  </div>`;
}

// --- ABSENCE QUICK FORM ---
function AbsenceForm({ teachers, defaultDate, periodsPerDay = 8, allowRange = false, license, onLicenseChange, onGoLicense, onSaved, toast }) {
  const [teacherId, setTeacherId] = useState('');
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [rangeMode, setRangeMode] = useState(Boolean(allowRange));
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
  useEffect(() => {
    if (allowRange) setRangeMode(true);
  }, [allowRange]);

  const togglePeriod = p => setPeriods(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p].sort((a, b) => a - b));

  async function submit(e) {
    e.preventDefault();
    if (!teacherId) return toast('Öğretmen seçin.', 'bad');
    if (!allDay && !periods.length) return toast('En az bir ders saati seçin veya Tam Gün işaretleyin.', 'bad');
    if (rangeMode && endDate < startDate) return toast('Bitiş tarihi başlangıçtan önce olamaz.', 'bad');
    setBusy(true);
    try {
      const res = await api('/api/absences', {
        method: 'POST',
        body: {
          teacher_id: +teacherId,
          start_date: startDate,
          end_date: rangeMode ? endDate : startDate,
          periods: allDay ? null : periods,
          reason,
          planned: rangeMode || startDate > todayIso(),
          note,
          autoAssign,
        },
      });
      if (res?.license) onLicenseChange?.(res.license);
      setTeacherId('');
      setNote('');
      setAllDay(true);
      setPeriods([]);
      if (!allowRange) setRangeMode(false);
      toast(autoAssign ? 'İzin eklendi ve otomatik eşleştirildi.' : 'İzin kaydedildi.', 'ok');
      onSaved(res);
    } catch (err) {
      if (err?.data?.license) onLicenseChange?.(err.data.license);
      toast(err.message, 'bad');
      if (err.status === 402) onGoLicense?.();
    } finally {
      setBusy(false);
    }
  }

  const QUICK_REASONS = ['Görevli İzinli', 'Raporlu', 'Mazeret İzinli'];
  return html`<form class="stack" onSubmit=${submit}>
    <div class="fields">
      <label>Öğretmen
        <${TeacherPicker} teachers=${teachers} value=${teacherId} onChange=${setTeacherId} />
      </label>
      ${rangeMode && html`
        <label>Başlangıç<input type="date" required value=${startDate} onChange=${e => { setStartDate(e.target.value); if (endDate < e.target.value) setEndDate(e.target.value); }} /></label>
        <label>Bitiş<input type="date" required value=${endDate} onChange=${e => setEndDate(e.target.value)} /></label>
      `}
      <label>İzin Türü
        <div class="pill-bar" style="margin-top:4px;margin-bottom:5px">
          ${QUICK_REASONS.map(q => html`<button type="button" key=${q} class=${'pill' + (reason === q ? ' on' : '')} onClick=${() => setReason(q)}>${q}</button>`)}
        </div>
        <select value=${reason} onChange=${e => setReason(e.target.value)} aria-label="Diğer izin türleri">
          ${LEAVE_TYPES.map(lt => html`<option value=${lt}>${lt}</option>`)}
        </select>
      </label>
    </div>
    <div class="row between">
      <div class="row">
        <label class="chk"><input type="checkbox" checked=${allDay} onChange=${e => setAllDay(e.target.checked)} /> Tam Gün</label>
        ${!allowRange && html`<label class="chk"><input type="checkbox" checked=${rangeMode} onChange=${e => setRangeMode(e.target.checked)} /> Çok günlü (tarih aralığı)</label>`}
        ${!allDay && html`<div class="pill-bar">
          ${Array.from({ length: periodsPerDay }, (_, i) => i + 1).map(p => html`
            <button type="button" class=${'pill' + (periods.includes(p) ? ' on' : '')} onClick=${() => togglePeriod(p)}>${p}. Ders</button>
          `)}
        </div>`}
        <input style="width:auto;min-width:155px;max-width:220px" value=${note} onInput=${e => setNote(e.target.value)} placeholder="Not (opsiyonel)" aria-label="İsteğe bağlı not" />
      </div>
      <div class="row">
        <label class="chk"><input type="checkbox" checked=${autoAssign} onChange=${e => setAutoAssign(e.target.checked)} /> Otomatik eşleştir</label>
        <button class="accent big" disabled=${busy}>${busy ? 'Kaydediliyor...' : 'Gelmeyen Ekle'}</button>
      </div>
    </div>
  </form>`;
}

// --- DAILY VIEW (UNIFIED WORKSPACE) ---
function DailyView({ date, setDate, teachers, periodsPerDay = 8, license, onNeedSchoolData, onGoImport, onGoLicense, onLicenseChange, toast }) {
  const [dayData, setDayData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState('period');
  const [sortDir, setSortDir] = useState('asc');
  const [showAddAbs, setShowAddAbs] = useState(false);
  const [editingAbs, setEditingAbs] = useState(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [view, setView] = useState('list');
  const manualViewRef = useRef(false);

  useEffect(() => {
    if (!cardOpen) return;
    const onKey = e => { if (e.key === 'Escape') setCardOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cardOpen]);

  const pickView = next => {
    manualViewRef.current = true;
    setView(next);
  };

  const syncDay = d => {
    setDayData(d);
    if (d?.license) onLicenseChange?.(d.license);
  };

  const handleErr = err => {
    if (err?.data?.license) onLicenseChange?.(err.data.license);
    toast(err.message, 'bad');
    if (err.status === 402) onGoLicense?.();
  };

  async function load(d = date) {
    setLoading(true);
    try {
      const data = await api(`/api/day/${d}`);
      syncDay(data);
      if (!manualViewRef.current) {
        setView((!data.absences?.length && (data.dutyMatrix?.length || 0) > 0) ? 'matrix' : 'list');
      }
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    manualViewRef.current = false;
    load(date);
  }, [date]);

  async function runAuto() {
    if (dayData && !dayData.absences?.length) {
      setShowAddAbs(true);
      toast('Önce gelmeyen öğretmeni ekleyin — izin girişi açıldı.', 'warn');
      return;
    }
    try {
      const res = await api(`/api/day/${date}/auto-assign`, { method: 'POST', body: { includeDuties: true } });
      syncDay(res.day);
      if (view === 'calendar') pickView('list');
      const r = res.result;
      const trialMsg = res.day?.license?.status === 'trial' ? ` · Kalan deneme: ${res.day.license.trialLeft}/${res.day.license.trialLimit}` : '';
      toast(`${r.assignedLessons} ders, ${r.assignedDuties} nöbet eşleştirildi.${r.unassignedLessons ? ` (${r.unassignedLessons} ders boş kaldı)` : ''}${trialMsg}`, r.unassignedLessons ? 'warn' : 'ok');
    } catch (err) {
      handleErr(err);
    }
  }

  async function resetAuto() {
    try {
      const res = await api(`/api/day/${date}/assignments`, { method: 'DELETE' });
      syncDay(res.day);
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
      syncDay(res.day);
    } catch (err) {
      if (err.status === 409) {
        if (confirm(`${err.message}\n\nYine de bu öğretmeni atamak istiyor musunuz?`)) {
          try {
            const res = await api(`/api/day/${date}/assignment`, {
              method: 'PUT',
              body: { period: lesson.period, class_name: lesson.class_name, subject_code: lesson.subject_code, absent_teacher_id: lesson.absent_teacher_id, assigned_teacher_id: +val, force: true },
            });
            syncDay(res.day);
          } catch (e2) { handleErr(e2); }
        }
      } else {
        handleErr(err);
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
      syncDay(res.day);
    } catch (err) {
      handleErr(err);
    }
  }

  async function togglePaid(lesson) {
    const a = lesson.assignment;
    if (!a || !a.assigned_teacher_id || a.status === 'merged') return;
    try {
      const nextPaid = a.paid === 0 ? 1 : 0;
      const res = await api(`/api/day/${date}/assignment`, {
        method: 'PUT',
        body: {
          period: lesson.period,
          class_name: lesson.class_name,
          subject_code: lesson.subject_code,
          absent_teacher_id: lesson.absent_teacher_id,
          assigned_teacher_id: a.assigned_teacher_id,
          manual_override: !!a.manual_override,
          paid: nextPaid,
          force: true,
        },
      });
      syncDay(res.day);
      toast(nextPaid ? 'Ek ders (müfredat) olarak işaretlendi.' : 'Gözetim olarak işaretlendi.', 'ok');
    } catch (err) {
      handleErr(err);
    }
  }

  async function setDutySub(dn, val) {
    try {
      const res = await api(`/api/day/${date}/duty-sub`, {
        method: 'PUT',
        body: { location: dn.location, absent_teacher_id: dn.absent_teacher_id, substitute_teacher_id: val ? +val : null },
      });
      syncDay(res.day);
    } catch (err) {
      handleErr(err);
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
  const shareCardProps = dayData ? {
    dayData,
    watermarked: dayData.license?.watermarked,
    sortKey,
    sortDir,
    onSort: handleSort,
    onDownload: () => downloadOrShareCard(dayData, opts, 'download').catch(e => toast(e.message, 'bad')),
    onShare: () => downloadOrShareCard(dayData, opts, 'share').catch(e => toast(e.message, 'bad')),
    onCopyText: async () => {
      try { await navigator.clipboard.writeText(formatWhatsAppText(dayData, opts)); toast('WhatsApp metni kopyalandı.', 'ok'); }
      catch { toast('Kopyalanamadı.', 'bad'); }
    },
    onPrintSheet: () => printOfficialSheet(dayData),
    onPrintDuty: () => printDutyRoster(dayData),
    onPrintSlips: () => printTeacherSlips(dayData),
    onCopyPersonal: async txt => {
      try { await navigator.clipboard.writeText(txt); toast('Öğretmen mesajı kopyalandı.', 'ok'); }
      catch { toast('Kopyalanamadı.', 'bad'); }
    },
  } : null;

  if (!teachers.length) {
    return html`<div class="stack">
      <div class="hero">
        <div>
          <h2>DersNöbet'e hoş geldiniz</h2>
          <p>Okulunuzun PDF ders programını ve nöbet çizelgesini bir kez yükleyin; izinli öğretmenlerin derslerini ve nöbet yerlerini her sabah tek tıkla dağıtıp kart veya A4 olarak alın.</p>
        </div>
        <div class="row">
          <button class="big" style="background:#fff;color:#144533;border-color:#fff" onClick=${onGoImport}>${ic('upload', 18)} PDF Program Yükle</button>
          <button class="big" style="background:rgba(255,255,255,.14);color:#fff;border-color:rgba(255,255,255,.32)" onClick=${loadDemo}>${ic('sparkles', 18)} Aydın Lisesi Demosu</button>
        </div>
      </div>

      <div class="roadmap">
        <div class="step-card">
          <span class="step-circle">1</span>
          <div>
            <b>PDF Programları Yükleyin</b>
            <small>MEB / Bilsa Öğretmen, Sınıf ve Nöbet PDF'lerini sürükleyip bırakın. Belirsiz her hücreyi sistem işaretler.</small>
          </div>
        </div>
        <div class="step-card">
          <span class="step-circle">2</span>
          <div>
            <b>Gelmeyen Öğretmeni Ekleyin</b>
            <small>Sabah anlık izin veya ileri tarihli rapor/görevli izin girin; tam gün ya da belirli ders saatlerini seçin.</small>
          </div>
        </div>
        <div class="step-card">
          <span class="step-circle">3</span>
          <div>
            <b>Eşleştirin ve Çıktı Alın</b>
            <small>Tek tıkla nöbetçi öncelikli atama yapın; temiz kart, A4 imza föyü veya WhatsApp metnini hemen kullanın.</small>
          </div>
        </div>
      </div>

      <div class="notice warn small">Örnek Aydın Lisesi demosunu yüklemek deneme hakkınızı <b>harcamaz</b>; tüm ekranları ve filigranlı çıktıları güvenle deneyebilirsiniz.</div>
    </div>`;
  }

  return html`<div class="stack">
    <div class="ws-bar">
      <div class="date-nav">
        <button class="icon" onClick=${() => setDate(addDaysIso(date, -1))} title="Önceki gün" aria-label="Önceki gün">${ic('left', 16)}</button>
        <${CalendarPopover} value=${date} onChange=${setDate} />
        <button class="icon" onClick=${() => setDate(addDaysIso(date, 1))} title="Sonraki gün" aria-label="Sonraki gün">${ic('right', 16)}</button>
        ${date !== todayIso() && html`<button class="sm" onClick=${() => setDate(todayIso())}>Bugün</button>`}
        ${dayData?.programVersion && html`<span class="badge ok" title=${`Geçerlilik: ${dayData.programVersion.effective_from}`}>${dayData.programVersion.name}</span>`}
      </div>
      <div class="page-actions">
        <button type="button" class="btn-card" onClick=${() => setCardOpen(true)}>${ic('share', 15)} Kart${dayData?.activeAssignments?.length > 0 ? html` <span class="badge ok">${dayData.activeAssignments.length}</span>` : ''}</button>
        <button class="accent" onClick=${() => setShowAddAbs(v => !v)}>${ic(showAddAbs ? 'x' : 'plus', 16)} ${showAddAbs ? 'Kapat' : 'Gelmeyen Ekle'}</button>
        <button class="primary" onClick=${runAuto} disabled=${dayData?.weekend}>${ic('sparkles', 16)} Otomatik Eşleştir</button>
        ${dayData?.activeAssignments?.length > 0 && html`<button class="icon ghost" onClick=${resetAuto} title="Kilitli olmayan atamaları sıfırla" aria-label="Atamaları sıfırla">${ic('refresh', 16)}</button>`}
      </div>
    </div>

    ${dayData?.weekend && html`<div class="notice warn">Seçilen tarih hafta sonu (${DAY_NAMES[dayData.day]}). Hafta sonu için normal ders/nöbet programı bulunmuyor.</div>`}

    ${showAddAbs && html`<div class="card tight stack">
      <h3 style="margin:0">İzin Girişi (${formatDateTr(date).short})</h3>
      <${AbsenceForm}
        teachers=${teachers}
        defaultDate=${date}
        periodsPerDay=${dayData?.org?.settings?.periodsPerDay || periodsPerDay}
        license=${dayData?.license || license}
        onLicenseChange=${onLicenseChange}
        onGoLicense=${onGoLicense}
        onSaved=${() => { setShowAddAbs(false); manualViewRef.current = true; setView('list'); load(date); }}
        toast=${toast}
      />
    </div>`}

    ${dayData && html`
      <div class="ws-subbar">
        <div class="seg-tabs cols-3" role="tablist" aria-label="Günlük görünüm">
          <button type="button" class=${view === 'list' ? 'on' : ''} onClick=${() => pickView('list')}>
            ${ic('clock', 15)} Görevlendirme${dayData.stats.unassignedCount > 0 ? html` <span class="badge bad">${dayData.stats.unassignedCount}</span>` : ''}
          </button>
          <button type="button" class=${view === 'matrix' ? 'on' : ''} onClick=${() => pickView('matrix')}>
            ${ic('users', 15)} Nöbetçiler
          </button>
          <button type="button" class=${view === 'calendar' ? 'on' : ''} onClick=${() => pickView('calendar')}>
            ${ic('calendar', 15)} Takvim
          </button>
        </div>
        <div class="ws-status">
          ${dayData.absences.length > 0 ? html`
            <span><b>${dayData.stats.absentCount}</b> gelmeyen</span>
            <span>·</span>
            <span><b>${dayData.stats.assignedCount + dayData.stats.mergedCount}/${dayData.stats.totalNeeds}</b> ders</span>
            ${dayData.stats.unassignedCount > 0 && html`<span class="badge bad">${dayData.stats.unassignedCount} açıkta</span>`}
            ${dayData.stats.dutyNeedCount > 0 && html`<span>· <b>${dayData.stats.dutyCoveredCount}/${dayData.stats.dutyNeedCount}</b> yedek nöbet</span>`}
          ` : html`<span>İzinli yok</span>`}
        </div>
      </div>

      ${view === 'calendar' ? html`<${AbsencesPanel}
        teachers=${teachers}
        periodsPerDay=${dayData?.org?.settings?.periodsPerDay || periodsPerDay}
        license=${dayData?.license || license}
        onLicenseChange=${onLicenseChange}
        onGoLicense=${onGoLicense}
        onOpenDate=${d => { setDate(d); manualViewRef.current = false; setView('list'); }}
        toast=${toast}
      />` : view === 'matrix' ? html`<div class="stack">
        ${!dayData.absences.length && html`<div class="empty-invite">
          <span>Bugün için gelmeyen öğretmen yok. İzinli varsa hemen ekleyip tek tıkla dağıtabilirsiniz.</span>
          <button type="button" class="sm accent" onClick=${() => setShowAddAbs(true)}>${ic('plus', 14)} Ekle</button>
        </div>`}
        <${DutyMatrixPanel} dayData=${dayData} onMoveAssignment=${setAssignment} toast=${toast} />
      </div>` : html`
        <div class="split">
          <div class="stack">
            ${dayData.absences.length > 0 ? html`<div class="card tight">
                <div class="row between" style="margin-bottom:8px">
                  <h3 style="margin:0">Gelmeyen Öğretmenler (${dayData.absences.length})</h3>
                  <button class="sm" onClick=${() => setShowAddAbs(true)}>${ic('plus', 14)} Ekle</button>
                </div>
                <div class="row">
                  ${dayData.absences.map(a => html`<span class="chip" key=${a.id}>
                    <b>${a.teacher_name}</b>
                    <span class="mute">${a.reason}${a.periods ? ` (${formatPeriodsRange(a.periods)})` : ''}</span>
                    ${a.start_date !== a.end_date && html`<span class="badge warn">Planlı</span>`}
                    <button title="İzni düzenle" onClick=${() => setEditingAbs(a)}>${ic('edit', 13)}</button>
                    <button title="İzni sil" onClick=${() => deleteAbsence(a.id)}>${ic('x', 13)}</button>
                  </span>`)}
                </div>
              </div>` : html`<div class="empty-invite">
                <span>Bugün için gelmeyen öğretmen yok.</span>
                <div class="row" style="gap:6px">
                  <button type="button" class="sm" onClick=${() => pickView('matrix')}>Nöbetçi Tablosu</button>
                  <button type="button" class="sm accent" onClick=${() => setShowAddAbs(true)}>${ic('plus', 14)} Gelmeyen Ekle</button>
                </div>
              </div>`}

              <div class="card tight">
                <div class="row between" style="margin-bottom:10px">
                  <h3 style="margin:0">Boş Ders Görevlendirme</h3>
                  ${loading && html`<span class="small mute">Yükleniyor...</span>`}
                </div>
                ${dayData.lockedConflicts?.length > 0 && html`<div class="notice bad" style="margin-bottom:10px">
                  <b>Kilitli atama çakışmaları tespit edildi:</b>
                  <ul style="margin:4px 0 0;padding-left:18px">${dayData.lockedConflicts.map(c => html`<li>${c}</li>`)}</ul>
                </div>`}
                ${dayData.lessons.length ? html`
                  <div class="table-wrap desk-only">
                    <table>
                      <thead><tr>
                        <th>Ders</th>
                        <th>Sınıf</th>
                        <th>Ders & Gelmeyen</th>
                        <th>Görevlendirilen Öğretmen</th>
                        <th style="width:54px">Kilit</th>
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
                            <td style="white-space:nowrap"><b>${l.period}. Ders</b></td>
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
                              ${a?.assigned_teacher_id && a?.status !== 'merged' && html` <button type="button" class=${'badge-btn ' + (a.paid === 0 ? 'mute' : 'ok')} style="margin-top:4px" title="MEB ek ders (müfredat işleme) / gözetim ayrımı" onClick=${() => togglePaid(l)}>${a.paid === 0 ? 'Gözetim' : 'Ek Ders'}</button>`}
                              ${a?.status === 'merged' && html`<span class="badge" style="margin-top:4px">Birleştirildi</span>`}
                            </td>
                            <td>
                              <button type="button" class=${'icon sm ' + (a?.manual_override ? 'dark' : '')} disabled=${!a?.assigned_teacher_id} title=${a?.manual_override ? 'Kilitli (tıkla aç)' : 'Kilitle'} onClick=${() => toggleLock(l)}>
                                ${ic(a?.manual_override ? 'lock' : 'unlock', 15)}
                              </button>
                            </td>
                          </tr>`;
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div class="mob-only">
                    ${dayData.lessons.map(l => {
                      const a = l.assignment;
                      const curVal = a?.status === 'merged' ? '__merged__' : (a?.assigned_teacher_id ? String(a.assigned_teacher_id) : '');
                      const isUn = !l.coveredByCoTeacher && !curVal;
                      const dutyCands = l.candidates.filter(c => c.tier === 'nobetci');
                      const freeCands = l.candidates.filter(c => c.tier === 'okulda_bos');
                      const offCands = l.candidates.filter(c => c.tier === 'bos_gun');
                      return html`<div key=${l.key} class=${'lesson-card' + (isUn ? ' unassigned' : (a?.status === 'merged' ? ' merged' : ''))}>
                        <div class="row between">
                          <div class="row" style="gap:6px">
                            <span class="badge ok">${l.period}. Ders</span>
                            <b style="font-size:1rem">${l.class_name}</b>
                          </div>
                          <button type="button" class=${'icon sm ' + (a?.manual_override ? 'dark' : '')} disabled=${!a?.assigned_teacher_id} title=${a?.manual_override ? 'Kilitli' : 'Kilitle'} onClick=${() => toggleLock(l)}>
                            ${ic(a?.manual_override ? 'lock' : 'unlock', 16)}
                          </button>
                        </div>
                        <div class="small"><b>${l.subject_code}</b> · ${l.absent_teacher_name} <span class="mute">(${l.reason})</span></div>
                        ${l.coveredByCoTeacher && html`<span class="badge ok" style="align-self:flex-start">Diğer öğretmen derste</span>`}
                        <select value=${curVal} onChange=${e => setAssignment(l, e.target.value)}>
                          <option value="">— Öğretmen Seç —</option>
                          <option value="__merged__">⇄ Sınıf Birleştirildi</option>
                          ${dutyCands.length > 0 && html`<optgroup label="★ Nöbetçiler (Öncelikli)">
                            ${dutyCands.map(c => html`<option value=${c.teacher_id}>★ ${c.name} [${c.dutyLoc} · ay:${c.monthCount}]</option>`)}
                          </optgroup>`}
                          ${freeCands.length > 0 && html`<optgroup label="Okulda Boş">
                            ${freeCands.map(c => html`<option value=${c.teacher_id}>${c.name} [ay:${c.monthCount}]</option>`)}
                          </optgroup>`}
                          ${offCands.length > 0 && html`<optgroup label="Boş Günü Olanlar">
                            ${offCands.map(c => html`<option value=${c.teacher_id}>${c.name}</option>`)}
                          </optgroup>`}
                        </select>
                        <div class="row" style="gap:6px">
                          ${a?.assigned_role === 'nobetci' && html`<span class="badge ok">Nöbetçi</span>`}
                          ${a?.assigned_role === 'bos_saat' && html`<span class="badge warn">Boş saat</span>`}
                          ${a?.assigned_teacher_id && a?.status !== 'merged' && html`<button type="button" class=${'badge-btn ' + (a.paid === 0 ? 'mute' : 'ok')} onClick=${() => togglePaid(l)}>${a.paid === 0 ? 'Gözetim' : 'Ek Ders'}</button>`}
                          ${a?.status === 'merged' && html`<span class="badge">Birleştirildi</span>`}
                        </div>
                      </div>`;
                    })}
                  </div>
                ` : html`<div class="small mute" style="padding:10px 0">Bu gün boş kalan ders bulunmuyor.</div>`}
              </div>

              ${dayData.duties.length > 0 && html`<div class="card tight">
                <h3 style="margin-bottom:8px">Gelmeyen Nöbetçiler & Yedek Nöbetçi Atama</h3>
                <div class="table-wrap desk-only">
                  <table>
                    <thead><tr><th>Nöbet Yeri</th><th>Gelmeyen Nöbetçi</th><th>Süre</th><th>Yedek Nöbetçi</th></tr></thead>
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
                <div class="mob-only">
                  ${dayData.duties.map(dn => {
                    const cur = dn.substitution?.substitute_teacher_id ? String(dn.substitution.substitute_teacher_id) : '';
                    const okulda = dn.candidates.filter(c => c.tier === 'okulda');
                    const bos = dn.candidates.filter(c => c.tier === 'bos_gun');
                    return html`<div key=${dn.key} class=${'lesson-card' + (!cur ? ' unassigned' : '')}>
                      <div class="row between"><b>${dn.location}</b><span class="badge">${dn.partialLabel}</span></div>
                      <div class="small mute">${dn.absent_teacher_name} (${dn.reason})</div>
                      <select value=${cur} onChange=${e => setDutySub(dn, e.target.value)}>
                        <option value="">— Yedek Nöbetçi Seç —</option>
                        ${okulda.length > 0 && html`<optgroup label="Okulda Bulunanlar">
                          ${okulda.map(c => html`<option value=${c.teacher_id}>${c.name} [${c.lessonCountToday} ders]</option>`)}
                        </optgroup>`}
                        ${bos.length > 0 && html`<optgroup label="Boş Günü Olanlar">
                          ${bos.map(c => html`<option value=${c.teacher_id}>${c.name}</option>`)}
                        </optgroup>`}
                      </select>
                    </div>`;
                  })}
                </div>
              </div>`}
          </div>

          <div class="split-sticky">
            <${ShareCardPreview} ...${shareCardProps} />
          </div>
        </div>
      `}
    `}
    ${cardOpen && dayData && html`<div class="drawer-backdrop" onClick=${e => { if (e.target === e.currentTarget) setCardOpen(false); }}>
      <div class="drawer-panel" role="dialog" aria-label="Kart ve Çıktılar">
        <div class="drawer-head">
          <h3 style="margin:0">Kart & Çıktılar</h3>
          <button type="button" class="sm" onClick=${() => setCardOpen(false)}>${ic('x', 14)} Kapat</button>
        </div>
        <div class="drawer-body">
          <${ShareCardPreview} ...${shareCardProps} />
        </div>
      </div>
    </div>`}
    ${editingAbs && html`<${AbsenceEditModal}
      absence=${editingAbs}
      periodsPerDay=${dayData?.org?.settings?.periodsPerDay || periodsPerDay}
      license=${dayData?.license || license}
      onLicenseChange=${onLicenseChange}
      onGoLicense=${onGoLicense}
      onClose=${() => setEditingAbs(null)}
      onSaved=${() => { setEditingAbs(null); load(date); }}
      toast=${toast}
    />`}
  </div>`;
}

// --- EMBEDDED CALENDAR & PLANNED ABSENCES PANEL ---
function AbsencesPanel({ teachers, periodsPerDay = 8, license, onLicenseChange, onGoLicense, onOpenDate, toast }) {
  const [list, setList] = useState([]);
  const [qStr, setQStr] = useState('');
  const [focusDate, setFocusDate] = useState(todayIso());
  const [calYm, setCalYm] = useState(todayIso().slice(0, 7));
  const [calDays, setCalDays] = useState([]);
  const [prepBusy, setPrepBusy] = useState(false);
  const [editingAbs, setEditingAbs] = useState(null);

  async function loadCal(targetYm = calYm) {
    try {
      const r = await api(`/api/calendar?month=${targetYm}`);
      setCalDays(r.days || []);
    } catch {}
  }

  async function load() {
    try {
      const data = await api('/api/absences');
      setList(data.absences || []);
      await loadCal(calYm);
    } catch (err) { toast(err.message, 'bad'); }
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { loadCal(calYm); }, [calYm]);

  async function prepareMonth() {
    const { from, to } = monthBounds(calYm);
    setPrepBusy(true);
    try {
      const r = await api('/api/calendar/prepare-range', { method: 'POST', body: { from, to } });
      if (r.license) onLicenseChange?.(r.license);
      if (!r.preparedDays) toast(`${monthLabelTr(calYm)} için izinli gün bulunmuyor.`, 'warn');
      else toast(`${monthLabelTr(calYm)}: ${r.preparedDays} gün hazırlandı (${r.assignedLessons} ders, ${r.assignedDuties} nöbet).`, r.unassignedLessons ? 'warn' : 'ok');
      await loadCal(calYm);
    } catch (err) {
      if (err?.data?.license) onLicenseChange?.(err.data.license);
      toast(err.message, 'bad');
      if (err.status === 402) onGoLicense?.();
    } finally {
      setPrepBusy(false);
    }
  }

  const calByDate = useMemo(() => new Map(calDays.map(d => [d.date, d])), [calDays]);
  const calCells = useMemo(() => {
    const [y, m] = calYm.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstDow = dayOfDate(`${calYm}-01`) || 1;
    const out = [];
    for (let i = 1; i < firstDow; i++) out.push(null);
    for (let d = 1; d <= lastDay; d++) out.push(`${calYm}-${String(d).padStart(2, '0')}`);
    return out;
  }, [calYm]);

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
    <div class="card tight">
      <h3 style="margin-bottom:10px">Yeni Planlı İzin Ekle</h3>
      <${AbsenceForm} teachers=${teachers} defaultDate=${focusDate} periodsPerDay=${periodsPerDay} allowRange=${true} license=${license} onLicenseChange=${onLicenseChange} onGoLicense=${onGoLicense} onSaved=${load} toast=${toast} />
    </div>

    <div class="card tight stack">
      <div class="row between">
        <h3 style="margin:0">Haftalık Özet</h3>
        <div class="row" style="gap:6px">
          <button class="sm" onClick=${() => setFocusDate(addDaysIso(focusDate, -7))}>${ic('left', 14)} Önceki</button>
          <button class="sm" onClick=${() => setFocusDate(todayIso())}>Bu Hafta</button>
          <button class="sm" onClick=${() => setFocusDate(addDaysIso(focusDate, 7))}>Sonraki ${ic('right', 14)}</button>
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

    <div class="card tight stack month-cal">
      <div class="row between">
        <h3 style="margin:0">Aylık Takvim & Gelecek Ay Hazırlığı — ${monthLabelTr(calYm)}</h3>
        <div class="row" style="gap:6px">
          <button class="sm" onClick=${() => setCalYm(shiftMonth(calYm, -1))}>${ic('left', 14)} Önceki Ay</button>
          <button class="sm" onClick=${() => setCalYm(todayIso().slice(0, 7))}>Bu Ay</button>
          <button class="sm" onClick=${() => setCalYm(shiftMonth(calYm, 1))}>Gelecek Ay ${ic('right', 14)}</button>
          <button class="sm primary" disabled=${prepBusy} onClick=${prepareMonth}>${ic('sparkles', 14)} ${prepBusy ? 'Hazırlanıyor...' : 'Bu Ayı Toplu Eşleştir'}</button>
        </div>
      </div>
      <div class="cal-grid">
        ${[1, 2, 3, 4, 5, 6, 7].map(d => html`<div class="cal-dow" key=${d}>${DAY_SHORT[d]}</div>`)}
        ${calCells.map((iso, i) => {
          if (!iso) return html`<div key=${'me' + i}></div>`;
          const info = calByDate.get(iso);
          const dow = dayOfDate(iso);
          const cls = 'cal-day'
            + (dow > 5 ? ' wknd' : '')
            + (iso === todayIso() ? ' today' : '')
            + (info?.absenceCount > 0 ? (info.unassignedCount > 0 ? ' has-bad' : ' has-ok') : '');
          return html`<button type="button" key=${iso} class=${cls} title=${info?.versionName ? `Sürüm: ${info.versionName}` : ''} onClick=${() => onOpenDate(iso)}>
            <span>${+iso.slice(8)}</span>
            ${info?.absenceCount > 0 && html`<small>${info.absenceCount} iz.${info.assignedCount ? ' ✓' : ''}</small>`}
          </button>`;
        })}
      </div>
    </div>

    <div class="card tight stack">
      <div class="row between">
        <h3 style="margin:0">Tüm İzin Kayıtları (${filtered.length})</h3>
        <input class="grow" style="max-width:260px" placeholder="Öğretmen veya tür ara..." value=${qStr} onInput=${e => setQStr(e.target.value)} />
      </div>
      <div class="table-wrap desk-only">
        <table>
          <thead><tr><th>Öğretmen</th><th>Tarih Aralığı</th><th>Saatler</th><th>Tür</th><th>Not</th><th></th></tr></thead>
          <tbody>
            ${filtered.length ? filtered.map(a => html`<tr key=${a.id}>
              <td><b>${a.teacher_name}</b></td>
              <td class="mono">${a.start_date === a.end_date ? a.start_date : `${a.start_date} → ${a.end_date}`}</td>
              <td>${a.periods ? formatPeriodsRange(a.periods) : 'Tam Gün'}</td>
              <td><span class="badge">${a.reason}</span> ${a.planned ? html`<span class="badge warn">Planlı</span>` : ''}</td>
              <td class="small mute">${a.note || ''}</td>
              <td class="row end" style="gap:5px">
                <button class="sm" onClick=${() => setEditingAbs(a)}>Düzenle</button>
                <button class="sm" onClick=${() => onOpenDate(a.start_date)}>O Güne Git</button>
                <button class="sm danger" onClick=${() => del(a.id)}>Sil</button>
              </td>
            </tr>`) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:16px">Kayıtlı izin bulunmuyor.</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="mob-only">
        ${filtered.length ? filtered.map(a => html`<div key=${a.id} class="lesson-card">
          <div class="row between"><b>${a.teacher_name}</b><span class="badge">${a.reason}</span></div>
          <div class="small mono mute">${a.start_date === a.end_date ? a.start_date : `${a.start_date} → ${a.end_date}`} · ${a.periods ? formatPeriodsRange(a.periods) : 'Tam Gün'}</div>
          ${a.note && html`<div class="small mute">${a.note}</div>`}
          <div class="row" style="gap:6px">
            <button class="sm grow" style="justify-content:center" onClick=${() => onOpenDate(a.start_date)}>O Güne Git</button>
            <button class="sm" onClick=${() => setEditingAbs(a)}>Düzenle</button>
            <button class="sm danger" onClick=${() => del(a.id)}>Sil</button>
          </div>
        </div>`) : html`<div class="small mute" style="text-align:center;padding:12px">Kayıtlı izin bulunmuyor.</div>`}
      </div>
    </div>
    ${editingAbs && html`<${AbsenceEditModal}
      absence=${editingAbs}
      periodsPerDay=${periodsPerDay}
      license=${license}
      onLicenseChange=${onLicenseChange}
      onGoLicense=${onGoLicense}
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
  const [tSearch, setTSearch] = useState('');
  const [selTeacherId, setSelTeacherId] = useState('');
  const [selClass, setSelClass] = useState('');
  const [viewMode, setViewMode] = useState('teacher');
  const [slotModal, setSlotModal] = useState(null);
  const [dutyModal, setDutyModal] = useState(null);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [versions, setVersions] = useState([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [sugMin, setSugMin] = useState(1);
  const [sugMax, setSugMax] = useState(5);
  const [sugRes, setSugRes] = useState(null);
  const fileRef = useRef(null);

  async function rotateDuties(direction = 1) {
    if (!confirm('Tüm nöbetçi öğretmenlerin nöbet yerleri bir sonraki konuma kaydırılacak (4 haftalık rotasyon). Devam edilsin mi?')) return;
    try {
      const r = await api('/api/duties/rotate', { method: 'POST', body: { direction } });
      await reloadSchoolData();
      await loadVersions();
      toast(`${r.rotatedCount} nöbet kaydı 1 konum kaydırıldı.`, 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function runSuggest(apply = false) {
    try {
      const r = await api('/api/duties/suggest', { method: 'POST', body: { minFree: +sugMin, maxFree: +sugMax, apply } });
      setSugRes(r);
      if (apply) {
        await reloadSchoolData();
        await loadVersions();
        setSuggestOpen(false);
        toast(`Önerilen ${r.duties.length} nöbet çizelgeye uygulandı.`, 'ok');
      }
    } catch (err) { toast(err.message, 'bad'); }
  }

  const loadVersions = () => api('/api/program-versions').then(r => setVersions(r.versions || [])).catch(() => {});
  useEffect(() => { loadVersions(); }, []);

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

  async function handleFiles(files, forceType = null) {
    setBusy(true);
    try {
      const additions = [];
      for (const file of files) {
        const buf = await file.arrayBuffer();
        const pages = await extractPdfPages(buf);
        additions.push({ fileName: file.name, pageCount: pages.length, type: forceType || 'unknown', ...(forceType ? { forceType } : {}), pages });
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
      await loadVersions();
      setParsedDocs([]);
      setDraft(null);
      setDraftIssues([]);
      if (res.summary.future) {
        toast(`İleri tarihli sürüm kaydedildi: "${res.summary.versionName}" (${res.summary.effectiveFrom}). Bugünkü program değişmedi.`, 'ok');
      } else {
        toast(`Program kaydedildi (${res.summary.teacherCount} öğretmen, ${res.summary.slotCount} ders, ${res.summary.dutyCount} nöbet). Şimdi '+ İzin Ekle' ile gelmeyen öğretmenleri seçin.`, 'ok');
        onGoDaily(todayIso());
      }
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  async function activateVersion(v) {
    if (!confirm(`"${v.name}" sürümü hemen aktif edilsin mi?`)) return;
    try {
      await api(`/api/program-versions/${v.id}/activate`, { method: 'POST' });
      await reloadSchoolData();
      await loadVersions();
      toast(`"${v.name}" aktif edildi.`, 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function deleteVersion(v) {
    if (!confirm(`"${v.name}" sürümü silinsin mi?`)) return;
    try {
      await api(`/api/program-versions/${v.id}`, { method: 'DELETE' });
      await loadVersions();
      toast('Program sürümü silindi.');
    } catch (err) { toast(err.message, 'bad'); }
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
  const filteredTeachers = useMemo(() => {
    const q = normTr(tSearch);
    if (!q) return schoolData.teachers;
    return schoolData.teachers.filter(t => normTr(`${t.name} ${t.branch || ''} ${t.homeroom || ''}`).includes(q));
  }, [schoolData.teachers, tSearch]);

  return html`<div class="stack">
    <div class="page-head">
      <div>
        <h1>Program & Nöbet</h1>
        <div class="sub">PDF ders programı ve nöbet çizelgelerinizi yükleyin, öğretmenleri veya hücreleri tek tıkla düzenleyin.</div>
      </div>
    </div>
    <div class="seg-tabs">
      <button type="button" class=${sub === 'pdf' ? 'on' : ''} onClick=${() => setSub('pdf')}>PDF Yükle & İncele</button>
      <button type="button" class=${sub === 'teachers' ? 'on' : ''} onClick=${() => setSub('teachers')}>Öğretmenler (${schoolData.teachers.length})</button>
      <button type="button" class=${sub === 'schedule' ? 'on' : ''} onClick=${() => setSub('schedule')}>Ders Programı</button>
      <button type="button" class=${sub === 'duties' ? 'on' : ''} onClick=${() => setSub('duties')}>Nöbet Çizelgesi</button>
    </div>

    ${sub === 'pdf' && html`<div class="card stack">
      <div class="row between">
        <div>
          <h2 style="margin:0">Okul Belgelerini Yükle (PDF)</h2>
          <div class="small mute">Öğretmen El Programı, Haftalık Nöbet Çizelgesi ve Sınıf Ders Programı PDF'lerini tek tek veya birlikte bırakın. Emin olunmayan her kayıt işaretlenir ve elle düzeltilebilir.</div>
        </div>
        <button class="dark" disabled=${busy} onClick=${loadDemo}>Örnek Veri Yükle (Demo)</button>
      </div>

      <div class="pdf-slots">
        ${[
          ['teacher_schedule', '1. Öğretmen Programı PDF', 'Zorunlu · Öğretmen el programı'],
          ['duty_schedule', '2. Haftalık Nöbet PDF', 'Zorunlu · Nöbet çizelgesi'],
          ['class_schedule', '3. Sınıf Programı PDF', 'Opsiyonel · Çapraz kontrol'],
        ].map(([typeKey, title, subTxt]) => {
          const hit = parsedDocs.find(d => d.type === typeKey);
          return html`<label key=${typeKey} class=${'pdf-slot' + (hit ? ' done' : '')}
            onDragOver=${e => e.preventDefault()}
            onDrop=${e => { e.preventDefault(); if (e.dataTransfer.files?.length) handleFiles([...e.dataTransfer.files], typeKey); }}>
            <input type="file" accept=".pdf,application/pdf" style="display:none"
              onChange=${e => { if (e.target.files?.length) handleFiles([...e.target.files], typeKey); e.target.value = ''; }} />
            <div class="row between" style="width:100%">
              <b>${title}</b>
              ${hit ? html`<span class="badge ok">✓ Yüklendi</span>` : html`<span class="badge">Seç</span>`}
            </div>
            <small>${hit ? `${hit.fileName} (${hit.pageCount} s.)` : subTxt}</small>
          </label>`;
        })}
      </div>

      <div class="dropzone" onClick=${() => fileRef.current?.click()}
        onDragOver=${e => e.preventDefault()}
        onDrop=${e => { e.preventDefault(); if (e.dataTransfer.files?.length) handleFiles([...e.dataTransfer.files]); }}>
        <input ref=${fileRef} type="file" accept=".pdf,application/pdf" multiple style="display:none"
          onChange=${e => { if (e.target.files?.length) handleFiles([...e.target.files]); e.target.value = ''; }} />
        <strong>${busy ? 'PDF işleniyor...' : 'Veya tüm PDF\'leri buraya toplu bırakın'}</strong>
        <div class="small mute" style="margin-top:4px">Türleri otomatik tanınır; kaydetmeden önce her alanı düzenleyebilirsiniz.</div>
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
      ${versions.length > 0 && html`<div class="card tight stack" style="background:var(--card2)">
        <div>
          <h3 style="margin:0">Dönem & Aylık Program Sürümleri</h3>
          <div class="small mute">2. dönem veya gelecek ay PDF'lerini ileri tarih vererek kaydedebilirsiniz; günü gelince sistem otomatik o sürümü kullanır.</div>
        </div>
        <div class="pay-box">
          ${versions.map(v => html`<div class="pay-line" key=${v.id}>
            <span class="mono small">${v.effective_from}</span>
            <b>${v.name} <span class="small mute" style="font-weight:400">· ${v.slotCount} ders · ${v.dutyCount} nöbet</span></b>
            <div class="row" style="gap:5px">
              ${v.isCurrent && html`<span class="badge ok">Aktif</span>`}
              ${v.isFuture && html`<span class="badge warn">İleri Tarihli</span>`}
              ${!v.isCurrent && html`<button type="button" class="sm primary" onClick=${() => activateVersion(v)}>Hemen Aktif Yap</button>`}
              <button type="button" class="sm danger" onClick=${() => deleteVersion(v)}>Sil</button>
            </div>
          </div>`)}
        </div>
      </div>`}
    </div>`}

    ${sub === 'teachers' && html`<div class="card stack">
      <form class="stack" onSubmit=${addTeacher}>
        <div class="fields">
          <label>Ad Soyad<input required placeholder="Örn: Ayşe Yılmaz" value=${newTeacher.name} onInput=${e => setNewTeacher(x => ({ ...x, name: e.target.value }))} /></label>
          <label>Branş<input placeholder="Örn: Matematik" value=${newTeacher.branch} onInput=${e => setNewTeacher(x => ({ ...x, branch: e.target.value }))} /></label>
          <label>Sınıf Ögr.<input placeholder="Örn: 9/A" value=${newTeacher.homeroom} onInput=${e => setNewTeacher(x => ({ ...x, homeroom: e.target.value }))} /></label>
        </div>
        <div class="row between">
          <input class="grow" style="max-width:280px" placeholder="Öğretmen, branş veya sınıf ara..." value=${tSearch} onInput=${e => setTSearch(e.target.value)} />
          <button class="primary">${ic('plus', 15)} Öğretmen Ekle</button>
        </div>
      </form>
      <div class="table-wrap desk-only">
        <table>
          <thead><tr><th>Ad Soyad</th><th>Branş</th><th>Sınıf</th><th>Nöbet</th><th>Haftalık Ders</th><th>Otomatik Hariç</th><th></th></tr></thead>
          <tbody>
            ${filteredTeachers.length ? filteredTeachers.map(t => {
              const hs = schoolData.slots.filter(s => s.teacher_id === t.id).length;
              const td = schoolData.duties.filter(d => d.teacher_id === t.id).map(d => `${DAY_NAMES[d.day].slice(0, 3)} ${d.location}`).join(', ');
              return html`<tr key=${t.id}>
                <td><b>${t.name}</b></td>
                <td>${t.branch || '—'}</td>
                <td>${t.homeroom || '—'}</td>
                <td class="small">${td || '—'}</td>
                <td class="mono">${hs}</td>
                <td><label class="chk"><input type="checkbox" checked=${!!t.exclude_auto} onChange=${() => toggleExclude(t)} /> Hariç</label></td>
                <td class="row end" style="gap:4px">
                  <button class="sm" onClick=${() => setEditingTeacher({ ...t })}>Düzenle</button>
                  <button class="sm danger" onClick=${() => deleteTeacher(t)}>Sil</button>
                </td>
              </tr>`;
            }) : html`<tr><td colspan="7" class="mute" style="text-align:center;padding:14px">Eşleşen öğretmen yok.</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="mob-only">
        ${filteredTeachers.length ? filteredTeachers.map(t => {
          const hs = schoolData.slots.filter(s => s.teacher_id === t.id).length;
          const td = schoolData.duties.filter(d => d.teacher_id === t.id).map(d => `${DAY_NAMES[d.day].slice(0, 3)} ${d.location}`).join(', ');
          return html`<div key=${t.id} class="lesson-card">
            <div class="row between">
              <b>${t.name}</b>
              <span class="badge ok">${hs} ders</span>
            </div>
            <div class="small mute">${[t.branch || 'Branş yok', t.homeroom ? `Sınıf: ${t.homeroom}` : ''].filter(Boolean).join(' · ')}</div>
            ${td && html`<div class="small"><b>Nöbet:</b> ${td}</div>`}
            <div class="row between">
              <label class="chk"><input type="checkbox" checked=${!!t.exclude_auto} onChange=${() => toggleExclude(t)} /> Otomatik hariç</label>
              <div class="row" style="gap:6px">
                <button class="sm" onClick=${() => setEditingTeacher({ ...t })}>Düzenle</button>
                <button class="sm danger" onClick=${() => deleteTeacher(t)}>Sil</button>
              </div>
            </div>
          </div>`;
        }) : html`<div class="small mute" style="text-align:center;padding:12px">Eşleşen öğretmen yok.</div>`}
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
      <div class="mob-scroll-hint">← Tabloyu yana kaydırabilirsiniz →</div>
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
      <div class="row between">
        <div class="small mute">Bir hücreye tıklayarak o gün/yerdeki nöbetçi öğretmenleri güncelleyebilirsiniz.</div>
        <div class="row" style="gap:6px">
          <button type="button" class="sm" onClick=${() => rotateDuties(1)}>${ic('refresh', 14)} Konumları 1 Kaydır</button>
          <button type="button" class="sm primary" onClick=${() => { setSuggestOpen(true); setSugRes(null); }}>${ic('sparkles', 14)} Nöbet Günü Öner</button>
        </div>
      </div>
      <div class="mob-scroll-hint">← Tabloyu yana kaydırabilirsiniz →</div>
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
          phone: editingTeacher.phone || '',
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
          <label>Telefon (WhatsApp)<input type="tel" placeholder="05xx xxx xx xx" value=${editingTeacher.phone || ''} onInput=${e => setEditingTeacher(x => ({ ...x, phone: e.target.value }))} /></label>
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
    ${suggestOpen && html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) setSuggestOpen(false); }}>
      <div class="card modal stack">
        <div class="row between">
          <h3 style="margin:0">Nöbet Günü Öneri Sistemi</h3>
          <button type="button" class="sm" onClick=${() => setSuggestOpen(false)}>Kapat</button>
        </div>
        <div class="small mute">Öğretmenlerin boş günlerine nöbet düşürmeden, belirtilen boş ders aralığına uyan günlerde dengeli nöbet önerir.</div>
        <div class="fields">
          <label>En Az Boş Ders<input type="number" min="0" max="8" value=${sugMin} onInput=${e => setSugMin(e.target.value)} /></label>
          <label>En Fazla Boş Ders<input type="number" min="1" max="10" value=${sugMax} onInput=${e => setSugMax(e.target.value)} /></label>
        </div>
        <div class="row end">
          <button type="button" onClick=${() => runSuggest(false)}>${ic('sparkles', 14)} Önizle</button>
          ${sugRes && html`<button type="button" class="primary" onClick=${() => confirm('Mevcut nöbet çizelgesi önerilen çizelgeyle değiştirilsin mi?') && runSuggest(true)}>Çizelgeye Uygula (${sugRes.duties.length})</button>`}
        </div>
        ${sugRes?.warnings?.length > 0 && html`<div class="notice warn small">${sugRes.warnings.slice(0, 6).map((w, i) => html`<div key=${i}>• ${w}</div>`)}</div>`}
        ${sugRes?.duties?.length > 0 && html`<div class="table-wrap" style="max-height:280px">
          <table>
            <thead><tr><th>Gün</th><th>Konum</th><th>Öğretmen</th><th>Ders / Boş</th></tr></thead>
            <tbody>${sugRes.duties.map((d, i) => html`<tr key=${i}><td><b>${DAY_NAMES[d.day]}</b></td><td>${d.location}</td><td>${d.teacher_name}</td><td class="mono small">${d.lessonCount} / ${d.freePeriods}</td></tr>`)}</tbody>
          </table>
        </div>`}
      </div>
    </div>`}
  </div>`;
}

// --- REPORTS VIEW ---
function ReportsView({ toast }) {
  const [ym, setYm] = useState(todayIso().slice(0, 7));
  const [data, setData] = useState(null);
  const [rTab, setRTab] = useState('summary');
  const [detailTeacher, setDetailTeacher] = useState(null);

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
    <div class="page-head">
      <div>
        <h1>Aylık Raporlar</h1>
        <div class="sub">Öğretmen bazlı doldurulan ders, yedek nöbet ve izin özetini inceleyin veya Excel olarak indirin.</div>
      </div>
      <div class="page-actions">
        <button class="sm" onClick=${() => setYm(shiftMonth(ym, -1))}>${ic('left', 14)} Önceki Ay</button>
        <input type="month" style="width:auto" value=${ym} onChange=${e => setYm(e.target.value)} aria-label="Ay seçin" />
        <button class="sm" onClick=${() => setYm(todayIso().slice(0, 7))}>Bu Ay</button>
        <button class="sm" onClick=${() => setYm(shiftMonth(ym, 1))}>Gelecek Ay ${ic('right', 14)}</button>
        <button class="primary" disabled=${!data} onClick=${() => exportMonthlyXlsx(data)}>${ic('download', 16)} Excel (.xlsx)</button>
        <button disabled=${!data} onClick=${() => printMonthlyReport(data)}>${ic('printer', 16)} Resmi Aylık Çizelge</button>
      </div>
    </div>

    ${data && html`
      <div class="stats s3">
        <div class="stat"><b>${data.totals.totalAssignedLessons}</b><span>Toplam Doldurulan Ders</span></div>
        <div class="stat"><b>${data.totals.totalDutySubs}</b><span>Yedek Nöbet Görevi</span></div>
        <div class="stat"><b>${data.totals.totalAbsenceRecords}</b><span>İzin Kaydı</span></div>
      </div>

      <div class="seg-tabs">
        <button type="button" class=${rTab === 'summary' ? 'on' : ''} onClick=${() => setRTab('summary')}>Öğretmen Özeti (${data.summary.length})</button>
        <button type="button" class=${rTab === 'ledger' ? 'on' : ''} onClick=${() => setRTab('ledger')}>Gelmeyen Puantajı (${(data.absenceLedger || []).length})</button>
        <button type="button" class=${rTab === 'daily' ? 'on' : ''} onClick=${() => setRTab('daily')}>Günlük Döküm (${data.assignments.length})</button>
      </div>

      ${rTab === 'summary' && html`<div class="card tight">
        <h3 style="margin-bottom:8px">Öğretmen Bazlı Adalet & Ek Ders Özeti</h3>
        <div class="table-wrap desk-only">
          <table>
            <thead><tr><th>Öğretmen</th><th>Branş</th><th>Doldurulan</th><th>Ek Ders / Gözetim</th><th>Dağılım</th><th>Nöbetçi / Boş</th><th>Yedek</th><th>İzin</th><th></th></tr></thead>
            <tbody>
              ${data.summary.map(r => html`<tr key=${r.teacher_id}>
                <td><b>${r.name}</b></td>
                <td class="small mute">${r.branch || '—'}</td>
                <td class="mono"><b>${r.assignedTotal}</b></td>
                <td class="mono small">${r.assignedPaid ?? r.assignedTotal} / ${r.assignedSupervision ?? 0}</td>
                <td><div class="bar-track"><div class="bar-fill" style=${{ width: `${(r.assignedTotal / maxLoad) * 100}%` }}></div></div></td>
                <td class="mono small">${r.assignedAsDuty} / ${r.assignedAsFree}</td>
                <td class="mono">${r.dutySubCount}</td>
                <td class="mono small">${r.absentDays}g/${r.absentLessons}d</td>
                <td><button type="button" class="sm" onClick=${() => setDetailTeacher(r)}>Detay</button></td>
              </tr>`)}
            </tbody>
          </table>
        </div>
        <div class="mob-only">
          ${data.summary.length ? data.summary.map(r => html`<div key=${r.teacher_id} class="lesson-card">
            <div class="row between">
              <div><b>${r.name}</b>${r.branch && html` <span class="small mute">· ${r.branch}</span>`}</div>
              <span class="badge ok">${r.assignedTotal} ders</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style=${{ width: `${(r.assignedTotal / maxLoad) * 100}%` }}></div></div>
            <div class="small mono mute">Ek Ders: ${r.assignedPaid ?? r.assignedTotal} · Gözetim: ${r.assignedSupervision ?? 0}</div>
            <div class="small mono mute">Nöbetçi: ${r.assignedAsDuty} · Boş: ${r.assignedAsFree} · Yedek: ${r.dutySubCount} · İzin: ${r.absentDays}g/${r.absentLessons}d</div>
            <div><button type="button" class="sm" onClick=${() => setDetailTeacher(r)}>Görev Detayı & Excel</button></div>
          </div>`) : html`<div class="small mute" style="text-align:center;padding:12px">Bu ay özet verisi yok.</div>`}
        </div>
      </div>`}

      ${rTab === 'ledger' && html`<div class="card tight stack">
        <div class="row between">
          <h3 style="margin:0">Gelmeyen Öğretmen & Ek Ders Kesinti Puantajı</h3>
          <button type="button" class="sm primary" onClick=${() => printAbsenceLedger(data)}>${ic('printer', 14)} A4 Puantaj Yazdır</button>
        </div>
        <div class="table-wrap desk-only">
          <table>
            <thead><tr><th>Tarih</th><th>Öğretmen</th><th>Branş</th><th>Sebep</th><th>Saat</th><th>Girilmeyen Ders</th></tr></thead>
            <tbody>
              ${(data.absenceLedger || []).length ? data.absenceLedger.map((r, i) => html`<tr key=${i}>
                <td class="mono">${r.date}</td>
                <td><b>${r.name}</b></td>
                <td class="small mute">${r.branch || '—'}</td>
                <td><span class="badge">${r.reason}</span></td>
                <td class="small">${r.periodsLabel}</td>
                <td class="mono"><b>${r.missedLessons}</b></td>
              </tr>`) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:14px">Bu ay devamsızlık kaydı yok.</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="mob-only">
          ${(data.absenceLedger || []).length ? data.absenceLedger.map((r, i) => html`<div key=${i} class="lesson-card">
            <div class="row between"><b>${r.name}</b><span class="badge">${r.missedLessons} ders</span></div>
            <div class="small mono mute">${r.date} · ${r.reason} · ${r.periodsLabel}</div>
          </div>`) : html`<div class="small mute" style="text-align:center;padding:12px">Bu ay devamsızlık kaydı yok.</div>`}
        </div>
      </div>`}

      ${rTab === 'daily' && html`<div class="card tight">
        <h3 style="margin-bottom:8px">Günlük Görevlendirme Dökümü (${data.assignments.length})</h3>
        <div class="table-wrap desk-only">
          <table>
            <thead><tr><th>Tarih</th><th>Ders</th><th>Sınıf</th><th>Görevlendirilen</th><th>Tür</th><th>Gelmeyen</th></tr></thead>
            <tbody>
              ${data.assignments.length ? data.assignments.map(a => html`<tr key=${a.id}>
                <td class="mono">${a.date}</td>
                <td class="mono">${a.period}. Ders</td>
                <td><b>${a.class_name}</b></td>
                <td>${a.assigned_name}</td>
                <td><span class=${'badge ' + (a.assigned_role === 'nobetci' ? 'ok' : 'warn')}>${a.assigned_role === 'nobetci' ? 'Nöbetçi' : 'Boş Saat'}</span></td>
                <td class="mute">${a.absent_name}</td>
              </tr>`) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:14px">Bu ay kayıtlı görevlendirme yok.</td></tr>`}
            </tbody>
          </table>
        </div>
        <div class="mob-only">
          ${data.assignments.length ? data.assignments.map(a => html`<div key=${a.id} class="lesson-card">
            <div class="row between">
              <span class="small mono"><b>${a.date}</b> · ${a.period}. Ders · <b>${a.class_name}</b></span>
              <span class=${'badge ' + (a.assigned_role === 'nobetci' ? 'ok' : 'warn')}>${a.assigned_role === 'nobetci' ? 'Nöbetçi' : 'Boş Saat'}</span>
            </div>
            <div><b>${a.assigned_name}</b></div>
            <div class="small mute">Gelmeyen: ${a.absent_name}</div>
          </div>`) : html`<div class="small mute" style="text-align:center;padding:12px">Bu ay kayıtlı görevlendirme yok.</div>`}
        </div>
      </div>`}

      ${detailTeacher && html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) setDetailTeacher(null); }}>
        <div class="card modal stack">
          <div class="row between">
            <div>
              <h3 style="margin:0">${detailTeacher.name} — Görev Geçmişi</h3>
              <div class="small mute">${ym} · Toplam ${detailTeacher.assignedTotal} ders (Ek Ders: ${detailTeacher.assignedPaid ?? detailTeacher.assignedTotal} · Gözetim: ${detailTeacher.assignedSupervision ?? 0})</div>
            </div>
            <button type="button" class="sm" onClick=${() => setDetailTeacher(null)}>Kapat</button>
          </div>
          <div class="table-wrap" style="max-height:300px">
            <table>
              <thead><tr><th>Tarih</th><th>Ders</th><th>Sınıf</th><th>Nitelik</th><th>Gelmeyen</th></tr></thead>
              <tbody>
                ${data.assignments.filter(a => +a.assigned_teacher_id === +detailTeacher.teacher_id).length
                  ? data.assignments.filter(a => +a.assigned_teacher_id === +detailTeacher.teacher_id).map(a => html`<tr key=${a.id}>
                      <td class="mono">${a.date}</td><td class="mono">${a.period}. Ders</td><td><b>${a.class_name}</b></td>
                      <td>${a.paid === 0 ? 'Gözetim' : 'Ek Ders'}</td><td class="small mute">${a.absent_name}</td>
                    </tr>`)
                  : html`<tr><td colspan="5" class="mute" style="text-align:center;padding:12px">Bu ay görevlendirme yok.</td></tr>`}
              </tbody>
            </table>
          </div>
          <div class="row end">
            <button type="button" class="primary" onClick=${() => exportTeacherXlsx(data, detailTeacher.teacher_id)}>${ic('download', 15)} Excel İndir</button>
            <button type="button" onClick=${() => setDetailTeacher(null)}>Kapat</button>
          </div>
        </div>
      </div>`}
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
  const [sTab, setSTab] = useState('general');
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
  const [boardToken, setBoardToken] = useState(org.board_token || '');
  const [orgUsers, setOrgUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'staff' });
  const [anns, setAnns] = useState([]);
  const [newAnn, setNewAnn] = useState({ title: '', start_date: todayIso(), end_date: todayIso() });
  const restoreRef = useRef(null);

  useEffect(() => { setBoardToken(org.board_token || ''); }, [org.board_token]);
  useEffect(() => {
    api('/api/org/users').then(r => setOrgUsers(r.users || [])).catch(() => {});
    api('/api/announcements').then(r => setAnns(r.announcements || [])).catch(() => {});
  }, []);

  async function addAnnouncement(e) {
    e.preventDefault();
    try {
      const r = await api('/api/announcements', { method: 'POST', body: newAnn });
      setAnns(prev => [r.announcement, ...prev]);
      setNewAnn({ title: '', start_date: todayIso(), end_date: todayIso() });
      toast('Pano duyurusu eklendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function delAnnouncement(id) {
    try {
      await api(`/api/announcements/${id}`, { method: 'DELETE' });
      setAnns(prev => prev.filter(x => x.id !== id));
      toast('Duyuru silindi.');
    } catch (err) { toast(err.message, 'bad'); }
  }

  const canManageUsers = user.role === 'admin' || user.super === 1;
  const boardUrl = boardToken ? `${location.origin}${location.pathname}?pano=${encodeURIComponent(boardToken)}` : '';

  async function boardAction(action) {
    try {
      const res = await api('/api/org/board', { method: 'POST', body: { action } });
      setBoardToken(res.board_token || '');
      onOrgUpdated({ ...org, board_token: res.board_token || '' });
      toast(action === 'disable' ? 'Pano bağlantısı kapatıldı.' : (action === 'rotate' ? 'Pano linki yenilendi.' : 'Pano bağlantısı açıldı.'), 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function addOrgUser(e) {
    e.preventDefault();
    try {
      const res = await api('/api/org/users', { method: 'POST', body: newUser });
      setOrgUsers(prev => [...prev, res.user]);
      setNewUser({ name: '', email: '', password: '', role: 'staff' });
      toast('İdareci hesabı eklendi.', 'ok');
    } catch (err) { toast(err.message, 'bad'); }
  }

  async function removeOrgUser(uRow) {
    if (!confirm(`${uRow.name} (${uRow.email}) hesabı silinsin mi?`)) return;
    try {
      await api(`/api/org/users/${uRow.id}`, { method: 'DELETE' });
      setOrgUsers(prev => prev.filter(x => x.id !== uRow.id));
      toast('Hesap silindi.');
    } catch (err) { toast(err.message, 'bad'); }
  }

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
    <div class="page-head">
      <div>
        <h1>Ayarlar & Yedek</h1>
        <div class="sub">Okul bilgileri, görevlendirme öncelik kuralları, dijital pano ve yedekleme.</div>
      </div>
    </div>

    <div class="seg-tabs" role="tablist" aria-label="Ayar sekmeleri">
      <button type="button" class=${sTab === 'general' ? 'on' : ''} onClick=${() => setSTab('general')}>Okul & Kurallar</button>
      <button type="button" class=${sTab === 'board' ? 'on' : ''} onClick=${() => setSTab('board')}>Dijital Pano & Zil</button>
      <button type="button" class=${sTab === 'team' ? 'on' : ''} onClick=${() => setSTab('team')}>İdareciler & Yedek</button>
    </div>

    ${sTab === 'general' && html`<form class="card stack" onSubmit=${save}>
      <h2 style="margin:0">Okul Bilgileri & Görevlendirme Kuralları</h2>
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
        <label>Branş Adalet Sınırı (0=sınırsız)<input type="number" min="0" max="10" value=${form.settings.branchMaxDiff ?? 2} onInput=${e => setS('branchMaxDiff', +e.target.value)} /></label>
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
      <div class="row end"><button class="primary">Ayarları Kaydet</button></div>
    </form>`}

    ${sTab === 'board' && html`<div class="stack">
      <div class="card stack">
        <div class="row between">
          <div>
            <h3 style="margin:0">Öğretmenler Odası Dijital Pano (TV Linki)</h3>
            <div class="small mute">Akıllı TV veya tablette şifresiz tam ekran canlı görevlendirme & zil geri sayım panosu açar (telefon/özel not göstermez).</div>
          </div>
          <span class=${'badge ' + (boardToken ? 'ok' : '')}>${boardToken ? 'Açık' : 'Kapalı'}</span>
        </div>
        ${boardUrl ? html`<div class="stack">
          <div class="pay-box">
            <div class="pay-line"><span class="mute">Pano Linki</span><b class="mono small">${boardUrl}</b></div>
          </div>
          <div class="row">
            <button type="button" class="primary" onClick=${async () => {
              try { await navigator.clipboard.writeText(boardUrl); toast('Pano linki kopyalandı.', 'ok'); }
              catch { toast('Kopyalanamadı.', 'bad'); }
            }}>${ic('copy', 15)} Linki Kopyala</button>
            <a class="btn" href=${boardUrl} target="_blank" rel="noopener">${ic('tv', 15)} Panoyu Aç</a>
            <button type="button" onClick=${() => confirm('Eski TV linki geçersiz olacak. Yenilensin mi?') && boardAction('rotate')}>${ic('refresh', 15)} Linki Yenile</button>
            <button type="button" class="danger" onClick=${() => confirm('Dijital pano bağlantısı kapatılsın mı?') && boardAction('disable')}>Kapat</button>
          </div>
        </div>` : html`<div><button type="button" class="primary" onClick=${() => boardAction('enable')}>${ic('tv', 15)} Pano Linkini Etkinleştir</button></div>`}
        <div class="stack" style="border-top:1px solid var(--line);padding-top:12px">
          <div class="small" style="font-weight:700">Dijital Pano Duyuruları</div>
          <form class="stack" onSubmit=${addAnnouncement}>
            <div class="fields">
              <label>Duyuru Metni<input required placeholder="Örn: Bugün 7. derste zümre toplantısı vardır." value=${newAnn.title} onInput=${e => setNewAnn(x => ({ ...x, title: e.target.value }))} /></label>
              <label>Başlangıç<input type="date" required value=${newAnn.start_date} onChange=${e => setNewAnn(x => ({ ...x, start_date: e.target.value, end_date: x.end_date < e.target.value ? e.target.value : x.end_date }))} /></label>
              <label>Bitiş<input type="date" required value=${newAnn.end_date} onChange=${e => setNewAnn(x => ({ ...x, end_date: e.target.value }))} /></label>
            </div>
            <div class="row end"><button class="sm primary">${ic('plus', 14)} Duyuru Ekle</button></div>
          </form>
          ${anns.length > 0 && html`<div class="pay-box">
            ${anns.map(a => html`<div class="pay-line" key=${a.id}>
              <span class="mono small mute">${a.start_date} → ${a.end_date}</span>
              <b>${a.title}</b>
              <button type="button" class="sm danger" onClick=${() => delAnnouncement(a.id)}>Sil</button>
            </div>`)}
          </div>`}
        </div>
      </div>

      <form class="card stack" onSubmit=${save}>
        <div class="row between">
          <div>
            <h3 style="margin:0">Zil Saatleri</h3>
            <div class="small mute">Zil saatleri yalnızca Öğretmenler Odası Dijital Pano geri sayımı içindir; mesaj ve fişlerde ders saati numarası (örn. 5. Dersiniz) kullanılır.</div>
          </div>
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
        <div class="row end"><button class="primary">Zil Saatlerini Kaydet</button></div>
      </form>
    </div>`}

    ${sTab === 'team' && html`<div class="stack">
      <div class="card stack">
        <div>
          <h3 style="margin:0">İdareci Hesapları (Müdür / Müdür Yardımcıları)</h3>
          <div class="small mute">Aynı okulu birden fazla müdür yardımcısı kendi e-postasıyla yönetebilir.</div>
        </div>
        <div class="pay-box">
          ${orgUsers.map(x => html`<div class="pay-line" key=${x.id}>
            <span class="mute">${x.role === 'admin' ? 'Yönetici' : 'İdareci'}</span>
            <b>${x.name} <span class="small mute" style="font-weight:400">· ${x.email}</span></b>
            ${canManageUsers && x.id !== user.id && html`<button type="button" class="sm danger" onClick=${() => removeOrgUser(x)}>Sil</button>`}
          </div>`)}
        </div>
        ${canManageUsers && html`<form class="stack" onSubmit=${addOrgUser}>
          <div class="fields">
            <label>Ad Soyad<input required placeholder="Müdür Yardımcısı" value=${newUser.name} onInput=${e => setNewUser(x => ({ ...x, name: e.target.value }))} /></label>
            <label>E-posta<input type="email" required placeholder="mdy@okul.meb.k12.tr" value=${newUser.email} onInput=${e => setNewUser(x => ({ ...x, email: e.target.value }))} /></label>
            <label>Geçici Şifre<input type="password" required minlength="6" placeholder="En az 6 karakter" value=${newUser.password} onInput=${e => setNewUser(x => ({ ...x, password: e.target.value }))} /></label>
            <label>Yetki
              <select value=${newUser.role} onChange=${e => setNewUser(x => ({ ...x, role: e.target.value }))}>
                <option value="staff">İdareci (günlük işlemler)</option>
                <option value="admin">Yönetici (kullanıcı ekleyebilir)</option>
              </select>
            </label>
          </div>
          <div class="row end"><button class="primary">${ic('plus', 15)} İdareci Ekle</button></div>
        </form>`}
      </div>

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
    </div>`}
  </div>`;
}

// --- LİSANS & ÖDEME (HAVALE/EFT + GİDER PUSULASI) ---
function LicenseView({ license, cfg, orgName, isSuper, onGoAdmin, onLicenseChange, onOpenLegal, toast }) {
  const [d, setD] = useState(null);
  const [payer, setPayer] = useState('kisi');
  const [payerName, setPayerName] = useState('');
  const [ok, setOk] = useState([false, false]);
  const [busy, setBusy] = useState(false);

  const loadPay = () => api('/api/pay').then(res => {
    setD(res);
    if (res.license) onLicenseChange?.(res.license);
  }).catch(err => toast(err.message, 'bad'));

  useEffect(() => { loadPay(); }, []);

  const copy = async (txt, msg = 'Kopyalandı.') => {
    try { await navigator.clipboard.writeText(txt); toast(msg, 'ok'); }
    catch { toast('Kopyalanamadı, elle seçin.', 'bad'); }
  };

  async function act(path, body, msg) {
    setBusy(true);
    try {
      const res = await api(path, { method: 'POST', body });
      setD(res);
      if (res.license) onLicenseChange?.(res.license);
      if (msg) toast(msg, 'ok');
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  }

  const lic = d?.license || license || {};
  const o = d?.order;
  const s = d?.seller;
  const pct = Math.round(((d?.stopaj ?? cfg?.stopaj) || 0.17) * 100);
  const price = d?.price ?? cfg?.price ?? 400;
  const kurumPrice = d?.kurumPrice ?? cfg?.kurumPrice ?? 360;
  const stopajRate = d?.stopaj ?? cfg?.stopaj ?? 0.17;
  const kurumGross = Math.round((kurumPrice / (1 - stopajRate)) * 100) / 100;
  const kurumStopaj = Math.round((kurumGross - kurumPrice) * 100) / 100;
  const payLine = (k, v, copyVal) => html`<div class="pay-line"><span class="mute">${k}</span><b>${v}</b>${copyVal && html`<button type="button" class="sm" onClick=${() => copy(copyVal)}>${ic('copy', 14)} Kopyala</button>`}</div>`;
  const desc = o && `${o.name} bedeli (DersNöbet bilgisayar programı kullanım lisansı, GVK md. 18), sipariş ${o.ref}`;

  const statusBadge = lic.status === 'active'
    ? html`<span class="badge ok">Lisanslı</span>`
    : lic.status === 'trial'
      ? html`<span class="badge warn">Deneme (${lic.trialLeft ?? 0}/${lic.trialLimit ?? 3} hak)</span>`
      : lic.status === 'blocked'
        ? html`<span class="badge bad">Askıda</span>`
        : html`<span class="badge bad">${lic.status === 'expired' ? 'Süresi Doldu' : 'Deneme Hakkı Doldu'}</span>`;

  const sellerName = d?.sellerName || cfg?.seller || '';
  const contact = d?.contact || cfg?.contact || '';
  const email = d?.email || cfg?.email || '';
  const payerText = payer === 'kurum'
    ? `Okul / Okul Aile Birliği (${tl(kurumPrice)} net, gider pusulası brüt ${tl(kurumGross)})`
    : `Bireysel (${tl(price)})`;
  const waUrl = waHref(contact, `Merhaba, ${orgName || 'okulumuz'} için DersNöbet yıllık lisansı almak istiyorum. Ödeme türü: ${payerText}. IBAN bilgilerini paylaşabilir misiniz?`);

  return html`<div class="stack" style="max-width:840px">
    <div class="page-head">
      <div>
        <h1>Lisans & Ödeme</h1>
        <div class="sub">Ödeme banka havalesi veya EFT ile yapılır. Okulunuz gider pusulasıyla %10 indirimli ödeyebilir.</div>
      </div>
      ${statusBadge}
    </div>

    <div class=${'notice ' + (lic.status === 'active' ? 'ok' : (lic.status === 'trial' ? 'warn' : 'bad'))}>
      ${lic.status === 'active' && lic.until
        ? html`<b>Lisansınız aktif.</b> Bitiş tarihi: <b>${new Date(lic.until).toLocaleDateString('tr-TR')}</b>${lic.pending ? ' (ödeme onayı bekleniyor)' : ''}. Tüm çıktılar filigransız, kullanım sınırsız.`
        : lic.status === 'trial'
          ? html`<b>Deneme sürümündesiniz:</b> kalan <b>${lic.trialLeft}/${lic.trialLimit}</b> görevlendirme hakkı. Çıktılar <b>DENEME SÜRÜMÜ</b> filigranı taşır.`
          : lic.status === 'blocked'
            ? (lic.docHold ? 'Gider pusulası örneği yüklenmediği için lisansınız askıda. Aşağıdan belgeyi yükleyince otomatik açılır.' : 'Hesabınız askıya alındı. Satıcıyla iletişime geçin.')
            : html`<b>Deneme/lisans süreniz sona erdi.</b> Sınırsız ve filigransız kullanım için yıllık okul lisansını (${tl(price)}) etkinleştirin.`}
    </div>

    <div class="plans">
      <div class="plan">
        <div class="row between"><h3 style="margin:0">Ücretsiz Deneme</h3><span class="badge warn">${lic.trialLimit ?? 3} hak</span></div>
        <div class="price-val">0 TL</div>
        <div class="small mute">Başlangıçta her okula bir kez</div>
        <ul>
          <li>${ic('check', 15)} <span>${lic.trialLimit ?? 3} gerçek görevlendirme hakkı</span></li>
          <li>${ic('check', 15)} <span>PDF yükleme & inceleme stüdyosu</span></li>
          <li>${ic('alert', 15)} <span>Tüm çıktılar filigranlı (DENEME SÜRÜMÜ)</span></li>
        </ul>
      </div>
      <div class="plan featured">
        <div class="row between"><h3 style="margin:0;color:var(--ok)">Okul Yıllık Lisansı</h3><span class="badge ok">Önerilen</span></div>
        <div class="price-val ok">${tl(price)} <span class="small mute" style="font-family:inherit;font-weight:500">/ yıl</span></div>
        <div class="small mute">Okul / OAB ödemesinde indirimli: <b>${tl(kurumPrice)} net</b></div>
        <ul>
          <li>${ic('check', 15)} <span>Sınırsız boş ders ve yedek nöbet atama</span></li>
          <li>${ic('check', 15)} <span>Filigransız PNG kart, WhatsApp, A4 imza föyü & Excel</span></li>
          <li>${ic('check', 15)} <span>12 ay tam erişim ve günlük otomatik yedek</span></li>
          <li>${ic('check', 15)} <span>Kurum ödemesinde gider pusulası (GVK md. 18)</span></li>
        </ul>
      </div>
    </div>

    ${!d ? html`<div class="card mute small">Ödeme bilgileri yükleniyor...</div>`
    : o ? html`<div class="card stack">
        <div class="row between">
          <h2 style="margin:0">${o.name}</h2>
          <span class=${'badge ' + (o.status === 'bildirildi' ? 'warn' : '')}>${o.status === 'bildirildi' ? 'Ödeme Onayı Bekleniyor' : 'Ödeme Bekleniyor'}</span>
        </div>
        ${o.status === 'bekliyor'
          ? html`<ol class="pay-steps">
              <li>Aşağıdaki hesaba <b>${tl(o.net)}</b> gönderin.</li>
              <li>Havale/EFT açıklamasına yalnızca <b>${o.ref}</b> yazın. Bu kod ödemenin okulunuza ait olduğunu gösterir.</li>
              <li>Ödemeyi gönderdikten sonra <b>Ödemeyi yaptım</b> düğmesine basın.</li>
            </ol>`
          : html`<div class="notice ok small">${new Date(o.notified).toLocaleDateString('tr-TR')} tarihinde ödeme bildirdiniz. Ödeme hesabımıza geçince lisansınız onaylanır; genellikle aynı gün içinde.</div>`}
        <div class="pay-box">
          ${payLine('Alıcı', s.name, s.name)}
          ${payLine('IBAN', s.iban, s.iban.replace(/\s/g, ''))}
          ${payLine('Gönderilecek Tutar', tl(o.net), String(o.net))}
          ${payLine('Açıklama Kodu', o.ref, o.ref)}
        </div>
        ${o.payer === 'kurum' && html`<div class="stack">
          <h3 style="margin:0">Okul / Okul Aile Birliği Ödemesi (Gider Pusulası)</h3>
          <p class="small" style="margin:0">Satıcı fatura düzenlemez (GVK md. 18 — kendi yazdığımız bilgisayar programının lisansı). İndirimli net: <b>${tl(o.net)}</b>. Gider pusulası brüt <b>${tl(o.gross)}</b> üzerinden düzenlenir: ${tl(o.net)} hesabımıza yatırılır, ${tl(o.stopaj)} (%${pct}) stopajı kurum vergi dairesine öder.</p>
          <div class="notice bad small"><b>Önemli:</b> İmzalı gider pusulası örneği ödemeden sonra <b>${d.docDays} gün içinde</b> aşağıdan yüklenmelidir. Yüklenmezse lisans askıya alınır.</div>
          <div class="pay-box">
            ${payLine('Satıcı Adı Soyadı', s.name)}
            ${payLine('T.C. Kimlik No', s.tckn || ('Satıcıdan isteyin: ' + (d.contact || '')))}
            ${payLine('Adres', s.address || ('Satıcıdan isteyin: ' + (d.contact || '')))}
            ${payLine('Gider Pusulası Brüt', tl(o.gross))}
            ${payLine(`Stopaj (%${pct})`, tl(o.stopaj))}
            ${payLine('Açıklama', desc)}
          </div>
          <div><button type="button" onClick=${() => copy(`Gider pusulası bilgileri\nSatıcı: ${s.name}\nT.C. kimlik no: ${s.tckn || '-'}\nAdres: ${s.address || '-'}\nIBAN: ${s.iban}\nBrüt tutar: ${tl(o.gross)}\nStopaj (%${pct}): ${tl(o.stopaj)}\nÖdenecek net tutar: ${tl(o.net)}\nAçıklama: ${desc}`, 'Muhasebe bilgileri kopyalandı.')}>${ic('copy', 15)} Tüm bilgileri kopyala (muhasebe için)</button></div>
        </div>`}
        ${o.status === 'bekliyor' && html`<div class="row">
          <button type="button" class="primary big" disabled=${busy} onClick=${() => confirm(`${tl(o.net)} tutarındaki ödemeyi ${o.ref} açıklamasıyla gönderdiniz mi?`) && act('/api/pay/notify', { ref: o.ref }, 'Ödeme bildiriminiz alındı.')}>${ic('check', 16)} Ödemeyi yaptım</button>
          <button type="button" class="danger" disabled=${busy} onClick=${() => confirm('Sipariş iptal edilsin mi?') && act('/api/pay/cancel', { ref: o.ref }, 'Sipariş iptal edildi.')}>Siparişi iptal et</button>
        </div>`}
      </div>`
    : html`<div class="card stack">
        <h2 style="margin:0">Kim ödeyecek?</h2>
        <div class="pay-plans">
          <label class=${'pay-plan' + (payer === 'kisi' ? ' on' : '')}>
            <input type="radio" name="payer" checked=${payer === 'kisi'} onChange=${() => setPayer('kisi')} />
            <div class="pp-body">
              <b>Ben ödeyeceğim — ${tl(price)}</b>
              <small>Kendi hesabınızdan havale veya EFT (tüm vergiler dahil)</small>
            </div>
          </label>
          <label class=${'pay-plan' + (payer === 'kurum' ? ' on' : '')}>
            <input type="radio" name="payer" checked=${payer === 'kurum'} onChange=${() => setPayer('kurum')} />
            <div class="pp-body">
              <b>Okul / Okul Aile Birliği — ${tl(kurumPrice)} net</b>
              <small>Okullara indirimli, gider pusulası ile (GVK md. 18)</small>
            </div>
          </label>
        </div>

        <div class="pay-box">
          ${payLine('Ödeme Türü', payer === 'kurum' ? 'Okul / Okul Aile Birliği (Gider Pusulası)' : 'Bireysel (Havale / EFT)')}
          ${payLine('Ödenecek Net Tutar', tl(payer === 'kurum' ? kurumPrice : price))}
          ${payer === 'kurum' && payLine(`Stopaj (%${pct}, GVK md. 18)`, tl(kurumStopaj))}
          ${payer === 'kurum' && payLine('Gider Pusulası Brüt Tutarı', tl(kurumGross))}
          ${sellerName && payLine('Satıcı', sellerName)}
          ${contact && payLine('Telefon / WhatsApp', contact, contact)}
          ${email && payLine('E-posta', email, email)}
        </div>

        ${payer === 'kurum' && html`<div class="stack">
          <div class="notice warn small">Okul ödemesinde indirimli fiyat <b>${tl(kurumPrice)}</b> (hesabımıza yatırılır). Ayrıca kurum <b>${tl(kurumStopaj)}</b> (%${pct}) gelir vergisi stopajını vergi dairesine öder; gider pusulası brüt tutarı <b>${tl(kurumGross)}</b> olur.</div>
          <div class="notice bad small"><b>Önemli:</b> İmzalı gider pusulası örneği ödemeden sonra <b>${d.docDays} gün içinde</b> sisteme yüklenmelidir${contact ? ` (${contact})` : ''}. Belge yüklenmezse lisans askıya alınır.</div>
        </div>`}

        ${!d.open ? html`<div class="stack">
          <ol class="pay-steps">
            <li>Aşağıdaki <b>WhatsApp'tan IBAN İste</b> düğmesiyle veya telefon/e-posta üzerinden güncel IBAN bilgisini alın.</li>
            <li>Belirtilen hesaba <b>${tl(payer === 'kurum' ? kurumPrice : price)}</b> tutarında Havale/EFT gönderin.</li>
            <li>Ödeme onaylanınca 12 aylık lisansınız ve filigransız tüm çıktılar hemen açılır.</li>
          </ol>
          <div class="notice warn small">Online IBAN bilgisi henüz panele girilmedi; hemen satın almak için aşağıdan WhatsApp veya telefonla IBAN isteyebilirsiniz.</div>
          <div class="row">
            ${waUrl && html`<a class="btn primary big" href=${waUrl} target="_blank" rel="noopener">${ic('message', 16)} WhatsApp'tan IBAN İste</a>`}
            ${contact && html`<button type="button" onClick=${() => copy(contact, 'Telefon kopyalandı.')}>${ic('copy', 15)} Telefonu Kopyala</button>`}
            ${email && html`<button type="button" onClick=${() => copy(email, 'E-posta kopyalandı.')}>${ic('copy', 15)} E-postayı Kopyala</button>`}
          </div>
          ${isSuper && html`<div><button type="button" class="sm primary" onClick=${onGoAdmin}>${ic('settings', 14)} Site Yönetimi'nden IBAN & Satıcı Bilgilerini Gir →</button></div>`}
        </div>` : html`<div class="stack">
          <label>${payer === 'kurum' ? 'Ödemeyi yapacak kurumun adı' : 'Havaleyi gönderecek kişinin adı soyadı'}
            <input value=${payerName} onInput=${e => setPayerName(e.target.value)} placeholder=${payer === 'kurum' ? 'Örn: Atatürk Lisesi Okul Aile Birliği' : 'Ad Soyad'} />
          </label>

          <label class="chk" style="align-items:flex-start">
            <input type="checkbox" checked=${ok[0]} onChange=${e => setOk([e.target.checked, ok[1]])} />
            <span class="small"><a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('onbilgi'); }}>Ön bilgilendirme formu ve lisans koşullarını</a> ve <a href="#" onClick=${e => { e.preventDefault(); onOpenLegal('sozlesme'); }}>Veri İşleme Sözleşmesi</a>'ni okudum, kabul ediyorum.</span>
          </label>
          <label class="chk" style="align-items:flex-start">
            <input type="checkbox" checked=${ok[1]} onChange=${e => setOk([ok[0], e.target.checked])} />
            <span class="small">Lisansın ödemem onaylanınca hemen açılmasını istiyorum. Hemen kullanıma açılan dijital içerikte cayma hakkım olmadığını biliyorum.</span>
          </label>

          <div class="row">
            <button type="button" class="primary big" disabled=${busy} onClick=${() => {
              if (!ok[0] || !ok[1]) return toast('Devam etmek için iki onay kutusunu da işaretleyin.', 'bad');
              if (payerName.trim().length < 3) return toast('Ödeyen kişi veya kurum adını girin.', 'bad');
              act('/api/pay/order', { payer, payerName: payerName.trim(), consent: d.terms });
            }}>${ic('card', 16)} Ödeme Bilgilerini Göster</button>
            <span class="small mute">Kartla ödeme şu an yok.</span>
          </div>
        </div>`}
      </div>`}

    ${(d?.docs || []).map(x => html`<div class="card tight stack" key=${x.ref} style="border-color:var(--warn)">
      <div class="row between">
        <b>Gider Pusulası Bekleniyor</b>
        <span class="badge warn">${x.ref}</span>
      </div>
      <div class="small">İmzalı gider pusulası örneğini yükleyin (PDF, JPG veya PNG, en fazla 5 MB). ${x.docDue ? html`<b>Son gün: ${new Date(x.docDue).toLocaleDateString('tr-TR')}.</b>` : ''}</div>
      <label class="btn primary" style="align-self:flex-start;cursor:pointer">
        ${ic('upload', 15)} Gider Pusulasını Yükle
        <input type="file" accept="application/pdf,image/jpeg,image/png" hidden disabled=${busy} onChange=${e => {
          const file = e.target.files[0]; e.target.value = '';
          if (!file) return;
          if (file.size > 5e6) return toast('Dosya 5 MB’tan büyük.', 'bad');
          const rd = new FileReader();
          rd.onload = () => act('/api/pay/doc', { ref: x.ref, name: file.name, type: file.type, data: String(rd.result).split(',')[1] }, 'Gider pusulası yüklendi. Teşekkürler.');
          rd.readAsDataURL(file);
        }} />
      </label>
    </div>`)}

    ${d?.history?.length > 0 && html`<div class="card stack">
      <h3 style="margin:0">Ödeme Geçmişi</h3>
      <div class="pay-box">
        ${d.history.map(h => html`<div class="pay-line" key=${h.ref}>
          <span class="mute">${new Date(h.done).toLocaleDateString('tr-TR')}</span>
          <b>${h.name}</b>
          <span class="mono" style="width:auto">${tl(h.amount)} · ${h.ref}</span>
        </div>`)}
      </div>
    </div>`}
  </div>`;
}

// --- SITE ADMIN VIEW ---
function PayAdmin({ orders, settings, reload, toast }) {
  const [st, setSt] = useState(settings || {});
  useEffect(() => { setSt(settings || {}); }, [settings]);
  const OST = {
    bekliyor: ['Ödeme bekleniyor', ''],
    bildirildi: ['Ödeme bildirildi', 'warn'],
    onaylandi: ['Onaylandı', 'ok'],
    reddedildi: ['Reddedildi', 'bad'],
    askida: ['Askıda (gider pusulası)', 'bad'],
  };
  const late = o => o.payer === 'kurum' && o.status === 'onaylandi' && !o.docAt && o.docDue && o.docDue < Date.now();
  const open = (orders || []).filter(o => o.status === 'bekliyor' || o.status === 'bildirildi' || o.status === 'askida' || late(o));
  const past = (orders || []).filter(o => !open.includes(o));

  const actOrder = async (ref, action) => {
    if (!confirm(action === 'approve' ? `${ref}: ödeme hesaba geçti mi? 1 yıllık lisans açılacak.` : `${ref}: sipariş reddedilsin mi?`)) return;
    try { await api('/api/admin/order', { method: 'POST', body: { ref, action } }); toast(action === 'approve' ? 'Onaylandı, 1 yıl lisans eklendi.' : 'Reddedildi.', 'ok'); reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };
  const susp = async (ref, action) => {
    if (!confirm(action === 'on' ? `${ref}: gider pusulası yüklenmediği için lisans askıya alınsın mı?` : `${ref}: askı kaldırılsın mı?`)) return;
    try { await api('/api/admin/suspend', { method: 'POST', body: { ref, action } }); toast(action === 'on' ? 'Askıya alındı.' : 'Askı kaldırıldı.', 'ok'); reload(); }
    catch (err) { toast(err.message, 'bad'); }
  };
  const openDoc = async ref => {
    try {
      const j = await api('/api/admin/doc', { method: 'POST', body: { ref } });
      const blob = new Blob([Uint8Array.from(atob(j.data), c => c.charCodeAt(0))], { type: j.type });
      window.open(URL.createObjectURL(blob), '_blank');
    } catch (err) { toast(err.message, 'bad'); }
  };

  const renderRow = o => html`<tr key=${o.ref}>
    <td class="small">${new Date(o.notified || o.created).toLocaleString('tr-TR')}</td>
    <td><b>${o.org}</b></td>
    <td class="mono">${o.ref}</td>
    <td class="mono">${tl(o.net)}${o.payer === 'kurum' ? html`<div class="small mute">brüt ${tl(o.gross)}</div>` : ''}</td>
    <td class="small">${o.payerName}</td>
    <td><span class=${'badge ' + (OST[o.status]?.[1] || '')}>${OST[o.status]?.[0] || o.status}</span></td>
    <td>
      <div class="row" style="gap:5px">
        ${o.payer === 'kurum' && o.status !== 'reddedildi' && (o.docAt
          ? html`<button class="sm" onClick=${() => openDoc(o.ref)}>Belge</button>`
          : html`<span class=${'small ' + (late(o) ? 'bad' : 'mute')}>${late(o) ? 'Belge gecikti' : 'Belge yok'}</span>`)}
        ${(o.status === 'bekliyor' || o.status === 'bildirildi') && html`<button class="sm primary" onClick=${() => actOrder(o.ref, 'approve')}>Onayla</button><button class="sm danger" onClick=${() => actOrder(o.ref, 'reject')}>Reddet</button>`}
        ${late(o) && html`<button class="sm danger" onClick=${() => susp(o.ref, 'on')}>Askıya al</button>`}
        ${o.status === 'askida' && html`<button class="sm" onClick=${() => susp(o.ref, 'lift')}>Askıyı kaldır</button>`}
      </div>
    </td>
  </tr>`;

  const F = [
    ['seller', 'Satıcı Adı Soyadı'],
    ['email', 'E-posta'],
    ['contact', 'Telefon'],
    ['address', 'Açık Adres'],
    ['iban', 'IBAN'],
    ['iban_name', 'Hesap Sahibi Adı'],
    ['tckn', 'T.C. Kimlik No (gider pusulası)'],
  ];

  return html`<div class="card stack">
    <h3 style="margin:0">Ödemeler ${!st.iban && html`<span class="badge warn" style="margin-left:8px">IBAN girilmedi</span>`}</h3>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Tarih</th><th>Okul</th><th>Kod</th><th>Tutar</th><th>Ödeyen</th><th>Durum</th><th>İşlem</th></tr></thead>
        <tbody>${open.length ? open.map(renderRow) : html`<tr><td colspan="7" class="mute" style="text-align:center">Bekleyen ödeme yok.</td></tr>`}</tbody>
      </table>
    </div>
    ${past.length > 0 && html`<details><summary class="small" style="cursor:pointer">Geçmiş siparişler (${past.length})</summary>
      <div class="table-wrap" style="margin-top:8px"><table><tbody>${past.map(renderRow)}</tbody></table></div>
    </details>`}
    <details open=${!st.iban}>
      <summary class="small" style="cursor:pointer;font-weight:600">Satıcı ve Ödeme Bilgileri</summary>
      <form class="stack" style="margin-top:10px" onSubmit=${async e => {
        e.preventDefault();
        try { await api('/api/admin/settings', { method: 'POST', body: st }); toast('Ödeme bilgileri kaydedildi.', 'ok'); reload(); }
        catch (err) { toast(err.message, 'bad'); }
      }}>
        <div class="fields">
          ${F.map(([k, lbl]) => html`<label key=${k}>${lbl}<input value=${st[k] || ''} onInput=${e => setSt(x => ({ ...x, [k]: e.target.value }))} /></label>`)}
          <label>Gider pusulası yükleme süresi
            <select value=${st.doc_days || '40'} onChange=${e => setSt(x => ({ ...x, doc_days: e.target.value }))}>
              <option value="30">30 gün</option>
              <option value="40">40 gün</option>
              <option value="60">60 gün</option>
            </select>
          </label>
          <label>"Ödemeyi yaptım" sonrası geçici açılış
            <select value=${st.prov_days || '0'} onChange=${e => setSt(x => ({ ...x, prov_days: e.target.value }))}>
              ${['0', '1', '2', '3'].map(n => html`<option value=${n}>${n === '0' ? 'Yok' : n + ' gün'}</option>`)}
            </select>
          </label>
        </div>
        <div class="row end"><button class="primary">Kaydet</button></div>
      </form>
    </details>
  </div>`;
}

function AdminView({ toast }) {
  const [data, setData] = useState(null);
  const [qStr, setQStr] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      setData(await api('/api/admin/overview'));
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  const updateOrg = async (id, body, msg) => {
    try {
      await api(`/api/admin/orgs/${id}`, { method: 'PUT', body });
      toast(msg, 'ok');
      load();
    } catch (err) {
      toast(err.message, 'bad');
    }
  };

  if (!data) return html`<div class="card mute">Yükleniyor...</div>`;
  const orgs = (data.orgs || []).filter(o => {
    const st = o.license?.status || '';
    if (filter === 'active' && st !== 'active') return false;
    if (filter === 'trial' && st !== 'trial') return false;
    if (filter === 'opportunity' && st !== 'trial_over' && st !== 'expired') return false;
    if (filter === 'blocked' && st !== 'blocked') return false;
    if (!qStr) return true;
    return normTr(`${o.name} ${o.district || ''} ${o.owner || ''}`).includes(normTr(qStr));
  });

  const ST_LABEL = { active: ['Lisanslı', 'ok'], trial: ['Deneme', 'warn'], trial_over: ['Deneme Bitti', 'bad'], expired: ['Süresi Doldu', 'bad'], blocked: ['Askıda', 'bad'] };

  return html`<div class="stack">
    <div class="page-head">
      <div>
        <h1>Site Yönetimi</h1>
        <div class="sub">Ödeme onayları, IBAN/satıcı ayarları ve tüm okul hesaplarını buradan yönetin.</div>
      </div>
      <div class="page-actions">
        <button class="sm" onClick=${load} disabled=${loading}>${ic('refresh', 14)} ${loading ? 'Yükleniyor...' : 'Yenile'}</button>
      </div>
    </div>

    <div class="stats">
      <div class="stat"><b>${data.totals.orgs}</b><span>Toplam Okul</span></div>
      <div class="stat ok"><b>${data.totals.active}</b><span>Lisanslı</span></div>
      <div class="stat warn"><b>${data.totals.trial}</b><span>Denemede</span></div>
      <div class="stat bad"><b>${data.totals.opportunity}</b><span>Satış Fırsatı</span></div>
    </div>

    <${PayAdmin} orders=${data.orders} settings=${data.settings} reload=${load} toast=${toast} />

    <div class="card stack">
      <div class="row between">
        <h3 style="margin:0">Kurumlar (${orgs.length})</h3>
        <div class="row">
          <input class="grow" placeholder="Ara: okul, ilçe, e-posta" style="max-width:220px" value=${qStr} onInput=${e => setQStr(e.target.value)} />
          <select style="width:auto" value=${filter} onChange=${e => setFilter(e.target.value)}>
            <option value="">Tümü</option>
            <option value="active">Lisanslı</option>
            <option value="trial">Deneme</option>
            <option value="opportunity">Fırsat</option>
            <option value="blocked">Askıda</option>
          </select>
        </div>
      </div>
      <div class="table-wrap desk-only">
        <table>
          <thead><tr><th>Okul / E-posta</th><th>Öğretmen</th><th>Deneme</th><th>Durum</th><th>Bitiş</th><th>Hızlı İşlem</th></tr></thead>
          <tbody>
            ${orgs.length ? orgs.map(o => {
              const lic = o.license || {};
              const [lbl, cls] = ST_LABEL[lic.status] || [lic.status, ''];
              return html`<tr key=${o.id}>
                <td><b>${o.name}</b><div class="small mute">${[o.district, o.owner].filter(Boolean).join(' · ')}</div></td>
                <td class="mono">${o.teacher_count}</td>
                <td class="mono">${lic.trialUsed ?? 0}/${lic.trialLimit ?? 3}</td>
                <td><span class=${'badge ' + cls}>${lbl}</span></td>
                <td class="mono small">${lic.until ? new Date(lic.until).toLocaleDateString('tr-TR') : '—'}</td>
                <td>
                  <div class="row" style="gap:5px">
                    <button class="sm primary" onClick=${() => updateOrg(o.id, { plan: 'okul', months: 12 }, `${o.name}: +12 ay lisans eklendi.`)}>+12 ay</button>
                    <button class="sm" onClick=${() => updateOrg(o.id, { resetTrial: true }, `${o.name}: deneme hakkı sıfırlandı.`)}>Deneme 0</button>
                    <button class="sm danger" onClick=${() => updateOrg(o.id, { blocked: !o.blocked }, o.blocked ? `${o.name}: askı kaldırıldı.` : `${o.name}: askıya alındı.`)}>${o.blocked ? 'Aç' : 'Askıya al'}</button>
                  </div>
                </td>
              </tr>`;
            }) : html`<tr><td colspan="6" class="mute" style="text-align:center;padding:16px">Eşleşen kurum yok.</td></tr>`}
          </tbody>
        </table>
      </div>
      <div class="mob-only">
        ${orgs.length ? orgs.map(o => {
          const lic = o.license || {};
          const [lbl, cls] = ST_LABEL[lic.status] || [lic.status, ''];
          return html`<div key=${o.id} class="lesson-card">
            <div class="row between"><b>${o.name}</b><span class=${'badge ' + cls}>${lbl}</span></div>
            <div class="small mute">${[o.district, o.owner].filter(Boolean).join(' · ')}</div>
            <div class="small mono">Öğretmen: ${o.teacher_count} · Deneme: ${lic.trialUsed ?? 0}/${lic.trialLimit ?? 3}${lic.until ? ` · ${new Date(lic.until).toLocaleDateString('tr-TR')}` : ''}</div>
            <div class="row" style="gap:5px">
              <button class="sm primary" onClick=${() => updateOrg(o.id, { plan: 'okul', months: 12 }, `${o.name}: +12 ay lisans eklendi.`)}>+12 ay</button>
              <button class="sm" onClick=${() => updateOrg(o.id, { resetTrial: true }, `${o.name}: deneme hakkı sıfırlandı.`)}>Deneme 0</button>
              <button class="sm danger" onClick=${() => updateOrg(o.id, { blocked: !o.blocked }, o.blocked ? `${o.name}: askı kaldırıldı.` : `${o.name}: askıya alındı.`)}>${o.blocked ? 'Aç' : 'Askıya al'}</button>
            </div>
          </div>`;
        }) : html`<div class="small mute" style="text-align:center;padding:12px">Eşleşen kurum yok.</div>`}
      </div>
    </div>
  </div>`;
}

// --- APP ROOT ---
function App() {
  const [auth, setAuth] = useState({ loading: true, user: null, org: null, license: null });
  const [cfg, setCfg] = useState({ price: 400, kurumPrice: 360, stopaj: 0.17, trialLimit: 3, docDays: 40 });
  const [legalDoc, setLegalDoc] = useState(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [tab, setTab] = useState('daily');
  const [menuOpen, setMenuOpen] = useState(false);
  const [date, setDate] = useState(todayIso());
  const [schoolData, setSchoolData] = useState({ teachers: [], slots: [], duties: [], classNames: [], locations: [] });
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);

  const navTo = nextTab => {
    setTab(nextTab);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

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
    api('/api/config').then(setCfg).catch(() => {});
    api('/api/me')
      .then(async d => {
        setAuth({ loading: false, user: d.user, org: d.org, license: d.license || null });
        await loadSchool();
      })
      .catch(() => setAuth({ loading: false, user: null, org: null, license: null }));
  }, []);

  async function logout() {
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    setTok('');
    setAuth({ loading: false, user: null, org: null, license: null });
    setSchoolData({ teachers: [], slots: [], duties: [], classNames: [], locations: [] });
    setMenuOpen(false);
  }

  const lic = auth.license;
  const setLicense = next => { if (next) setAuth(a => ({ ...a, license: next })); };

  if (auth.loading) return html`<div class="wrap mute">Yükleniyor...</div>`;
  if (!auth.user) return html`<div>
    <${AuthScreen}
      cfg=${cfg}
      onAuth=${async d => { setAuth({ loading: false, user: d.user, org: d.org, license: d.license || null }); api('/api/config').then(setCfg).catch(() => {}); await loadSchool(); }}
      onOpenLegal=${setLegalDoc}
      toast=${toast}
    />
    <${LegalModal} doc=${legalDoc} cfg=${cfg} onClose=${() => setLegalDoc(null)} />
    ${toastMsg && html`<div class=${'toast ' + toastMsg.kind}>${toastMsg.msg}</div>`}
  </div>`;

  const bannerInfo = (() => {
    if (!lic) return null;
    if (lic.status === 'blocked') {
      return {
        cls: 'bad',
        msg: lic.docHold ? 'Lisansınız askıya alındı: gider pusulası örneği henüz yüklenmedi.' : 'Hesabınız askıya alındı.',
        cta: 'Lisans Sayfası',
      };
    }
    if (lic.status === 'trial_over') {
      return { cls: 'bad', msg: `Deneme sürümündeki ${lic.trialLimit} görevlendirme hakkınız tamamlandı. Kesintisiz devam etmek için lisansınızı etkinleştirin.`, cta: 'Lisans Sayfası' };
    }
    if (lic.status === 'expired') {
      return { cls: 'bad', msg: 'Lisans süreniz doldu. Kesintisiz devam etmek için lisansınızı yenileyebilirsiniz.', cta: 'Yenile' };
    }
    if (lic.docs > 0) {
      return { cls: 'warn', msg: 'Kurum ödemeniz için imzalı gider pusulası örneği henüz yüklenmedi.', cta: 'Belge Yükle' };
    }
    return null;
  })();

  const licPill = !lic ? null
    : lic.status === 'active'
      ? html`<span class="badge ok">Lisanslı</span>`
      : lic.status === 'trial'
        ? html`<span class="badge warn">Deneme ${lic.trialLeft}/${lic.trialLimit}</span>`
        : html`<span class="badge bad">Lisans Yok</span>`;

  const navBtn = (id, icon, title, sub, extra) => html`<button type="button" class=${tab === id ? 'on' : ''} onClick=${() => navTo(id)}>
    ${ic(icon, 18)}
    <span class="tx"><span>${title}</span>${sub && html`<small>${sub}</small>`}</span>
    ${extra}
  </button>`;

  return html`<div class=${'app-shell' + (menuOpen ? ' menu-open' : '')}>
    <div class="side-backdrop no-print" onClick=${() => setMenuOpen(false)}></div>
    <aside class="side no-print">
      <div class="side-brand">
        <span class="brand-mark">D</span>
        <div>
          <b>DersNöbet</b>
          <small>${auth.org?.name || 'Okul Yönetimi'}</small>
        </div>
      </div>

      <nav class="side-nav">
        <div class="side-section">Okul Yönetimi</div>
        ${navBtn('daily', 'clock', 'Günlük', formatDateTr(date).short)}
        ${navBtn('import', 'upload', 'Program & Nöbet', schoolData.teachers.length ? `${schoolData.teachers.length} öğretmen` : 'PDF yükleyin')}
        ${navBtn('reports', 'chart', 'Raporlar', 'Adalet, puantaj & Excel')}
        ${navBtn('settings', 'settings', 'Ayarlar', 'Okul, pano & yedek')}
        ${auth.user.super === 1 && html`<div class="side-section">Yönetim</div>`}
        ${auth.user.super === 1 && navBtn('admin', 'shield', 'Site Yönetimi', 'Ödemeler & okullar')}
      </nav>

      <div class="side-foot">
        <button type="button" class="side-lic" onClick=${() => navTo('license')}>
          ${licPill}
          <span class="small">${lic?.status === 'active' ? 'Detay' : 'Yükselt →'}</span>
        </button>
        <div class="side-user">
          <span>${auth.user.email}</span>
          <div class="row" style="gap:4px;flex-wrap:nowrap">
            <button type="button" class="side-logout" onClick=${() => setHelpOpen(true)} title="Nasıl Kullanılır?" aria-label="Nasıl Kullanılır?">${ic('help', 14)}</button>
            <button type="button" class="side-logout" onClick=${logout} title="Çıkış Yap" aria-label="Çıkış Yap">${ic('logout', 14)}</button>
          </div>
        </div>
      </div>
    </aside>

    <div class="main-col">
      <header class="mob-top no-print">
        <button type="button" class="icon ghost" aria-label="Menüyü aç" onClick=${() => setMenuOpen(true)}>${ic('menu', 21)}</button>
        <span class="brand-mark" style="width:28px;height:28px;font-size:.92rem">D</span>
        <div class="brand-title">
          <b>DersNöbet</b>
          <small>${auth.org?.name || ''}</small>
        </div>
        <button type="button" class="icon ghost" aria-label="Nasıl Kullanılır?" onClick=${() => setHelpOpen(true)}>${ic('help', 19)}</button>
        <button type="button" class="ghost sm" style="padding:2px" onClick=${() => navTo('license')}>${licPill}</button>
      </header>

      ${bannerInfo && tab !== 'license' && html`<div class=${'lic-banner no-print ' + bannerInfo.cls}>
        <span>${bannerInfo.msg}</span>
        <button class="sm primary" onClick=${() => navTo('license')}>${bannerInfo.cta}</button>
      </div>`}

      <main class="wrap">
        ${tab === 'daily' && html`<${DailyView}
          date=${date}
          setDate=${setDate}
          teachers=${schoolData.teachers}
          periodsPerDay=${auth.org?.settings?.periodsPerDay || 8}
          license=${lic}
          onNeedSchoolData=${loadSchool}
          onGoImport=${() => navTo('import')}
          onGoLicense=${() => navTo('license')}
          onLicenseChange=${setLicense}
          toast=${toast}
        />`}
        ${tab === 'import' && html`<${ImportView}
          schoolData=${schoolData}
          reloadSchoolData=${loadSchool}
          onGoDaily=${d => { setDate(d); navTo('daily'); }}
          toast=${toast}
        />`}
        ${tab === 'reports' && html`<${ReportsView} toast=${toast} />`}
        ${tab === 'settings' && html`<${SettingsView}
          org=${auth.org}
          user=${auth.user}
          onOrgUpdated=${async org => { setAuth(a => ({ ...a, org })); await loadSchool(); }}
          toast=${toast}
        />`}
        ${tab === 'license' && html`<${LicenseView}
          license=${lic}
          cfg=${cfg}
          orgName=${auth.org?.name || ''}
          isSuper=${auth.user.super === 1}
          onGoAdmin=${() => navTo('admin')}
          onLicenseChange=${setLicense}
          onOpenLegal=${setLegalDoc}
          toast=${toast}
        />`}
        ${tab === 'admin' && auth.user.super === 1 && html`<${AdminView} toast=${toast} />`}
      </main>
    </div>

    <nav class="tabbar no-print" aria-label="Ana menü">
      <button type="button" class=${tab === 'daily' ? 'on' : ''} onClick=${() => navTo('daily')}>${ic('clock', 19)}<span>Günlük</span></button>
      <button type="button" class=${tab === 'import' ? 'on' : ''} onClick=${() => navTo('import')}>${ic('upload', 19)}<span>Program</span></button>
      <button type="button" class=${tab === 'reports' ? 'on' : ''} onClick=${() => navTo('reports')}>${ic('chart', 19)}<span>Rapor</span></button>
      <button type="button" class=${tab === 'settings' ? 'on' : ''} onClick=${() => navTo('settings')}>${ic('settings', 19)}<span>Ayarlar</span></button>
    </nav>

    <${LegalModal} doc=${legalDoc} cfg=${cfg} onClose=${() => setLegalDoc(null)} />
    ${helpOpen && html`<${HelpModal}
      cfg=${cfg}
      onClose=${() => setHelpOpen(false)}
      onGoImport=${() => navTo('import')}
      onGoLicense=${() => navTo('license')}
    />`}
    ${toastMsg && html`<div class=${'toast ' + toastMsg.kind}>${toastMsg.msg}</div>`}
  </div>`;
}

render(
  (() => {
    const pano = new URLSearchParams(location.search).get('pano');
    return pano ? html`<${BoardView} token=${pano} />` : html`<${App} />`;
  })(),
  document.getElementById('app')
);
