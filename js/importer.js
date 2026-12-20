/* Masareef — turn an uploaded file into statement text, then transactions */
(function () {
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.6.82/build/';
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js';

  async function pdfText(file, onProgress) {
    const pdfjs = await import(PDFJS + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: buf, useSystemFonts: true }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      if (onProgress) onProgress({ stage: 'pdf', page: p, pages: doc.numPages });
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = new Map();
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const y = Math.round((it.transform[5] || 0) / 3) * 3;
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push(it);
      }
      const ys = [...rows.keys()].sort((a, b) => b - a);
      for (const y of ys) {
        const row = rows.get(y).sort((a, b) => (a.transform[4] || 0) - (b.transform[4] || 0))
          .map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
        if (row) out.push(row);
      }
    }
    return out.join('\n');
  }

  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = TESS;
      s.onload = () => res();
      s.onerror = () => rej(new Error('ocr-load'));
      document.head.appendChild(s);
    });
  }

  async function ocrText(file, onProgress) {
    await loadTesseract();
    const r = await window.Tesseract.recognize(file, 'eng', {
      logger: m => { if (onProgress && m.status === 'recognizing text') onProgress({ stage: 'ocr', progress: m.progress || 0 }); }
    });
    return (r && r.data && r.data.text) || '';
  }

  // Downscale a phone photo before OCR so it is fast but still readable.
  async function shrink(file, max = 1800) {
    try {
      const bmp = await createImageBitmap(file);
      if (bmp.width <= max && bmp.height <= max) return file;
      const scale = max / Math.max(bmp.width, bmp.height);
      const cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * scale);
      cv.height = Math.round(bmp.height * scale);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
      return blob || file;
    } catch (e) { return file; }
  }

  async function toText(file, onProgress) {
    const name = (file.name || '').toLowerCase();
    const type = file.type || '';
    if (type === 'application/pdf' || name.endsWith('.pdf')) return { text: await pdfText(file, onProgress), kind: 'pdf' };
    if (type.startsWith('image/') || /\.(png|jpe?g|webp|heic|bmp)$/.test(name)) {
      if (onProgress) onProgress({ stage: 'ocr', progress: 0 });
      const small = await shrink(file);
      return { text: await ocrText(small, onProgress), kind: 'image' };
    }
    const text = await file.text();
    return { text, kind: /\.csv$/.test(name) ? 'csv' : 'text' };
  }

  async function parseFile(file, onProgress) {
    const { text, kind } = await toText(file, onProgress);
    if (!text || text.trim().length < 5) return { items: [], kind, empty: true };
    const items = kind === 'csv' ? window.Parse.parseCsv(text) : window.Parse.parseText(text);
    return { items, kind, text };
  }

  window.Importer = { parseFile, toText, parseFileRaw: parseFile };
})();
