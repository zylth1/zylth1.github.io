// ===== Image tools =====
import { $, esc, formatBytes, downloadBlob, downloadMany, baseName, setStatus, setProgress, makeDropzone, loadScript, canvasToBlob, plural } from './common.js?v=11';

const HEIC_LIB = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

let items = [];
let results = [];
let nextId = 1;

const isHeic = f => /heic|heif/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

// Returns a blob the browser can display (HEIC is converted to JPG)
async function displayableBlob(item) {
  if (item.displayBlob) return item.displayBlob;
  if (isHeic(item.file)) {
    try { await createImageBitmap(item.file); item.displayBlob = item.file; } // Safari decodes HEIC natively
    catch {
      await loadScript(HEIC_LIB);
      let out = await window.heic2any({ blob: item.file, toType: 'image/jpeg', quality: 0.95 });
      if (Array.isArray(out)) out = out[0];
      item.displayBlob = out;
    }
  } else item.displayBlob = item.file;
  return item.displayBlob;
}

async function decode(item) {
  const blob = await displayableBlob(item);
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch {
    // fallback via <img> (e.g. some BMP/ICO files)
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
}

const dims = src => [src.naturalWidth || src.width, src.naturalHeight || src.height];

async function makeThumb(item) {
  try {
    const bmp = await decode(item);
    const [w, h] = dims(bmp);
    item.w = w; item.h = h;
    const s = 96 / Math.max(w, h);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    item.thumb = c.toDataURL('image/jpeg', 0.7);
    bmp.close?.();
  } catch (e) {
    console.error(e);
    item.error = 'This format could not be opened.';
  }
  renderList();
}

function renderList() {
  $('#list').innerHTML = items.map(it => `
    <li class="file-item">
      ${it.thumb ? `<img class="thumb" src="${it.thumb}" alt="">` : `<div class="thumb">${it.error ? '⚠' : '…'}</div>`}
      <div class="meta"><div class="name">${esc(it.file.name)}</div>
        <div class="sub">${formatBytes(it.file.size)}${it.w ? ` · ${it.w} × ${it.h} px` : ''}${it.crop ? ' · <b>cropped</b>' : ''}${it.error ? ' · ' + it.error : ''}</div></div>
      <div class="tools">
        <button class="btn btn-secondary btn-sm" data-act="crop" data-id="${it.id}" ${it.thumb ? '' : 'disabled'}>✂ Crop</button>
        <button class="btn btn-danger btn-sm" data-act="del" data-id="${it.id}" title="Odebrat">✕</button>
      </div>
    </li>`).join('');
  $('#run').disabled = !items.some(i => !i.error);
}

makeDropzone($('#drop'), files => {
  for (const f of files) {
    if (!/^image\//.test(f.type) && !isHeic(f)) continue;
    const it = { id: nextId++, file: f, crop: null };
    items.push(it);
    makeThumb(it);
  }
  renderList();
});

$('#list').addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const it = items.find(i => i.id === +b.dataset.id);
  if (b.dataset.act === 'del') { items = items.filter(i => i !== it); renderList(); }
  if (b.dataset.act === 'crop') openCrop(it);
});

$('#clear').addEventListener('click', () => {
  items = []; results = [];
  renderList();
  $('#results-card').classList.add('hide');
  setStatus($('#status'), '');
});

// ---- settings ----
const quality = $('#quality');
quality.addEventListener('input', () => { $('#quality-val').textContent = quality.value; });

function updateSettingsUI() {
  const fmt = $('#out-format').value;
  $('#quality-field').classList.toggle('hide', fmt === 'image/png');
  const mode = $('#resize-mode').value;
  $('#resize-value-field').classList.toggle('hide', mode === 'none');
  $('#resize-presets').classList.toggle('hide', mode === 'percent');
  $('#resize-label').textContent = mode === 'percent' ? 'Percent' : 'Pixels';
  if (mode === 'percent' && +$('#resize-value').value > 100) $('#resize-value').value = 50;
  if (mode !== 'percent' && +$('#resize-value').value <= 100) $('#resize-value').value = 1920;
}
$('#out-format').addEventListener('change', updateSettingsUI);
$('#resize-mode').addEventListener('change', updateSettingsUI);
$('#resize-presets').addEventListener('click', e => {
  const b = e.target.closest('button[data-v]');
  if (b) $('#resize-value').value = b.dataset.v;
});
updateSettingsUI();

function targetSize(w, h) {
  const mode = $('#resize-mode').value;
  const v = Math.max(1, parseFloat($('#resize-value').value) || 0);
  if (mode === 'max') { const s = Math.min(1, v / Math.max(w, h)); return [w * s, h * s]; }
  if (mode === 'width') return [v, h * v / w];
  if (mode === 'percent') return [w * v / 100, h * v / 100];
  return [w, h];
}

function outputType(file) {
  const fmt = $('#out-format').value;
  if (fmt !== 'keep') return fmt;
  if (EXT[file.type]) return file.type;
  return isHeic(file) ? 'image/jpeg' : 'image/png';
}

// High-quality downscale: halve step by step, then scale to the target size
function resizeTo(src, sx, sy, sw, sh, tw, th) {
  let cur = src, cx = sx, cy = sy, cw = sw, ch = sh;
  while (cw / 2 >= tw && ch / 2 >= th) {
    const c = document.createElement('canvas');
    c.width = Math.round(cw / 2); c.height = Math.round(ch / 2);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, c.width, c.height);
    cur = c; cx = 0; cy = 0; cw = c.width; ch = c.height;
  }
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, tw, th);
  return out;
}

async function processItem(it) {
  const src = await decode(it);
  const [W, H] = dims(src);
  const c = it.crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.round(c.x * W), sy = Math.round(c.y * H);
  const sw = Math.max(1, Math.round(c.w * W)), sh = Math.max(1, Math.round(c.h * H));
  let [tw, th] = targetSize(sw, sh);
  tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
  const type = outputType(it.file);
  const canvas = resizeTo(src, sx, sy, sw, sh, tw, th);
  src.close?.();
  if (type === 'image/jpeg') {
    // JPG has no transparency: fill with the background color
    const bg = document.createElement('canvas');
    bg.width = tw; bg.height = th;
    const ctx = bg.getContext('2d');
    ctx.fillStyle = $('#bg-color').value;
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(canvas, 0, 0);
    return { blob: await canvasToBlob(bg, type, quality.value / 100), tw, th, type };
  }
  return { blob: await canvasToBlob(canvas, type, quality.value / 100), tw, th, type };
}

$('#run').addEventListener('click', async () => {
  const status = $('#status'), prog = $('#progress'), btn = $('#run');
  btn.disabled = true;
  results = [];
  const todo = items.filter(i => !i.error);
  let saved = 0;
  try {
    for (let n = 0; n < todo.length; n++) {
      const it = todo[n];
      setStatus(status, `Processing ${n + 1} of ${todo.length}: ${it.file.name}`);
      setProgress(prog, n / todo.length);
      try {
        const r = await processItem(it);
        // Safari may not encode WebP, in which case the browser returns PNG
        const ext = EXT[r.blob.type] || EXT[r.type];
        results.push({ name: `${baseName(it.file.name)}.${ext}`, blob: r.blob, orig: it.file.size, w: r.tw, h: r.th });
        saved += it.file.size - r.blob.size;
      } catch (e) {
        console.error(e);
        results.push({ name: it.file.name, error: e.message || 'Conversion failed' });
      }
    }
    setProgress(prog, 1);
    renderResults();
    const ok = results.filter(r => !r.error);
    if (ok.length === 1) downloadBlob(ok[0].blob, ok[0].name);
    else if (ok.length > 1) await downloadMany(ok, 'images.zip');
    setStatus(status, `Done: ${plural(ok.length, 'image')}${saved > 0 ? `, ${formatBytes(saved)} saved` : ''}.`, 'ok');
  } finally {
    btn.disabled = false;
    setTimeout(() => setProgress(prog, null), 800);
  }
});

function renderResults() {
  $('#results-card').classList.toggle('hide', !results.length);
  $('#results').innerHTML = results.map((r, i) => r.error
    ? `<li class="file-item result-item"><div class="thumb">⚠</div><div class="meta"><div class="name">${esc(r.name)}</div><div class="sub">${esc(r.error)}</div></div></li>`
    : `<li class="file-item result-item"><div class="thumb">✅</div>
        <div class="meta"><div class="name">${esc(r.name)}</div>
        <div class="sub">${r.w} × ${r.h} px · ${formatBytes(r.orig)} → <b>${formatBytes(r.blob.size)}</b></div></div>
        <div class="tools"><button class="btn btn-secondary btn-sm" data-i="${i}">Download</button></div></li>`).join('');
  $('#zip-all').classList.toggle('hide', results.filter(r => !r.error).length < 2);
}
$('#results').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]');
  if (b) { const r = results[+b.dataset.i]; downloadBlob(r.blob, r.name); }
});
$('#zip-all').addEventListener('click', () => downloadMany(results.filter(r => !r.error), 'images.zip'));

// ================= CROP =================
const modal = $('#crop-modal'), cropImg = $('#crop-img'), box = $('#crop-box'), wrap = $('#crop-wrap');
let cropItem = null, rect = null, ratio = 0, cropUrl = null;

async function openCrop(it) {
  cropItem = it;
  const blob = await displayableBlob(it);
  if (cropUrl) URL.revokeObjectURL(cropUrl);
  cropUrl = URL.createObjectURL(blob);
  cropImg.src = cropUrl;
  await cropImg.decode().catch(() => {});
  rect = it.crop ? { ...it.crop } : { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
  ratio = 0;
  modal.hidden = false;
  drawBox();
}

function drawBox() {
  Object.assign(box.style, { left: rect.x * 100 + '%', top: rect.y * 100 + '%', width: rect.w * 100 + '%', height: rect.h * 100 + '%' });
  if (cropItem?.w) $('#crop-size').textContent = `${Math.round(rect.w * cropItem.w)} × ${Math.round(rect.h * cropItem.h)} px`;
}

// aspect ratio in relative units (share of width / share of height)
const relRatio = () => ratio * cropItem.h / cropItem.w;

function applyRatio(r) {
  ratio = r;
  if (!r) return drawBox();
  const rr = relRatio();
  let w = rect.w, h = w / rr;
  if (h > 1) { h = 1; w = h * rr; }
  if (w > 1) { w = 1; h = w / rr; }
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  rect = { w, h, x: Math.min(Math.max(0, cx - w / 2), 1 - w), y: Math.min(Math.max(0, cy - h / 2), 1 - h) };
  drawBox();
}
$('#crop-ratios').addEventListener('click', e => {
  const b = e.target.closest('button[data-r]');
  if (b) applyRatio(parseFloat(b.dataset.r));
});

let drag = null;
box.addEventListener('pointerdown', e => {
  e.preventDefault();
  box.setPointerCapture(e.pointerId);
  drag = { handle: e.target.dataset.h || 'move', sx: e.clientX, sy: e.clientY, r: { ...rect } };
});
box.addEventListener('pointermove', e => {
  if (!drag) return;
  const b = wrap.getBoundingClientRect();
  const dx = (e.clientX - drag.sx) / b.width, dy = (e.clientY - drag.sy) / b.height;
  const r = { ...drag.r };
  const min = 0.02;
  if (drag.handle === 'move') {
    r.x = Math.min(Math.max(0, r.x + dx), 1 - r.w);
    r.y = Math.min(Math.max(0, r.y + dy), 1 - r.h);
  } else {
    // the opposite corner stays fixed
    let x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
    if (drag.handle.includes('w')) x0 = Math.min(Math.max(0, x0 + dx), x1 - min);
    if (drag.handle.includes('e')) x1 = Math.max(Math.min(1, x1 + dx), x0 + min);
    if (drag.handle.includes('n')) y0 = Math.min(Math.max(0, y0 + dy), y1 - min);
    if (drag.handle.includes('s')) y1 = Math.max(Math.min(1, y1 + dy), y0 + min);
    let w = x1 - x0, h = y1 - y0;
    if (ratio) {
      const rr = relRatio();
      h = w / rr;
      const maxH = drag.handle.includes('n') ? (drag.r.y + drag.r.h) : 1 - drag.r.y;
      if (h > maxH) { h = maxH; w = h * rr; }
      if (drag.handle.includes('w')) x0 = x1 - w; else x1 = x0 + w;
      if (drag.handle.includes('n')) y0 = y1 - h; else y1 = y0 + h;
    }
    Object.assign(r, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  rect = r;
  drawBox();
});
['pointerup', 'pointercancel'].forEach(ev => box.addEventListener(ev, () => { drag = null; }));

const closeCrop = () => { modal.hidden = true; cropItem = null; };
$('#crop-cancel').addEventListener('click', closeCrop);
modal.addEventListener('click', e => { if (e.target === modal) closeCrop(); });
$('#crop-ok').addEventListener('click', () => { cropItem.crop = { ...rect }; closeCrop(); renderList(); });
$('#crop-reset').addEventListener('click', () => { cropItem.crop = null; closeCrop(); renderList(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeCrop(); });
