// PDF İnceleme Stüdyosu + Paylaşılan Hücre Düzenleme Modalları
import { html, useState, useEffect, useMemo, useRef } from './vendor/preact-htm.js';
import { DAY_NAMES, DEFAULT_BELL_SCHEDULE, normTr, cleanName } from './core.js';

const BRANCH_OPTIONS = [
  'Matematik', 'Türk Dili ve Edebiyatı', 'Fizik', 'Kimya', 'Biyoloji',
  'İngilizce', 'Almanca', 'Din Kültürü', 'Tarih', 'Coğrafya', 'Felsefe',
  'Beden Eğitimi', 'Görsel Sanatlar / Müzik', 'Beden / Görsel / Müzik',
  'Bilişim Teknolojileri', 'Seçmeli / Sosyal', 'Rehberlik', 'Diğer',
];

function normBellRows(list, fallback, count = 8) {
  const src = Array.isArray(list) ? list : [];
  const base = Array.isArray(fallback) ? fallback : [];
  return Array.from({ length: count }, (_, i) => {
    const p = i + 1;
    const f = src.find(x => +x.period === p) || base.find(x => +x.period === p);
    return { period: p, start: f?.start || '', end: f?.end || '' };
  });
}

// --- Paylaşılan Ders Hücresi Düzenleme Modalı ---
export function SlotEditModal({ title, slot, onSave, onDelete, onClose }) {
  const [className, setClassName] = useState(slot?.class_name || '');
  const [subjectCode, setSubjectCode] = useState(slot?.subject_code || '');
  const [subjectName, setSubjectName] = useState(slot?.subject_name || '');

  function submit(e) {
    e.preventDefault();
    const cls = cleanName(className).replace(/\s+/g, '').toLocaleUpperCase('tr-TR');
    const code = cleanName(subjectCode);
    if (!cls) {
      if (onDelete) onDelete();
      return;
    }
    onSave({ class_name: cls, subject_code: code, subject_name: cleanName(subjectName), confidence: 'high' });
  }

  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <form class="card modal stack" onSubmit=${submit}>
      <div class="row between">
        <h3 style="margin:0">${title}</h3>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>
      ${slot?.rawText && html`<div class="notice ${slot.confidence === 'low' ? 'bad' : (slot.confidence === 'medium' ? 'warn' : '')}" style="border-color:var(--line)">
        <div class="small" style="font-weight:700">PDF'ten Okunan Ham Metin:</div>
        <div class="mono small" style="margin-top:2px">${slot.rawText}</div>
      </div>`}
      <div class="fields">
        <label>Sınıf (ör. 10/A)<input value=${className} onInput=${e => setClassName(e.target.value)} placeholder="9/A" autofocus /></label>
        <label>Ders Kodu<input value=${subjectCode} onInput=${e => setSubjectCode(e.target.value)} placeholder="MAT, TDE, BGM..." /></label>
      </div>
      <label>Ders Adı (isteğe bağlı)<input value=${subjectName} onInput=${e => setSubjectName(e.target.value)} placeholder="Matematik" /></label>
      <div class="row between">
        <div>
          ${slot && onDelete && html`<button type="button" class="danger" onClick=${onDelete}>Hücreyi Temizle</button>`}
        </div>
        <div class="row">
          <button type="button" onClick=${onClose}>Vazgeç</button>
          <button class="primary">${slot?.confidence !== 'high' && slot?.rawText ? 'Kaydet & Onayla' : 'Kaydet'}</button>
        </div>
      </div>
    </form>
  </div>`;
}

// --- Paylaşılan Nöbet Hücresi Düzenleme Modalı ---
export function DutyCellModal({ title, teachers, entries, TeacherPicker, onSave, onClose }) {
  // entries: [{ id?, teacher_name, raw_name?, matched? }]
  const [list, setList] = useState(() => (entries || []).map(e => ({ ...e })));
  const [pickVal, setPickVal] = useState('');

  const addPicked = name => {
    const t = teachers.find(x => String(x.id) === String(name) || x.name === name);
    if (!t) return;
    if (list.some(item => normTr(item.teacher_name) === normTr(t.name))) {
      setPickVal('');
      return;
    }
    setList(prev => [...prev, { teacher_name: t.name, raw_name: t.name, matched: true, confidence: 'high' }]);
    setPickVal('');
  };

  const replaceEntry = (idx, tId) => {
    const t = teachers.find(x => String(x.id) === String(tId));
    if (!t) return;
    setList(prev => prev.map((it, i) => i === idx ? { ...it, teacher_name: t.name, matched: true, confidence: 'high' } : it));
  };

  const removeEntry = idx => setList(prev => prev.filter((_, i) => i !== idx));

  return html`<div class="modal-backdrop" onClick=${e => { if (e.target === e.currentTarget) onClose(); }}>
    <div class="card modal stack">
      <div class="row between">
        <h3 style="margin:0">${title}</h3>
        <button type="button" class="sm" onClick=${onClose}>Kapat</button>
      </div>
      <div class="stack">
        ${list.length ? list.map((it, idx) => html`<div class="row between" key=${idx} style="padding:8px;border:1px solid var(--line);border-radius:8px;background:${it.matched === false ? 'var(--bad2)' : 'var(--card2)'}">
          <div class="grow">
            ${it.matched === false
              ? html`<div class="small bad"><b>Eşleşmedi:</b> "${it.raw_name || it.teacher_name}" — aşağıdan doğru kişiyi seçin</div>`
              : html`<b>${it.teacher_name}</b>`}
          </div>
          ${it.matched === false && html`<div class="grow">
            <${TeacherPicker} teachers=${teachers} value="" onChange=${v => replaceEntry(idx, v)} placeholder="Öğretmen seç..." />
          </div>`}
          <button type="button" class="sm danger" onClick=${() => removeEntry(idx)}>Kaldır</button>
        </div>`) : html`<div class="small mute">Bu hücrede nöbetçi öğretmen yok.</div>`}
      </div>
      <div class="stack" style="border-top:1px solid var(--line);padding-top:10px">
        <label>Nöbetçi Öğretmen Ekle
          <${TeacherPicker} teachers=${teachers} value=${pickVal} onChange=${v => { if (v) addPicked(v); }} placeholder="Eklemek için öğretmen yazın..." />
        </label>
      </div>
      <div class="row end">
        <button type="button" onClick=${onClose}>Vazgeç</button>
        <button type="button" class="primary" onClick=${() => onSave(list)}>Kaydet</button>
      </div>
    </div>
  </div>`;
}

// --- PDF İnceleme & Düzeltme Sorunu Kartı ---
function IssueCard({ issue, draft, TeacherPicker, onFixDuty, onAddDutyTeacher, onDeleteDuty, onFixSlot, onDeleteSlot, onMergeTeachers, onResolveCross, onDismiss, onJump }) {
  const [slotCls, setSlotCls] = useState('');
  const [slotCode, setSlotCode] = useState('');
  const [slotName, setSlotName] = useState('');
  const targetSlot = issue.target?.slotId ? draft.slots.find(s => s.id === issue.target.slotId) : null;

  useEffect(() => {
    if (targetSlot) {
      setSlotCls(targetSlot.class_name || '');
      setSlotCode(targetSlot.subject_code || '');
      setSlotName(targetSlot.subject_name || '');
    }
  }, [targetSlot?.id, targetSlot?.class_name, targetSlot?.subject_code]);

  const cls = issue.resolved ? 'issue-card resolved' : `issue-card ${issue.severity}`;

  return html`<div class=${cls}>
    <div class="row between" style="align-items:flex-start">
      <div class="grow">
        <div class="row" style="gap:6px;margin-bottom:3px">
          <span class=${'badge ' + (issue.resolved ? 'ok' : (issue.severity === 'error' ? 'bad' : 'warn'))}>
            ${issue.resolved ? 'Onaylandı' : (issue.severity === 'error' ? 'Düzeltilmeli' : 'Kontrol Et')}
          </span>
          <b style="font-size:.9rem">${issue.title}</b>
        </div>
        <div class="small mute">${issue.detail}</div>
        ${issue.rawText && html`<div class="mono small" style="margin-top:4px;background:var(--card2);padding:4px 8px;border-radius:6px">Ham: ${issue.rawText}</div>`}
      </div>
      ${!issue.resolved && !['unmatched_duty', 'ambiguous_match', 'uncertain_cell'].includes(issue.type) && html`
        <button type="button" class="sm" onClick=${() => onDismiss(issue.id)}>Onayla</button>
      `}
    </div>

    ${!issue.resolved && (issue.type === 'unmatched_duty' || issue.type === 'ambiguous_match') && html`<div class="stack" style="margin-top:10px;gap:8px">
      ${issue.suggestions?.length > 0 && html`<div class="row">
        <span class="small mute">Öneriler:</span>
        ${issue.suggestions.map(sName => html`<button type="button" class="sm primary" onClick=${() => onFixDuty(issue.target.dutyId, sName)}>${sName}</button>`)}
      </div>`}
      <div class="row" style="align-items:flex-end">
        <div class="grow" style="max-width:300px">
          <${TeacherPicker}
            teachers=${draft.teachers.map((t, i) => ({ ...t, id: t.id || String(i) }))}
            value=""
            onChange=${val => {
              const t = draft.teachers.find((x, i) => String(x.id || i) === String(val));
              if (t) onFixDuty(issue.target.dutyId, t.name);
            }}
            placeholder="Listeden başka öğretmen seç..."
          />
        </div>
        <button type="button" class="sm dark" onClick=${() => onAddDutyTeacher(issue.target.dutyId)}>Yeni Öğretmen Olarak Ekle</button>
        <button type="button" class="sm danger" onClick=${() => onDeleteDuty(issue.target.dutyId)}>Nöbeti Kaldır</button>
      </div>
    </div>`}

    ${!issue.resolved && issue.type === 'uncertain_cell' && targetSlot && html`<div class="row" style="margin-top:10px;align-items:flex-end">
      <label class="grow">Sınıf<input value=${slotCls} onInput=${e => setSlotCls(e.target.value)} placeholder="10/A" /></label>
      <label class="grow">Ders Kodu<input value=${slotCode} onInput=${e => setSlotCode(e.target.value)} placeholder="MAT" /></label>
      <label class="grow">Ders Adı<input value=${slotName} onInput=${e => setSlotName(e.target.value)} placeholder="İsteğe bağlı" /></label>
      <button type="button" class="sm primary" onClick=${() => onFixSlot(targetSlot.id, { class_name: cleanName(slotCls).replace(/\s+/g, '').toLocaleUpperCase('tr-TR'), subject_code: cleanName(slotCode), subject_name: cleanName(slotName), confidence: 'high' })}>Kaydet & Onayla</button>
      <button type="button" class="sm danger" onClick=${() => onDeleteSlot(targetSlot.id)}>Hücreyi Sil</button>
    </div>`}

    ${!issue.resolved && issue.type === 'duplicate_teacher' && issue.pair && html`<div class="row" style="margin-top:10px">
      <button type="button" class="sm primary" onClick=${() => onMergeTeachers(issue.pair[0], issue.pair[1])}>"${issue.pair[0]}" altında birleştir</button>
      <button type="button" class="sm dark" onClick=${() => onMergeTeachers(issue.pair[1], issue.pair[0])}>"${issue.pair[1]}" altında birleştir</button>
    </div>`}

    ${!issue.resolved && issue.type === 'cross_check_conflict' && html`<div class="row" style="margin-top:10px">
      <button type="button" class="sm primary" onClick=${() => onResolveCross(issue, 'teacher')}>Öğretmen PDF'ini Tut (${issue.teacherSide?.teacher_name})</button>
      <button type="button" class="sm dark" onClick=${() => onResolveCross(issue, 'class')}>Sınıf PDF'ini Tut (${issue.classSide?.teacher_name})</button>
    </div>`}

    ${!issue.resolved && ['hour_mismatch', 'missing_branch', 'missing_meta', 'missing_bell', 'unreadable_page', 'uncertain_duty'].includes(issue.type) && html`<div class="row" style="margin-top:8px">
      <button type="button" class="sm" onClick=${() => onJump(issue.target)}>İlgili Sekmede Düzenle →</button>
    </div>`}
  </div>`;
}

// --- ANA PDF İNCELEME STÜDYOSU ---
export function ImportReviewStudio({ draft, setDraft, initialIssues, onValidateDraft, mode, setMode, busy, onSave, TeacherPicker, toast }) {
  const [studioTab, setStudioTab] = useState('issues');
  const [tQuery, setTQuery] = useState('');
  const [tOnlyWarn, setTOnlyWarn] = useState(false);
  const [newTName, setNewTName] = useState('');
  const [newTBranch, setNewTBranch] = useState('');
  const [schedView, setSchedView] = useState('teacher');
  const [selTeacherName, setSelTeacherName] = useState('');
  const [selClassName, setSelClassName] = useState('');
  const [slotModal, setSlotModal] = useState(null);
  const [dutyModal, setDutyModal] = useState(null);
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [versionName, setVersionName] = useState('');
  const [newLocName, setNewLocName] = useState('');

  const [issues, setIssues] = useState(initialIssues || []);
  const reqSeq = useRef(0);
  const syncedDraftRef = useRef(draft);

  useEffect(() => {
    if (Array.isArray(initialIssues)) {
      setIssues(initialIssues);
      syncedDraftRef.current = draft;
    }
  }, [initialIssues]);

  useEffect(() => {
    if (!onValidateDraft || draft === syncedDraftRef.current) return;
    const seq = ++reqSeq.current;
    const timer = setTimeout(() => {
      onValidateDraft(draft)
        .then(next => {
          if (reqSeq.current === seq && Array.isArray(next)) setIssues(next);
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [draft]);
  const openErrors = useMemo(() => issues.filter(i => !i.resolved && i.severity === 'error'), [issues]);
  const openWarns = useMemo(() => issues.filter(i => !i.resolved && i.severity === 'warn'), [issues]);
  const classNames = useMemo(() => [...new Set(draft.slots.map(s => s.class_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr', { numeric: true })), [draft.slots]);
  const warnedTeachers = useMemo(() => {
    const s = new Set();
    for (const i of issues) {
      if (!i.resolved && i.target?.teacherName) s.add(i.target.teacherName);
    }
    return s;
  }, [issues]);

  const activeTeacherName = selTeacherName && draft.teachers.some(t => t.name === selTeacherName)
    ? selTeacherName
    : (draft.teachers.find(t => warnedTeachers.has(t.name))?.name || draft.teachers[0]?.name || '');
  const activeClassName = selClassName && classNames.includes(selClassName)
    ? selClassName
    : (classNames[0] || '');

  const periodCount = useMemo(() => {
    const maxSlot = draft.slots.reduce((m, s) => Math.max(m, +s.period || 0), 0);
    return Math.max(6, Math.min(12, Math.max(+draft.periodsPerDay || 8, maxSlot)));
  }, [draft.slots, draft.periodsPerDay]);
  const periodList = useMemo(() => Array.from({ length: periodCount }, (_, i) => i + 1), [periodCount]);
  const bellMonThu = normBellRows(draft.bellSchedule?.mon_thu, DEFAULT_BELL_SCHEDULE.mon_thu, periodCount);
  const bellFri = normBellRows(draft.bellSchedule?.fri, DEFAULT_BELL_SCHEDULE.fri, periodCount);

  const updateDraft = fn => setDraft(prev => {
    const next = fn(prev);
    return next;
  });

  // --- Issue & Data Mutation Handlers ---
  const dismissIssue = id => updateDraft(d => ({ ...d, dismissedIssueIds: [...new Set([...(d.dismissedIssueIds || []), id])] }));

  const fixDuty = (dutyId, teacherName) => updateDraft(d => ({
    ...d,
    duties: d.duties.map(du => du.id === dutyId ? { ...du, teacher_name: teacherName, matched: true, ambiguous: false, confidence: 'high' } : du),
  }));

  const addDutyTeacher = dutyId => updateDraft(d => {
    const du = d.duties.find(x => x.id === dutyId);
    if (!du) return d;
    const name = cleanName(du.raw_name);
    if (!name) return d;
    const exists = d.teachers.some(t => normTr(t.name) === normTr(name));
    const teachers = exists ? d.teachers : [...d.teachers, { id: `t_add_${Date.now()}`, name, branch: '', homeroom: '', club: '', short_code: '', exclude_auto: false, weeklyHours: 0, expectedHours: null }].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    return {
      ...d,
      teachers,
      duties: d.duties.map(x => x.id === dutyId ? { ...x, teacher_name: name, matched: true, ambiguous: false, confidence: 'high' } : x),
    };
  });

  const deleteDuty = dutyId => updateDraft(d => ({ ...d, duties: d.duties.filter(du => du.id !== dutyId) }));

  const fixSlot = (slotId, patch) => {
    if (!patch.class_name) return toast('Sınıf adı boş olamaz.', 'bad');
    updateDraft(d => ({
      ...d,
      slots: d.slots.map(sl => sl.id === slotId ? { ...sl, ...patch, confidence: 'high' } : sl),
    }));
    toast('Ders hücresi güncellendi.', 'ok');
  };

  const deleteSlot = slotId => updateDraft(d => ({ ...d, slots: d.slots.filter(sl => sl.id !== slotId) }));

  const renameTeacher = (oldName, newNameRaw) => {
    const newName = cleanName(newNameRaw);
    if (!newName || oldName === newName) return;
    updateDraft(d => ({
      ...d,
      teachers: d.teachers.map(t => t.name === oldName ? { ...t, name: newName } : t),
      slots: d.slots.map(sl => sl.teacher_name === oldName ? { ...sl, teacher_name: newName } : sl),
      duties: d.duties.map(du => du.teacher_name === oldName ? { ...du, teacher_name: newName } : du),
    }));
    if (selTeacherName === oldName) setSelTeacherName(newName);
  };

  const updateTeacherField = (tName, field, val) => updateDraft(d => ({
    ...d,
    teachers: d.teachers.map(t => t.name === tName ? { ...t, [field]: val } : t),
  }));

  const mergeTeachers = (keepName, dropName) => {
    if (keepName === dropName) return;
    updateDraft(d => {
      const slots = d.slots.map(sl => sl.teacher_name === dropName ? { ...sl, teacher_name: keepName } : sl);
      const duties = d.duties.map(du => du.teacher_name === dropName ? { ...du, teacher_name: keepName } : du);
      const seenDuty = new Set();
      const uniqDuties = duties.filter(du => {
        if (!du.teacher_name) return true;
        const k = `${du.teacher_name}|${du.day}|${normTr(du.location)}`;
        if (seenDuty.has(k)) return false;
        seenDuty.add(k);
        return true;
      });
      return {
        ...d,
        teachers: d.teachers.filter(t => t.name !== dropName),
        slots,
        duties: uniqDuties,
      };
    });
    toast(`"${dropName}" → "${keepName}" altında birleştirildi.`, 'ok');
  };

  const deleteTeacher = tName => {
    if (!confirm(`${tName} ve bağlı ders/nöbet kayıtları taslaktan silinsin mi?`)) return;
    updateDraft(d => ({
      ...d,
      teachers: d.teachers.filter(t => t.name !== tName),
      slots: d.slots.filter(sl => sl.teacher_name !== tName),
      duties: d.duties.filter(du => du.teacher_name !== tName),
    }));
  };

  const addDraftTeacher = e => {
    e.preventDefault();
    const name = cleanName(newTName);
    if (!name) return;
    if (draft.teachers.some(t => normTr(t.name) === normTr(name))) return toast('Bu öğretmen zaten listede.', 'bad');
    updateDraft(d => ({
      ...d,
      teachers: [...d.teachers, { id: `t_new_${Date.now()}`, name, branch: cleanName(newTBranch), homeroom: '', club: '', short_code: '', exclude_auto: false, weeklyHours: 0, expectedHours: null }].sort((a, b) => a.name.localeCompare(b.name, 'tr')),
    }));
    setNewTName('');
    setNewTBranch('');
  };

  const resolveCross = (issue, choice) => {
    updateDraft(d => {
      let slots = [...d.slots];
      if (choice === 'class' && issue.classSide) {
        if (issue.teacherSide?.slotId) slots = slots.filter(s => s.id !== issue.teacherSide.slotId);
        slots.push({
          id: `sl_xc_${Date.now()}`,
          teacher_name: issue.classSide.teacher_name,
          day: issue.classSide.day,
          period: issue.classSide.period,
          class_name: issue.classSide.class_name,
          subject_code: issue.classSide.subject_code,
          subject_name: issue.classSide.subject_name || '',
          confidence: 'high',
          source: 'class',
        });
      }
      return {
        ...d,
        slots,
        rawIssues: (d.rawIssues || []).filter(ri => ri.id !== issue.id),
        dismissedIssueIds: [...new Set([...(d.dismissedIssueIds || []), issue.id])],
      };
    });
    toast('Çelişki çözüldü.', 'ok');
  };

  const jumpToTarget = target => {
    if (!target) return;
    if (target.teacherName) setSelTeacherName(target.teacherName);
    if (target.className) { setSelClassName(target.className); setSchedView('class'); }
    if (target.tab) setStudioTab(target.tab);
  };

  const setBell = (group, idx, field, val) => updateDraft(d => {
    const base = group === 'mon_thu' ? bellMonThu : bellFri;
    const next = base.map((b, i) => i === idx ? { ...b, [field]: val } : b);
    return {
      ...d,
      bellSchedule: {
        mon_thu: group === 'mon_thu' ? next : bellMonThu,
        fri: group === 'fri' ? next : bellFri,
      },
    };
  });

  const addLocation = e => {
    e.preventDefault();
    const loc = cleanName(newLocName).toLocaleUpperCase('tr-TR');
    if (!loc || draft.locations.includes(loc)) return;
    updateDraft(d => ({ ...d, locations: [...d.locations, loc] }));
    setNewLocName('');
  };

  const renameLocation = oldLoc => {
    const inp = prompt('Yeni nöbet yeri adı:', oldLoc);
    if (!inp) return;
    const nextLoc = cleanName(inp).toLocaleUpperCase('tr-TR');
    if (!nextLoc || nextLoc === oldLoc) return;
    updateDraft(d => ({
      ...d,
      locations: d.locations.map(l => l === oldLoc ? nextLoc : l),
      duties: d.duties.map(du => du.location === oldLoc ? { ...du, location: nextLoc } : du),
    }));
  };

  const removeLocation = loc => {
    if (!confirm(`"${loc}" sütunu ve altındaki nöbet kayıtları silinsin mi?`)) return;
    updateDraft(d => ({
      ...d,
      locations: d.locations.filter(l => l !== loc),
      duties: d.duties.filter(du => du.location !== loc),
    }));
  };

  const filteredTeachers = useMemo(() => {
    const q = normTr(tQuery);
    return draft.teachers.filter(t => {
      if (tOnlyWarn && !warnedTeachers.has(t.name)) return false;
      if (!q) return true;
      return normTr(t.name).includes(q) || normTr(t.branch || '').includes(q);
    });
  }, [draft.teachers, tQuery, tOnlyWarn, warnedTeachers]);

  const handleSaveClick = () => {
    if (openErrors.length > 0) {
      if (!confirm(`${openErrors.length} adet düzeltilmemiş hata / eşleşmeyen kayıt var.\n\nEşleşmeyen nöbetler ve sınıfı boş hücreler atlanarak kaydedilsin mi?`)) return;
    }
    const cleanSlots = draft.slots.filter(s => s.class_name && s.teacher_name);
    const cleanDuties = draft.duties.filter(du => du.matched !== false && du.teacher_name);
    onSave({
      ...draft,
      slots: cleanSlots,
      duties: cleanDuties,
      ...(effectiveFrom ? { effective_from: effectiveFrom } : {}),
      ...(versionName.trim() ? { version_name: versionName.trim() } : {}),
    });
  };

  const sortedTeacherOptions = useMemo(() => {
    return [...draft.teachers].sort((a, b) => {
      const aw = warnedTeachers.has(a.name) ? 0 : 1;
      const bw = warnedTeachers.has(b.name) ? 0 : 1;
      return aw - bw || a.name.localeCompare(b.name, 'tr');
    });
  }, [draft.teachers, warnedTeachers]);

  return html`<div class="card tight stack" style="background:var(--card2)">
    <div class="stats s6">
      <div class="stat"><b>${draft.teachers.length}</b><span>Öğretmen</span></div>
      <div class="stat"><b>${classNames.length}</b><span>Sınıf</span></div>
      <div class="stat"><b>${draft.slots.filter(s => s.class_name).length}</b><span>Ders Hücresi</span></div>
      <div class="stat"><b>${draft.duties.filter(du => du.matched !== false && du.teacher_name).length}</b><span>Nöbet Kaydı</span></div>
      <div class=${'stat ' + (openErrors.length ? 'bad' : 'ok')}><b>${openErrors.length}</b><span>Düzeltilmeli (Hata)</span></div>
      <div class=${'stat ' + (openWarns.length ? 'warn' : '')}><b>${openWarns.length}</b><span>Kontrol / Uyarı</span></div>
    </div>

    <div class="tabs-sub" style="margin-bottom:0">
      <button type="button" class=${studioTab === 'issues' ? 'on' : ''} onClick=${() => setStudioTab('issues')}>
        Kontrol Gerektirenler ${openErrors.length + openWarns.length > 0 ? html`<span class=${'badge ' + (openErrors.length ? 'bad' : 'warn')} style="margin-left:4px">${openErrors.length + openWarns.length}</span>` : '✓'}
      </button>
      <button type="button" class=${studioTab === 'meta' ? 'on' : ''} onClick=${() => setStudioTab('meta')}>Okul & Zil Saatleri</button>
      <button type="button" class=${studioTab === 'teachers' ? 'on' : ''} onClick=${() => setStudioTab('teachers')}>Öğretmenler (${draft.teachers.length})</button>
      <button type="button" class=${studioTab === 'schedule' ? 'on' : ''} onClick=${() => setStudioTab('schedule')}>Ders Programı</button>
      <button type="button" class=${studioTab === 'duties' ? 'on' : ''} onClick=${() => setStudioTab('duties')}>Nöbet Çizelgesi</button>
    </div>

    ${studioTab === 'issues' && html`<div class="stack">
      ${issues.filter(i => !i.resolved).length === 0
        ? html`<div class="notice ok">Tüm kontroller temiz! Hiçbir okunamayan veya eşleşmeyen kayıt kalmadı. Sisteme kaydedebilirsiniz.</div>`
        : issues.filter(i => !i.resolved).sort((a, b) => (a.severity === 'error' ? 0 : 1) - (b.severity === 'error' ? 0 : 1)).map(iss => html`
            <${IssueCard}
              key=${iss.id}
              issue=${iss}
              draft=${draft}
              TeacherPicker=${TeacherPicker}
              onFixDuty=${fixDuty}
              onAddDutyTeacher=${addDutyTeacher}
              onDeleteDuty=${deleteDuty}
              onFixSlot=${fixSlot}
              onDeleteSlot=${deleteSlot}
              onMergeTeachers=${mergeTeachers}
              onResolveCross=${resolveCross}
              onDismiss=${dismissIssue}
              onJump=${jumpToTarget}
            />
          `)}
      ${issues.filter(i => i.resolved).length > 0 && html`<details class="small mute">
        <summary>Onaylanan / Çözülen Uyarılar (${issues.filter(i => i.resolved).length})</summary>
        <div class="stack" style="margin-top:8px">
          ${issues.filter(i => i.resolved).map(iss => html`<div key=${iss.id} class="row between" style="padding:4px 8px;border:1px solid var(--line);border-radius:6px">
            <span>✓ ${iss.title}</span>
            <button type="button" class="sm" onClick=${() => updateDraft(d => ({ ...d, dismissedIssueIds: (d.dismissedIssueIds || []).filter(x => x !== iss.id) }))}>Geri Al</button>
          </div>`)}
        </div>
      </details>`}
    </div>`}

    ${studioTab === 'meta' && html`<div class="card stack">
      <div class="fields">
        <label>Okul Adı<input value=${draft.meta.schoolName || ''} onInput=${e => updateDraft(d => ({ ...d, meta: { ...d.meta, schoolName: e.target.value } }))} /></label>
        <label>İlçe / Kaymakamlık<input value=${draft.meta.district || ''} onInput=${e => updateDraft(d => ({ ...d, meta: { ...d.meta, district: e.target.value } }))} /></label>
        <label>Okul Müdürü<input value=${draft.meta.principal || ''} onInput=${e => updateDraft(d => ({ ...d, meta: { ...d.meta, principal: e.target.value } }))} /></label>
        <label>Başlangıç Tarihi<input value=${draft.meta.startDate || ''} onInput=${e => updateDraft(d => ({ ...d, meta: { ...d.meta, startDate: e.target.value } }))} placeholder="04/12/2026" /></label>
      </div>
      <div class="bell-grid">
        <div>
          <div class="small mute" style="font-weight:700;margin-bottom:6px">Pazartesi – Perşembe Zil Saatleri</div>
          <table class="bell-table">
            <thead><tr><th>Ders</th><th>Başlangıç</th><th>Bitiş</th></tr></thead>
            <tbody>${bellMonThu.map((b, i) => html`<tr key=${b.period}>
              <td class="mono"><b>${b.period}.</b></td>
              <td><input class="mono" value=${b.start} onInput=${e => setBell('mon_thu', i, 'start', e.target.value)} /></td>
              <td><input class="mono" value=${b.end} onInput=${e => setBell('mon_thu', i, 'end', e.target.value)} /></td>
            </tr>`)}</tbody>
          </table>
        </div>
        <div>
          <div class="small mute" style="font-weight:700;margin-bottom:6px">Cuma Zil Saatleri</div>
          <table class="bell-table">
            <thead><tr><th>Ders</th><th>Başlangıç</th><th>Bitiş</th></tr></thead>
            <tbody>${bellFri.map((b, i) => html`<tr key=${b.period}>
              <td class="mono"><b>${b.period}.</b></td>
              <td><input class="mono" value=${b.start} onInput=${e => setBell('fri', i, 'start', e.target.value)} /></td>
              <td><input class="mono" value=${b.end} onInput=${e => setBell('fri', i, 'end', e.target.value)} /></td>
            </tr>`)}</tbody>
          </table>
        </div>
      </div>
    </div>`}

    ${studioTab === 'teachers' && html`<div class="card stack">
      <div class="row between">
        <div class="row grow">
          <input style="max-width:240px" placeholder="Öğretmen veya branş ara..." value=${tQuery} onInput=${e => setTQuery(e.target.value)} />
          <label class="chk"><input type="checkbox" checked=${tOnlyWarn} onChange=${e => setTOnlyWarn(e.target.checked)} /> Sadece uyarılı olanlar</label>
        </div>
        <form class="row" onSubmit=${addDraftTeacher}>
          <input class="grow" placeholder="Yeni öğretmen adı" value=${newTName} onInput=${e => setNewTName(e.target.value)} />
          <input class="grow" placeholder="Branş" value=${newTBranch} onInput=${e => setNewTBranch(e.target.value)} />
          <button class="sm primary">+ Ekle</button>
        </form>
      </div>
      <div class="table-wrap desk-only">
        <table>
          <thead><tr><th style="min-width:190px">Ad Soyad</th><th style="min-width:155px">Branş</th><th>Sınıf Ögr.</th><th>Kısaltma</th><th>Saat</th><th>Hariç</th><th></th></tr></thead>
          <tbody>
            ${filteredTeachers.map(t => {
              const cnt = draft.slots.filter(s => s.teacher_name === t.name && s.class_name).length;
              const mismatch = t.expectedHours != null && t.expectedHours !== cnt;
              return html`<tr key=${t.id || t.name} class=${warnedTeachers.has(t.name) ? 'row-warn' : ''}>
                <td><input value=${t.name} onBlur=${e => renameTeacher(t.name, e.target.value)} /></td>
                <td>
                  <select value=${t.branch || ''} onChange=${e => updateTeacherField(t.name, 'branch', e.target.value)}>
                    <option value="">— Seçin —</option>
                    ${BRANCH_OPTIONS.map(b => html`<option value=${b}>${b}</option>`)}
                  </select>
                </td>
                <td><input style="width:74px" value=${t.homeroom || ''} onInput=${e => updateTeacherField(t.name, 'homeroom', e.target.value)} /></td>
                <td><input style="width:74px" value=${t.short_code || ''} onInput=${e => updateTeacherField(t.name, 'short_code', e.target.value)} /></td>
                <td class="mono small">
                  <span class=${'badge ' + (mismatch ? 'warn' : 'ok')}>${cnt}${t.expectedHours != null ? `/${t.expectedHours}` : ''}</span>
                </td>
                <td><input type="checkbox" checked=${!!t.exclude_auto} onChange=${e => updateTeacherField(t.name, 'exclude_auto', e.target.checked)} /></td>
                <td class="row end" style="gap:4px">
                  <button type="button" class="sm" onClick=${() => { setSelTeacherName(t.name); setSchedView('teacher'); setStudioTab('schedule'); }}>Program</button>
                  <button type="button" class="sm danger" onClick=${() => deleteTeacher(t.name)}>Sil</button>
                </td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>
      <div class="mob-only">
        ${filteredTeachers.map(t => {
          const cnt = draft.slots.filter(s => s.teacher_name === t.name && s.class_name).length;
          const mismatch = t.expectedHours != null && t.expectedHours !== cnt;
          return html`<div key=${t.id || t.name} class="lesson-card" style=${warnedTeachers.has(t.name) ? 'background:var(--warn2);border-color:var(--warn)' : ''}>
            <div class="row between" style="gap:8px">
              <span class="small mute" style="font-weight:700">Öğretmen</span>
              <span class=${'badge ' + (mismatch ? 'warn' : 'ok')}>${cnt}${t.expectedHours != null ? `/${t.expectedHours}` : ''} saat</span>
            </div>
            <input value=${t.name} placeholder="Ad Soyad" onBlur=${e => renameTeacher(t.name, e.target.value)} />
            <select value=${t.branch || ''} onChange=${e => updateTeacherField(t.name, 'branch', e.target.value)}>
              <option value="">— Branş Seçin —</option>
              ${BRANCH_OPTIONS.map(b => html`<option value=${b}>${b}</option>`)}
            </select>
            <div class="row" style="gap:8px">
              <label class="grow">Sınıf Ögr.<input value=${t.homeroom || ''} placeholder="9/A" onInput=${e => updateTeacherField(t.name, 'homeroom', e.target.value)} /></label>
              <label class="grow">Kısaltma<input value=${t.short_code || ''} placeholder="Kod" onInput=${e => updateTeacherField(t.name, 'short_code', e.target.value)} /></label>
            </div>
            <div class="row between">
              <label class="chk"><input type="checkbox" checked=${!!t.exclude_auto} onChange=${e => updateTeacherField(t.name, 'exclude_auto', e.target.checked)} /> Otomatik hariç</label>
              <div class="row" style="gap:6px">
                <button type="button" class="sm" onClick=${() => { setSelTeacherName(t.name); setSchedView('teacher'); setStudioTab('schedule'); }}>Program</button>
                <button type="button" class="sm danger" onClick=${() => deleteTeacher(t.name)}>Sil</button>
              </div>
            </div>
          </div>`;
        })}
      </div>
    </div>`}

    ${studioTab === 'schedule' && html`<div class="card stack">
      <div class="row between">
        <div class="row">
          <button type="button" class=${'sm ' + (schedView === 'teacher' ? 'dark' : '')} onClick=${() => setSchedView('teacher')}>Öğretmen Bazlı</button>
          <button type="button" class=${'sm ' + (schedView === 'class' ? 'dark' : '')} onClick=${() => setSchedView('class')}>Sınıf Bazlı</button>
        </div>
        ${schedView === 'teacher'
          ? html`<select style="max-width:300px" value=${activeTeacherName} onChange=${e => setSelTeacherName(e.target.value)}>
              ${sortedTeacherOptions.map(t => html`<option value=${t.name}>${warnedTeachers.has(t.name) ? '⚠ ' : ''}${t.name}</option>`)}
            </select>`
          : html`<select style="max-width:160px" value=${activeClassName} onChange=${e => setSelClassName(e.target.value)}>
              ${classNames.map(c => html`<option value=${c}>${c}</option>`)}
            </select>`}
      </div>
      <div class="small mute">Düzenlemek için herhangi bir hücreye tıklayın. <span class="badge bad">Kırmızı</span> okunamayan, <span class="badge warn">Sarı</span> şüpheli/kontrol gerektiren hücredir.</div>
      <div class="mob-scroll-hint">← Tabloyu yana kaydırabilirsiniz →</div>
      <div class="table-wrap">
        <table class="grid-schedule">
          <thead><tr><th>Gün</th>${periodList.map(p => html`<th>${p}. Ders</th>`)}</tr></thead>
          <tbody>
            ${[1, 2, 3, 4, 5].map(day => html`<tr key=${day}>
              <td><b>${DAY_NAMES[day]}</b></td>
              ${periodList.map(period => {
                if (schedView === 'teacher') {
                  const sl = draft.slots.find(s => s.teacher_name === activeTeacherName && s.day === day && s.period === period);
                  const cls = 'slot' + (sl?.confidence === 'low' || (sl && !sl.class_name) ? ' cell-low' : (sl?.confidence === 'medium' ? ' cell-med' : ''));
                  return html`<td class=${cls} onClick=${() => setSlotModal({ teacher_name: activeTeacherName, day, period, slot: sl || null })}>
                    ${sl ? html`<strong>${sl.class_name || '?'}</strong><span class="mute">${sl.subject_code || sl.rawText || ''}</span>` : ''}
                  </td>`;
                }
                const sls = draft.slots.filter(s => s.class_name === activeClassName && s.day === day && s.period === period);
                return html`<td>
                  ${sls.map(s => html`<div key=${s.id}><strong>${s.subject_code}</strong> <span class="mute">${s.teacher_name.split(' ')[0]}</span></div>`)}
                </td>`;
              })}
            </tr>`)}
          </tbody>
        </table>
      </div>
    </div>`}

    ${studioTab === 'duties' && html`<div class="card stack">
      <div class="row between">
        <div class="small mute">Hücreye tıklayarak nöbetçileri düzenleyebilirsiniz. <span class="badge bad">? İsim</span> eşleşmeyen kayıttır.</div>
        <form class="row" onSubmit=${addLocation}>
          <input class="grow" placeholder="Yeni nöbet yeri..." value=${newLocName} onInput=${e => setNewLocName(e.target.value)} />
          <button class="sm primary">+ Yer Ekle</button>
        </form>
      </div>
      <div class="mob-scroll-hint">← Tabloyu yana kaydırabilirsiniz →</div>
      <div class="table-wrap">
        <table class="grid-schedule">
          <thead><tr>
            <th>Gün</th>
            ${draft.locations.map(loc => html`<th key=${loc}>
              <div>${loc}</div>
              <div class="row" style="justify-content:center;gap:4px;margin-top:3px">
                <button type="button" class="sm" style="padding:1px 5px;font-size:.7rem" title="Adını değiştir" onClick=${() => renameLocation(loc)}>✎</button>
                <button type="button" class="sm danger" style="padding:1px 5px;font-size:.7rem" title="Sütunu sil" onClick=${() => removeLocation(loc)}>×</button>
              </div>
            </th>`)}
          </tr></thead>
          <tbody>
            ${[1, 2, 3, 4, 5].map(day => html`<tr key=${day}>
              <td><b>${DAY_NAMES[day]}</b></td>
              ${draft.locations.map(loc => {
                const items = draft.duties.filter(d => d.day === day && d.location === loc);
                const hasBad = items.some(it => it.matched === false || !it.teacher_name);
                const hasMed = items.some(it => it.confidence === 'medium');
                const cls = 'slot' + (hasBad ? ' cell-low' : (hasMed ? ' cell-med' : ''));
                return html`<td key=${loc} class=${cls} onClick=${() => setDutyModal({ day, location: loc, entries: items })}>
                  ${items.map(it => it.matched === false || !it.teacher_name
                    ? html`<div key=${it.id}><span class="badge bad">? ${it.raw_name}</span></div>`
                    : html`<div key=${it.id}>${it.teacher_name}${it.confidence === 'medium' ? ' ⚠' : ''}</div>`)}
                </td>`;
              })}
            </tr>`)}
          </tbody>
        </table>
      </div>
    </div>`}

    <div class="card tight stack" style="background:var(--card)">
      <div class="fields">
        <label>Geçerlilik Başlangıcı (opsiyonel)
          <input type="date" value=${effectiveFrom} onChange=${e => setEffectiveFrom(e.target.value)} />
        </label>
        <label>Sürüm Adı (opsiyonel)
          <input value=${versionName} onInput=${e => setVersionName(e.target.value)} placeholder="Örn: Ocak 2027 Nöbeti / 2. Dönem" />
        </label>
      </div>
      <div class="small mute">${effectiveFrom ? `Bu program <b>${effectiveFrom}</b> tarihinden itibaren geçerli olur. İleri tarih seçtiyseniz bugünkü canlı programınız bozulmaz.` : 'Boş bırakırsanız hemen geçerli olur. Tek nöbet PDF\'i dersleri, tek ders PDF\'i nöbetleri silmez.'}</div>
    </div>

    <div class="row between">
      <div class="row">
        <label class="chk"><input type="radio" name="impMode" checked=${mode === 'replace'} onChange=${() => setMode('replace')} /> Mevcut programı değiştir</label>
        <label class="chk"><input type="radio" name="impMode" checked=${mode === 'merge'} onChange=${() => setMode('merge')} /> Üzerine birleştir</label>
      </div>
      <div class="row">
        ${openErrors.length > 0 && html`<span class="small bad"><b>${openErrors.length} düzeltilmemiş hata var</b></span>`}
        <button type="button" class="primary" disabled=${busy} onClick=${handleSaveClick}>Sisteme Kaydet</button>
      </div>
    </div>

    ${slotModal && html`<${SlotEditModal}
      title=${`${slotModal.teacher_name} — ${DAY_NAMES[slotModal.day]} ${slotModal.period}. ders`}
      slot=${slotModal.slot}
      onClose=${() => setSlotModal(null)}
      onSave=${patch => {
        updateDraft(d => {
          if (slotModal.slot) {
            return { ...d, slots: d.slots.map(s => s.id === slotModal.slot.id ? { ...s, ...patch } : s) };
          }
          return {
            ...d,
            slots: [...d.slots, { id: `sl_m_${Date.now()}`, teacher_name: slotModal.teacher_name, day: slotModal.day, period: slotModal.period, source: 'manual', ...patch }],
          };
        });
        setSlotModal(null);
      }}
      onDelete=${slotModal.slot ? () => { deleteSlot(slotModal.slot.id); setSlotModal(null); } : null}
    />`}

    ${dutyModal && html`<${DutyCellModal}
      title=${`${DAY_NAMES[dutyModal.day]} — ${dutyModal.location}`}
      teachers=${draft.teachers.map((t, i) => ({ ...t, id: t.id || String(i) }))}
      entries=${dutyModal.entries}
      TeacherPicker=${TeacherPicker}
      onClose=${() => setDutyModal(null)}
      onSave=${newList => {
        updateDraft(d => {
          const rest = d.duties.filter(du => !(du.day === dutyModal.day && du.location === dutyModal.location));
          const added = newList.map((it, idx) => ({
            id: it.id || `du_m_${Date.now()}_${idx}`,
            day: dutyModal.day,
            location: dutyModal.location,
            teacher_name: it.teacher_name || '',
            raw_name: it.raw_name || it.teacher_name || '',
            matched: it.matched !== false && !!it.teacher_name,
            confidence: it.matched !== false && it.teacher_name ? 'high' : 'low',
            source: 'manual',
          }));
          return { ...d, duties: [...rest, ...added] };
        });
        setDutyModal(null);
      }}
    />`}
  </div>`;
}
