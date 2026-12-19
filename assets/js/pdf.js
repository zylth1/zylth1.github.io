// ===== PDF tools =====
import { $, esc, formatBytes, downloadBlob, downloadMany, baseName, setStatus, setProgress, makeDropzone, setupTabs, canvasToBlob, plural } from './common.js?v=13';

const PDFLIB_URL = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
const PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.min.mjs';

let pdfLibP, pdfjsP;
const getPdfLib = () => (pdfLibP ??= import(PDFLIB_URL));
const getPdfjs = () => (pdfjsP ??= import(PDFJS_URL).then(m => {
  m.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  return m;
}));

async function loadPdfLibDoc(bytes) {
  const { PDFDocument } = await getPdfLib();
  try {
    return await PDFDocument.load(bytes);
  } catch (e) {
    if (/encrypt/i.test(e.message)) throw new Error('This PDF is password-protected or encrypted. Remove the protection first.');
    throw new Error('Could not read the file. Is it really a PDF?');
  }
}

async function loadPdfjsDoc(bytes) {
  const pdfjs = await getPdfjs();
  // pdf.js takes ownership of the data, so pass a copy
  return pdfjs.getDocument({ data: bytes.slice(0) }).promise;
}

// Free a pdf.js document from memory
function closePdf(doc) {
  try { doc?.loadingTask?.destroy(); } catch { /* ignore */ }
}

// Render a pdf.js page into a canvas
async function renderPage(pdf, pageNo, scale, canvas = document.createElement('canvas')) {
  const page = await pdf.getPage(pageNo);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const base = page.getViewport({ scale: 1 });
  page.cleanup();
  return { canvas, width: base.width, height: base.height };
}

// "1-3, 5, 8-10" -> [[0,1,2],[4],[7,8,9]] (zero-based indices)
function parseRanges(str, max) {
  const groups = [];
  for (const part of str.split(/[,;]+/).map(s => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*(?:[-–]\s*(\d+)?)?$/);
    if (!m) throw new Error(`I don't understand "${part}". Use something like 1-3, 5`);
    const a = parseInt(m[1], 10);
    const b = m[2] ? parseInt(m[2], 10) : (part.includes('-') || part.includes('–') ? max : a);
    if (a < 1 || b < 1 || a > max || b > max) throw new Error(`Page out of range (the document has ${max} pages): ${part}`);
    const g = [];
    if (a <= b) for (let i = a; i <= b; i++) g.push(i - 1);
    else for (let i = a; i >= b; i--) g.push(i - 1);
    groups.push(g);
  }
  if (!groups.length) throw new Error('Enter pages, e.g. 1-3, 5');
  return groups;
}

const readBytes = file => file.arrayBuffer().then(b => new Uint8Array(b));

// ================= MERGE =================
const merge = { items: [] };
const mergeList = $('#merge-list');

function renderMergeList() {
  mergeList.innerHTML = merge.items.map((it, i) => `
    <li class="file-item">
      <div class="thumb">${it.isPdf ? 'PDF' : 'IMG'}</div>
      <div class="meta"><div class="name">${esc(it.file.name)}</div>
        <div class="sub">${formatBytes(it.file.size)}${it.isPdf ? '' : ' · image → A4 page'}</div></div>
      <div class="tools">
        <button class="btn btn-secondary btn-sm" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''} title="Move up">↑</button>
        <button class="btn btn-secondary btn-sm" data-act="down" data-i="${i}" ${i === merge.items.length - 1 ? 'disabled' : ''} title="Move down">↓</button>
        <button class="btn btn-danger btn-sm" data-act="del" data-i="${i}" title="Remove">✕</button>
      </div>
    </li>`).join('');
  $('#merge-run').disabled = merge.items.length === 0;
}

mergeList.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const i = +b.dataset.i, it = merge.items;
  if (b.dataset.act === 'up') [it[i - 1], it[i]] = [it[i], it[i - 1]];
  if (b.dataset.act === 'down') [it[i + 1], it[i]] = [it[i], it[i + 1]];
  if (b.dataset.act === 'del') it.splice(i, 1);
  renderMergeList();
});

makeDropzone($('#merge-drop'), files => {
  for (const f of files) {
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    const isImg = /^image\//.test(f.type);
    if (isPdf || isImg) merge.items.push({ file: f, isPdf });
  }
  renderMergeList();
  setStatus($('#merge-status'), merge.items.length === 1 ? 'Add at least one more file.' : '');
});

$('#merge-clear').addEventListener('click', () => { merge.items = []; renderMergeList(); setStatus($('#merge-status'), ''); });

// Images pdf-lib can't embed (WebP, GIF…) are converted to PNG
async function imageBytesForPdf(file) {
  if (file.type === 'image/jpeg' || file.type === 'image/png') return { bytes: await readBytes(file), type: file.type };
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  const blob = await canvasToBlob(c, 'image/png');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: 'image/png' };
}

$('#merge-run').addEventListener('click', async () => {
  const status = $('#merge-status'), prog = $('#merge-progress');
  const btn = $('#merge-run');
  btn.disabled = true;
  try {
    const { PDFDocument } = await getPdfLib();
    const out = await PDFDocument.create();
    for (let n = 0; n < merge.items.length; n++) {
      const { file, isPdf } = merge.items[n];
      setStatus(status, `Processing ${file.name}…`);
      setProgress(prog, n / merge.items.length);
      if (isPdf) {
        const src = await loadPdfLibDoc(await readBytes(file));
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach(p => out.addPage(p));
      } else {
        const { bytes, type } = await imageBytesForPdf(file);
        const img = type === 'image/png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
        // A4 page oriented like the image, image scaled to fit
        const landscape = img.width > img.height;
        const [pw, ph] = landscape ? [841.89, 595.28] : [595.28, 841.89];
        const margin = 18;
        const s = Math.min((pw - 2 * margin) / img.width, (ph - 2 * margin) / img.height);
        const w = img.width * s, h = img.height * s;
        out.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
    }
    setProgress(prog, 1);
    const bytes = await out.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });
    downloadBlob(blob, 'merged.pdf');
    setStatus(status, `Done: ${plural(out.getPageCount(), 'page')}, ${formatBytes(blob.size)}.`, 'ok');
  } catch (e) {
    console.error(e);
    setStatus(status, 'Error: ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    setTimeout(() => setProgress(prog, null), 800);
  }
});

// ================= SPLIT =================
const split = { selected: new Set(), anchor: null };

// [0,1,2,4] -> "1-3, 5"
function formatRanges(indices) {
  const nums = [...indices].sort((a, b) => a - b).map(i => i + 1);
  const out = [];
  for (let i = 0; i < nums.length; i++) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    out.push(j > i ? `${nums[i]}-${nums[j]}` : `${nums[i]}`);
    i = j;
  }
  return out.join(', ');
}

function paintSelection() {
  document.querySelectorAll('#split-pages .page-thumb').forEach(b => {
    b.setAttribute('aria-pressed', split.selected.has(+b.dataset.i) ? 'true' : 'false');
  });
  const n = split.selected.size;
  $('#split-pick-info').textContent = n
    ? `${plural(n, 'page')} selected. Shift+click selects a range.`
    : 'Click pages to select them. Shift+click selects a range.';
}

// Write the selection into the "Pages" field and switch away from "every page" mode
function selectionChanged() {
  $('#split-ranges').value = formatRanges(split.selected);
  const each = document.querySelector('input[name=split-mode][value=each]');
  if (each.checked && split.selected.size) {
    document.querySelector('input[name=split-mode][value=extract]').checked = true;
    updateSplitMode();
  }
  paintSelection();
}

// Typing in the field highlights the pages it names
$('#split-ranges').addEventListener('input', () => {
  if (!split.doc) return;
  split.selected = new Set();
  try { parseRanges($('#split-ranges').value, split.doc.getPageCount()).flat().forEach(i => split.selected.add(i)); }
  catch { /* incomplete input while typing */ }
  paintSelection();
});

$('#split-all').addEventListener('click', () => {
  if (!split.doc) return;
  split.selected = new Set(split.doc.getPageIndices());
  selectionChanged();
});
$('#split-none').addEventListener('click', () => {
  split.selected.clear();
  split.anchor = null;
  selectionChanged();
});

function onThumbClick(e) {
  const zoom = e.target.closest('.page-zoom');
  if (zoom) { openPageView(+zoom.dataset.i); return; }
  const btn = e.target.closest('.page-thumb');
  if (!btn) return;
  const i = +btn.dataset.i;
  if (e.shiftKey && split.anchor != null) {
    const [a, b] = split.anchor < i ? [split.anchor, i] : [i, split.anchor];
    for (let k = a; k <= b; k++) split.selected.add(k);
  } else if (split.selected.has(i)) split.selected.delete(i);
  else split.selected.add(i);
  split.anchor = i;
  selectionChanged();
}
$('#split-pages').addEventListener('click', onThumbClick);

// Build the page grid; thumbnails render lazily, one at a time, as they scroll into view
let thumbObserver;
async function buildThumbs(bytes, count) {
  const grid = $('#split-pages');
  thumbObserver?.disconnect();
  closePdf(split.pdfjs);
  split.pdfjs = null;
  grid.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const cell = document.createElement('div');
    cell.className = 'page-cell';
    cell.innerHTML = `<button type="button" class="page-thumb" data-i="${i}" aria-pressed="false" aria-label="Select page ${i + 1}">`
      + `<span class="page-img"></span><span>Page ${i + 1}</span><span class="page-tick" aria-hidden="true">✓</span></button>`
      + `<button type="button" class="page-zoom" data-i="${i}" aria-label="Enlarge page ${i + 1}" title="Enlarge">${ZOOM_ICON}</button>`;
    frag.appendChild(cell);
  }
  grid.appendChild(frag);

  const token = (split.token = {});
  let pdf;
  try { pdf = await loadPdfjsDoc(bytes); } catch (e) { console.warn('Preview failed', e); return; }
  if (split.token !== token) { closePdf(pdf); return; }
  split.pdfjs = pdf;

  let queue = Promise.resolve();
  thumbObserver = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      thumbObserver.unobserve(en.target);
      const btn = en.target;
      queue = queue.then(async () => {
        if (split.token !== token) return;
        const page = await pdf.getPage(+btn.dataset.i + 1);
        const scale = (btn.clientWidth || 220) * Math.min(window.devicePixelRatio || 1, 2) / page.getViewport({ scale: 1 }).width;
        const { canvas } = await renderPage(pdf, +btn.dataset.i + 1, scale);
        if (split.token === token) btn.querySelector('.page-img').appendChild(canvas);
      }).catch(e => console.warn(e));
    }
  }, { root: grid, rootMargin: '300px' });
  grid.querySelectorAll('.page-thumb').forEach(b => thumbObserver.observe(b));
}

const ZOOM_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/></svg>';

// Large, readable view of one page
const view = { i: 0, token: 0, opener: null };
// The panel card is its own stacking context; move the overlay to <body> so it covers the sticky header
document.body.appendChild($('#page-view'));
async function showPageView() {
  const i = view.i;
  const count = split.doc.getPageCount();
  $('#page-view-title').textContent = `Page ${i + 1} of ${count}`;
  $('#page-view-prev').disabled = i === 0;
  $('#page-view-next').disabled = i === count - 1;
  const picked = split.selected.has(i);
  $('#page-view-pick').textContent = picked ? 'Selected ✓' : 'Select page';
  $('#page-view-pick').classList.toggle('btn-secondary', picked);
  if (!split.pdfjs) return;
  const token = ++view.token;
  const stage = $('#page-view-stage');
  const page = await split.pdfjs.getPage(i + 1);
  const cssW = Math.min(stage.clientWidth - 20 || 900, 960);
  const scale = cssW * Math.min(window.devicePixelRatio || 1, 2) / page.getViewport({ scale: 1 }).width;
  const { canvas } = await renderPage(split.pdfjs, i + 1, scale);
  if (token !== view.token) return;
  canvas.style.width = cssW + 'px';
  stage.replaceChildren(canvas);
}
function openPageView(i) {
  view.i = i;
  view.opener = document.activeElement;
  $('#page-view-stage').replaceChildren();
  $('#page-view').hidden = false;
  $('#page-view-close').focus();
  showPageView().catch(e => console.warn(e));
}
function closePageView() {
  $('#page-view').hidden = true;
  view.token++;
  view.opener?.focus?.();
}
function stepPageView(d) {
  const n = view.i + d;
  if (n < 0 || n >= split.doc.getPageCount()) return;
  view.i = n;
  showPageView().catch(e => console.warn(e));
}
$('#page-view-prev').addEventListener('click', () => stepPageView(-1));
$('#page-view-next').addEventListener('click', () => stepPageView(1));
$('#page-view-close').addEventListener('click', closePageView);
$('#page-view').addEventListener('click', e => { if (e.target.id === 'page-view') closePageView(); });
$('#page-view-pick').addEventListener('click', () => {
  if (split.selected.has(view.i)) split.selected.delete(view.i); else split.selected.add(view.i);
  split.anchor = view.i;
  selectionChanged();
  showPageView().catch(e => console.warn(e));
});
document.addEventListener('keydown', e => {
  if ($('#page-view').hidden) return;
  if (e.key === 'Escape') closePageView();
  else if (e.key === 'ArrowLeft') stepPageView(-1);
  else if (e.key === 'ArrowRight') stepPageView(1);
});

makeDropzone($('#split-drop'), async ([file]) => {
  const status = $('#split-status');
  try {
    const bytes = await readBytes(file);
    split.file = file;
    split.doc = await loadPdfLibDoc(bytes);
    split.selected = new Set();
    split.anchor = null;
    $('#split-ranges').value = '';
    const count = split.doc.getPageCount();
    $('#split-info').textContent = `${file.name} · ${plural(count, 'page')} · ${formatBytes(file.size)}`;
    $('#split-options').classList.remove('hide');
    setStatus(status, '');
    updateSplitMode();
    paintSelection();
    buildThumbs(bytes, count);
  } catch (e) { setStatus(status, e.message, 'err'); }
});

function updateSplitMode() {
  const mode = document.querySelector('input[name=split-mode]:checked').value;
  $('#split-range-field').classList.toggle('hide', mode === 'each');
}
document.querySelectorAll('input[name=split-mode]').forEach(r => r.addEventListener('change', updateSplitMode));

$('#split-run').addEventListener('click', async () => {
  const status = $('#split-status');
  try {
    const { PDFDocument } = await getPdfLib();
    const src = split.doc;
    const count = src.getPageCount();
    const mode = document.querySelector('input[name=split-mode]:checked').value;
    let groups;
    if (mode === 'each') groups = src.getPageIndices().map(i => [i]);
    else groups = parseRanges($('#split-ranges').value, count);
    if (mode === 'extract') groups = [groups.flat()];

    setStatus(status, 'Working…');
    const base = baseName(split.file.name);
    const files = [];
    for (const g of groups) {
      const out = await PDFDocument.create();
      (await out.copyPages(src, g)).forEach(p => out.addPage(p));
      const label = mode === 'extract' ? 'selected-pages'
        : g.length === 1 ? `page-${g[0] + 1}` : `pages-${g[0] + 1}-${g[g.length - 1] + 1}`;
      files.push({ name: `${base}-${label}.pdf`, blob: new Blob([await out.save()], { type: 'application/pdf' }) });
    }
    await downloadMany(files, `${base}-split.zip`);
    setStatus(status, files.length === 1 ? 'Done, your PDF is downloading.' : `Done: ${files.length} files in one ZIP.`, 'ok');
  } catch (e) {
    console.error(e);
    setStatus(status, e.message, 'err');
  }
});

// ================= COMPRESS =================
const compress = {};
makeDropzone($('#compress-drop'), async ([file]) => {
  compress.file = file;
  compress.bytes = await readBytes(file);
  $('#compress-info').textContent = `${file.name} · ${formatBytes(file.size)}`;
  $('#compress-options').classList.remove('hide');
  setStatus($('#compress-status'), '');
});

$('#compress-run').addEventListener('click', async () => {
  const status = $('#compress-status'), prog = $('#compress-progress'), btn = $('#compress-run');
  btn.disabled = true;
  try {
    const [scale, quality] = $('#compress-level').value.split('|').map(Number);
    const gray = $('#compress-gray').checked;
    const { PDFDocument } = await getPdfLib();
    const pdf = await loadPdfjsDoc(compress.bytes);
    const out = await PDFDocument.create();
    const canvas = document.createElement('canvas');
    for (let i = 1; i <= pdf.numPages; i++) {
      setStatus(status, `Page ${i} of ${pdf.numPages}…`);
      setProgress(prog, (i - 1) / pdf.numPages);
      const r = await renderPage(pdf, i, scale, canvas);
      if (gray) toGrayscale(canvas);
      const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      out.addPage([r.width, r.height]).drawImage(img, { x: 0, y: 0, width: r.width, height: r.height });
    }
    canvas.width = canvas.height = 0;
    closePdf(pdf);
    setProgress(prog, 1);
    const result = new Blob([await out.save()], { type: 'application/pdf' });
    const before = compress.file.size, after = result.size;
    if (after >= before) {
      setStatus(status, `The result (${formatBytes(after)}) would be larger than the original (${formatBytes(before)}). This PDF is already well compressed. Try a stronger level.`, 'err');
    } else {
      downloadBlob(result, baseName(compress.file.name) + '-compressed.pdf');
      setStatus(status, `Done: ${formatBytes(before)} → ${formatBytes(after)} (${Math.round((1 - after / before) * 100)} % smaller).`, 'ok');
    }
  } catch (e) {
    console.error(e);
    setStatus(status, 'Error: ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    setTimeout(() => setProgress(prog, null), 800);
  }
});

function toGrayscale(canvas) {
  const ctx = canvas.getContext('2d');
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = d[i + 1] = d[i + 2] = y;
  }
  ctx.putImageData(data, 0, 0);
}

// ================= PDF TO IMAGES =================
const toImg = {};
makeDropzone($('#img-drop'), async ([file]) => {
  const status = $('#img-status');
  try {
    toImg.file = file;
    toImg.bytes = await readBytes(file);
    const pdf = await loadPdfjsDoc(toImg.bytes);
    toImg.pages = pdf.numPages;
    closePdf(pdf);
    $('#img-info').textContent = `${file.name} · ${plural(toImg.pages, 'page')}`;
    $('#img-options').classList.remove('hide');
    setStatus(status, '');
  } catch (e) { setStatus(status, 'Could not open the file: ' + e.message, 'err'); }
});

$('#img-run').addEventListener('click', async () => {
  const status = $('#img-status'), prog = $('#img-progress'), btn = $('#img-run');
  btn.disabled = true;
  try {
    const type = $('#img-format').value;
    const ext = type === 'image/png' ? 'png' : 'jpg';
    const scale = parseFloat($('#img-dpi').value);
    const sel = $('#img-pages').value.trim();
    const indices = sel ? [...new Set(parseRanges(sel, toImg.pages).flat())] : [...Array(toImg.pages).keys()];
    const pdf = await loadPdfjsDoc(toImg.bytes);
    const base = baseName(toImg.file.name);
    const pad = String(toImg.pages).length;
    const files = [];
    const canvas = document.createElement('canvas');
    for (let n = 0; n < indices.length; n++) {
      const i = indices[n] + 1;
      setStatus(status, `Page ${i}…`);
      setProgress(prog, n / indices.length);
      await renderPage(pdf, i, scale, canvas);
      files.push({ name: `${base}-page-${String(i).padStart(pad, '0')}.${ext}`, blob: await canvasToBlob(canvas, type, 0.92) });
    }
    canvas.width = canvas.height = 0;
    closePdf(pdf);
    setProgress(prog, 1);
    setStatus(status, files.length > 1 ? 'Packing into a ZIP…' : '');
    await downloadMany(files, `${base}-images.zip`);
    setStatus(status, `Done: ${plural(files.length, 'image')}.`, 'ok');
  } catch (e) {
    console.error(e);
    setStatus(status, e.message, 'err');
  } finally {
    btn.disabled = false;
    setTimeout(() => setProgress(prog, null), 800);
  }
});

// ================= SIGN =================
const sign = { history: [], page: 1, sig: null, overlay: null, pos: { x: 0.55, y: 0.8 } };
const signCanvas = $('#sign-canvas');
const stage = $('#sign-stage');

makeDropzone($('#sign-drop'), async ([file]) => {
  const status = $('#sign-status');
  try {
    sign.file = file;
    const bytes = await readBytes(file);
    await loadPdfLibDoc(bytes); // make sure the PDF can be edited
    sign.history = [bytes];
    sign.page = 1;
    await reloadSignDoc();
    $('#sign-ui').classList.remove('hide');
    $('#sign-drop').classList.add('hide');
    setupPad();
    setStatus(status, '');
  } catch (e) { setStatus(status, e.message, 'err'); }
});

const currentBytes = () => sign.history[sign.history.length - 1];

async function reloadSignDoc() {
  closePdf(sign.pdf);
  sign.pdf = await loadPdfjsDoc(currentBytes());
  sign.page = Math.min(sign.page, sign.pdf.numPages);
  await showSignPage();
  const applied = sign.history.length - 1;
  $('#sig-count').textContent = applied ? `Signatures added: ${applied}.` : 'No signature added yet.';
  $('#sig-download').disabled = !applied;
  $('#sig-undo').disabled = !applied;
}

// Render one page at a time, otherwise pdf.js cancels the render in progress
let renderQueue = Promise.resolve();
function showSignPage() {
  const job = async () => {
    await renderPage(sign.pdf, sign.page, 1.6, signCanvas);
    $('#sign-page-label').textContent = `Page ${sign.page} of ${sign.pdf.numPages}`;
    $('#sign-prev').disabled = sign.page <= 1;
    $('#sign-next').disabled = sign.page >= sign.pdf.numPages;
    positionOverlay();
  };
  renderQueue = renderQueue.then(job, job);
  return renderQueue.catch(e => console.warn(e));
}

$('#sign-prev').addEventListener('click', () => { if (sign.page > 1) { sign.page--; showSignPage(); } });
$('#sign-next').addEventListener('click', () => { if (sign.page < sign.pdf.numPages) { sign.page++; showSignPage(); } });

// --- creating the signature ---
let padCtx, drawing = false, padDirty = false;
function setupPad() {
  const pad = $('#sig-pad');
  const dpr = window.devicePixelRatio || 1;
  const rect = pad.getBoundingClientRect();
  pad.width = Math.round(rect.width * dpr);
  pad.height = Math.round(rect.height * dpr);
  padCtx = pad.getContext('2d');
  padCtx.lineCap = padCtx.lineJoin = 'round';
  padCtx.lineWidth = 2.6 * dpr;
  padDirty = false;
}
(() => {
  const pad = $('#sig-pad');
  const pt = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
  pad.addEventListener('pointerdown', e => {
    drawing = true; padDirty = true;
    pad.setPointerCapture(e.pointerId);
    padCtx.strokeStyle = $('#sig-color').value;
    padCtx.beginPath(); padCtx.moveTo(...pt(e));
  });
  pad.addEventListener('pointermove', e => { if (!drawing) return; padCtx.lineTo(...pt(e)); padCtx.stroke(); });
  ['pointerup', 'pointercancel'].forEach(ev => pad.addEventListener(ev, () => { drawing = false; }));
  $('#sig-clear').addEventListener('click', () => { padCtx.clearRect(0, 0, pad.width, pad.height); padDirty = false; });
})();

let sigMode = 'draw';
$('#sig-mode').addEventListener('click', e => {
  const b = e.target.closest('button[data-mode]');
  if (!b) return;
  sigMode = b.dataset.mode;
  document.querySelectorAll('#sig-mode .tab').forEach(t => t.classList.toggle('active', t === b));
  $('#sig-draw').classList.toggle('hide', sigMode !== 'draw');
  $('#sig-type').classList.toggle('hide', sigMode !== 'type');
  $('#sig-upload').classList.toggle('hide', sigMode !== 'upload');
  if (sigMode === 'draw') setupPad();
});

// Trim transparent edges
function trimCanvas(c) {
  const ctx = c.getContext('2d');
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  const p = 4;
  x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(width - 1, x1 + p); y1 = Math.min(height - 1, y1 + p);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

async function buildSignature() {
  let c = document.createElement('canvas');
  if (sigMode === 'draw') {
    if (!padDirty) throw new Error('Sign inside the box first.');
    c = $('#sig-pad');
  } else if (sigMode === 'type') {
    const text = $('#sig-text').value.trim();
    if (!text) throw new Error('Type your name.');
    const font = 'italic 90px "Segoe Script", "Brush Script MT", "Lucida Handwriting", "Snell Roundhand", cursive';
    const ctx = c.getContext('2d');
    ctx.font = font;
    c.width = Math.ceil(ctx.measureText(text).width + 60);
    c.height = 160;
    ctx.font = font;
    ctx.fillStyle = $('#sig-color').value;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 30, 80);
  } else {
    const f = $('#sig-file').files[0];
    if (!f) throw new Error('Choose an image of your signature.');
    const bmp = await createImageBitmap(f);
    c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3;
      if (v > 235) d.data[i + 3] = 0; // near-white -> transparent
    }
    ctx.putImageData(d, 0, 0);
  }
  const trimmed = trimCanvas(c);
  if (!trimmed) throw new Error('The signature is empty.');
  return trimmed;
}

$('#sig-place').addEventListener('click', async () => {
  try {
    const c = await buildSignature();
    const blob = await canvasToBlob(c, 'image/png');
    sign.sig = { bytes: new Uint8Array(await blob.arrayBuffer()), url: c.toDataURL('image/png'), aspect: c.height / c.width };
    if (!sign.overlay) {
      sign.overlay = document.createElement('div');
      sign.overlay.className = 'sig-overlay';
      sign.overlay.innerHTML = '<img alt="Signature">';
      stage.appendChild(sign.overlay);
      setupOverlayDrag();
    }
    sign.overlay.querySelector('img').src = sign.sig.url;
    positionOverlay();
    $('#sig-apply').disabled = false;
    setStatus($('#sign-status'), 'Drag the signature into place, then click "Add to this page".');
  } catch (e) { setStatus($('#sign-status'), e.message, 'err'); }
});

$('#sig-size').addEventListener('input', positionOverlay);

function overlaySize() {
  const w = parseInt($('#sig-size').value, 10) / 100; // fraction of the page width
  const h = w * sign.sig.aspect * (signCanvas.width / signCanvas.height);
  return { w, h };
}

function positionOverlay() {
  if (!sign.overlay || !sign.sig) return;
  const { w, h } = overlaySize();
  sign.pos.x = Math.min(Math.max(0, sign.pos.x), Math.max(0, 1 - w));
  sign.pos.y = Math.min(Math.max(0, sign.pos.y), Math.max(0, 1 - h));
  Object.assign(sign.overlay.style, {
    left: sign.pos.x * 100 + '%', top: sign.pos.y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%',
  });
}

function setupOverlayDrag() {
  let start = null;
  sign.overlay.addEventListener('pointerdown', e => {
    e.preventDefault();
    sign.overlay.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, pos: { ...sign.pos } };
  });
  sign.overlay.addEventListener('pointermove', e => {
    if (!start) return;
    const r = signCanvas.getBoundingClientRect();
    sign.pos.x = start.pos.x + (e.clientX - start.x) / r.width;
    sign.pos.y = start.pos.y + (e.clientY - start.y) / r.height;
    positionOverlay();
  });
  ['pointerup', 'pointercancel'].forEach(ev => sign.overlay.addEventListener(ev, () => { start = null; }));
}

$('#sig-apply').addEventListener('click', async () => {
  const status = $('#sign-status');
  try {
    const { degrees } = await getPdfLib();
    const doc = await loadPdfLibDoc(currentBytes());
    const page = doc.getPage(sign.page - 1);
    const img = await doc.embedPng(sign.sig.bytes);
    const cb = page.getCropBox();
    const rot = ((page.getRotation().angle % 360) + 360) % 360;
    const W = cb.width, H = cb.height;
    const [vw, vh] = rot % 180 === 0 ? [W, H] : [H, W]; // size as the page is displayed
    const { w, h } = overlaySize();
    const a = sign.pos.x * vw, b = sign.pos.y * vh, iw = w * vw, ih = h * vh;
    // convert displayed (top-left) coordinates to PDF coordinates, honouring page rotation
    let x, y;
    if (rot === 0) { x = a; y = H - b - ih; }
    else if (rot === 90) { x = b + ih; y = a; }
    else if (rot === 180) { x = W - a; y = b + ih; }
    else { x = W - b - ih; y = H - a; }
    page.drawImage(img, { x: cb.x + x, y: cb.y + y, width: iw, height: ih, rotate: degrees(rot) });
    sign.history.push(await doc.save());
    await reloadSignDoc();
    setStatus(status, 'Signature added. Add another one or download the PDF.', 'ok');
  } catch (e) {
    console.error(e);
    setStatus(status, 'Error: ' + e.message, 'err');
  }
});

$('#sig-undo').addEventListener('click', async () => {
  if (sign.history.length > 1) sign.history.pop();
  await reloadSignDoc();
});

$('#sig-download').addEventListener('click', () => {
  downloadBlob(new Blob([currentBytes()], { type: 'application/pdf' }), baseName(sign.file.name) + '-signed.pdf');
});

window.addEventListener('resize', positionOverlay);

setupTabs($('#pdf-app'), name => { if (name === 'sign' && sign.pdf) setupPad(); });
