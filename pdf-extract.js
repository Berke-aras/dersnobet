// Tarayıcıda PDF.js ile ham koordinatlı metin ve vektör çizgi çıkarıcı.
// Ayrıştırma ve doğrulama kuralları sunucuda çalışır.

const r1 = v => Math.round((+v || 0) * 10) / 10;

function mergeSegments(segs, axis, tol = 2.5) {
  const out = [];
  const sorted = [...segs].sort((a, b) => a[axis] - b[axis]);
  for (const s of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev[axis] - s[axis]) <= tol && s.min <= prev.max + 4 && s.max >= prev.min - 4) {
      prev[axis] = (prev[axis] + s[axis]) / 2;
      prev.min = Math.min(prev.min, s.min);
      prev.max = Math.max(prev.max, s.max);
    } else {
      out.push({ ...s });
    }
  }
  return out.map(s => ({ [axis]: r1(s[axis]), min: r1(s.min), max: r1(s.max) }));
}

async function extractVectorLines(page, vpHeight, pdfjs) {
  const hRaw = [], vRaw = [];
  try {
    const opList = await page.getOperatorList();
    const OPS = pdfjs?.OPS || {};
    const tStack = [];
    let ctm = [1, 0, 0, 1, 0, 0];
    const mul = (m1, m2) => [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];
    const tr = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], vpHeight - (ctm[1] * x + ctm[3] * y + ctm[5])];
    const pushLine = (x1, y1, x2, y2) => {
      if (Math.abs(y1 - y2) <= 1.5 && Math.abs(x2 - x1) >= 18) {
        hRaw.push({ y: (y1 + y2) / 2, min: Math.min(x1, x2), max: Math.max(x1, x2) });
      } else if (Math.abs(x1 - x2) <= 1.5 && Math.abs(y2 - y1) >= 14) {
        vRaw.push({ x: (x1 + x2) / 2, min: Math.min(y1, y2), max: Math.max(y1, y2) });
      }
    };

    const fnArray = opList.fnArray || [];
    const argsArray = opList.argsArray || [];
    let cur = null;
    for (let i = 0; i < fnArray.length; i++) {
      const fn = fnArray[i];
      const args = argsArray[i];
      if (fn === OPS.save) tStack.push([...ctm]);
      else if (fn === OPS.restore) ctm = tStack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) ctm = mul(ctm, args);
      else if (fn === OPS.constructPath && Array.isArray(args) && args.length >= 2) {
        const subOps = args[0] || [];
        const subArgs = args[1] || [];
        let k = 0;
        let pCur = null;
        for (const sop of subOps) {
          if (sop === OPS.moveTo) {
            pCur = tr(subArgs[k], subArgs[k + 1]);
            k += 2;
          } else if (sop === OPS.lineTo && pCur) {
            const np = tr(subArgs[k], subArgs[k + 1]);
            pushLine(pCur[0], pCur[1], np[0], np[1]);
            pCur = np;
            k += 2;
          } else if (sop === OPS.rectangle) {
            const rx = subArgs[k], ry = subArgs[k + 1], rw = subArgs[k + 2], rh = subArgs[k + 3];
            k += 4;
            const p1 = tr(rx, ry), p2 = tr(rx + rw, ry + rh);
            const xMin = Math.min(p1[0], p2[0]), xMax = Math.max(p1[0], p2[0]);
            const yMin = Math.min(p1[1], p2[1]), yMax = Math.max(p1[1], p2[1]);
            if (Math.abs(rw) <= 2.5 && yMax - yMin >= 14) {
              vRaw.push({ x: (xMin + xMax) / 2, min: yMin, max: yMax });
            } else if (Math.abs(rh) <= 2.5 && xMax - xMin >= 18) {
              hRaw.push({ y: (yMin + yMax) / 2, min: xMin, max: xMax });
            } else {
              pushLine(xMin, yMin, xMax, yMin);
              pushLine(xMin, yMax, xMax, yMax);
              pushLine(xMin, yMin, xMin, yMax);
              pushLine(xMax, yMin, xMax, yMax);
            }
          } else if (sop === OPS.curveTo) k += 6;
          else if (sop === OPS.curveTo2 || sop === OPS.curveTo3) k += 4;
        }
      } else if (fn === OPS.moveTo && Array.isArray(args)) {
        cur = tr(args[0], args[1]);
      } else if (fn === OPS.lineTo && Array.isArray(args) && cur) {
        const np = tr(args[0], args[1]);
        pushLine(cur[0], cur[1], np[0], np[1]);
        cur = np;
      } else if (fn === OPS.rectangle && Array.isArray(args)) {
        const p1 = tr(args[0], args[1]), p2 = tr(args[0] + args[2], args[1] + args[3]);
        const xMin = Math.min(p1[0], p2[0]), xMax = Math.max(p1[0], p2[0]);
        const yMin = Math.min(p1[1], p2[1]), yMax = Math.max(p1[1], p2[1]);
        if (xMax - xMin <= 2.5 && yMax - yMin >= 14) vRaw.push({ x: (xMin + xMax) / 2, min: yMin, max: yMax });
        else if (yMax - yMin <= 2.5 && xMax - xMin >= 18) hRaw.push({ y: (yMin + yMax) / 2, min: xMin, max: xMax });
        else {
          pushLine(xMin, yMin, xMax, yMin);
          pushLine(xMin, yMax, xMax, yMax);
          pushLine(xMin, yMin, xMin, yMax);
          pushLine(xMax, yMin, xMax, yMax);
        }
      }
    }
  } catch {
    return { hLines: [], vLines: [] };
  }
  return {
    hLines: mergeSegments(hRaw, 'y', 2.5),
    vLines: mergeSegments(vRaw, 'x', 2.5),
  };
}

export async function extractPdfPages(arrayBuffer) {
  const pdfjs = globalThis.pdfjsLib;
  if (!pdfjs) throw new Error('PDF okuyucu kütüphanesi yüklenemedi.');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = typeof location !== 'undefined'
      ? new URL('vendor/pdf.worker.min.js', location.href).href
      : 'vendor/pdf.worker.min.js';
  }
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items) {
      const str = String(it.str || '').trim();
      if (!str) continue;
      const x = r1(it.transform[4]);
      const y = r1(vp.height - it.transform[5]);
      items.push({ str, x, y, width: r1(it.width), height: r1(it.height) });
    }
    const { hLines, vLines } = await extractVectorLines(page, vp.height, pdfjs);
    pages.push({ pageNum: p, width: r1(vp.width), height: r1(vp.height), items, hLines, vLines });
  }
  return pages;
}
