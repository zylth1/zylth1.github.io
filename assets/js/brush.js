// ===== Touch-up editor: a soft brush that adds back or erases parts of the cutout =====
// The mask is the alpha channel of the result. "base" is what the AI produced, "mask" is
// what it is now; everything the user added (mask above base) glows red.

const RED = [255, 30, 60];
const UNDO_LIMIT = 30;

const CSS = `
  .brush-dlg { width: min(1100px, 96vw); height: 92vh; max-width: none; max-height: none; padding: 0;
    border: 1px solid var(--line-strong); border-radius: 16px; background: var(--surface); color: var(--text); }
  .brush-dlg[open] { display: flex; flex-direction: column; }
  .brush-dlg::backdrop { background: rgba(0,0,0,.6); }
  .brush-bar { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; padding: 10px 14px; }
  .brush-bar label { display: flex; align-items: center; gap: 8px; margin: 0; font-size: .9rem; }
  .brush-bar input[type=range] { width: 110px; }
  .brush-bar .btn { padding: 8px 14px; min-height: 0; }
  .brush-bar .tool.active { background: var(--primary-soft); border-color: var(--primary); }
  .brush-end { margin-left: auto; display: flex; gap: 10px; }
  .brush-stage { flex: 1; min-height: 0; overflow: auto; display: flex; border-block: 1px solid var(--line);
    overscroll-behavior: contain; user-select: none; }
  .brush-stage.can-pan, .brush-stage.can-pan canvas { cursor: grab; }
  .brush-stage.panning, .brush-stage.panning canvas { cursor: grabbing; }
  .brush-stage canvas { margin: auto; flex: none; touch-action: none; cursor: crosshair; display: block; }
  .brush-ring { position: fixed; pointer-events: none; border: 2px solid #fff; border-radius: 50%;
    box-shadow: 0 0 0 1px #000; transform: translate(-50%, -50%); display: none; }
  .brush-hint { font-size: .85rem; color: var(--muted); padding: 8px 14px; margin: 0; }
`;

let dlg;

function build() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  dlg = document.createElement('dialog');
  dlg.className = 'brush-dlg';
  dlg.setAttribute('aria-label', 'Fix the cutout with a brush');
  dlg.innerHTML = `
    <div class="brush-bar">
      <button class="btn btn-secondary tool" data-tool="add">Add back</button>
      <button class="btn btn-secondary tool" data-tool="erase">Erase</button>
      <button class="btn btn-secondary tool" data-tool="move">Move</button>
      <label>Size <input type="range" data-k="size" min="8" max="200" value="50"></label>
      <label>Softness <input type="range" data-k="soft" min="0" max="100" value="70"></label>
      <label>Zoom <input type="range" data-k="zoom" min="100" max="800" value="100"></label>
      <label><input type="checkbox" data-k="red" checked> Red highlight</label>
      <button class="btn btn-secondary" data-act="undo">Undo</button>
      <button class="btn btn-secondary" data-act="reset">Reset to AI result</button>
      <div class="brush-end">
        <button class="btn btn-secondary" data-act="cancel">Cancel</button>
        <button class="btn" data-act="apply">Apply</button>
      </div>
    </div>
    <div class="brush-stage"><canvas></canvas></div>
    <p class="brush-hint">Paint over what is missing: the photo comes back, tinted red. Faded areas are removed from the picture. Use Erase for leftover background. Mouse wheel zooms, drag with the right or middle button (or hold Space) to move.</p>
    <div class="brush-ring"></div>`;
  document.body.append(dlg);
}

function alphaOf(bitmap) {
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const a = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
  return a;
}

// Resolves with the new cutout (ImageBitmap), or null when the user cancels.
export function editCutout(original, aiCutout, cutout) {
  if (!dlg) build();
  const w = aiCutout.width, h = aiCutout.height;
  const stage = dlg.querySelector('.brush-stage');
  const canvas = stage.querySelector('canvas');
  const ring = dlg.querySelector('.brush-ring');
  const ctx = canvas.getContext('2d');
  const input = k => dlg.querySelector(`[data-k=${k}]`);

  canvas.width = w;
  canvas.height = h;
  ctx.drawImage(original, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;
  const view = ctx.createImageData(w, h);
  const base = alphaOf(aiCutout);
  const mask = alphaOf(cutout);

  const undo = [];
  let tool = 'add';
  let last = null;      // previous point of the running stroke
  let before = null;    // mask as it was when the stroke started
  let box = null;       // area touched by the running stroke
  let pan = null;
  let zoom = 1;
  let space = false;

  function paint(x0, y0, x1, y1) {
    const v = view.data;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const p = y * w + x, i = p * 4;
        const m = mask[p] / 255;
        // removed parts stay faintly visible over a checkerboard, so you can see what to add
        const bg = ((x >> 4) + (y >> 4)) & 1 ? 205 : 245;
        const show = 0.4 + 0.6 * m;
        // a light tint only, the photo underneath has to stay readable
        const red = input('red').checked ? Math.max(0, mask[p] - base[p]) / 255 * 0.28 : 0;
        for (let c = 0; c < 3; c++) {
          const px = src[i + c] * show + bg * (1 - show);
          v[i + c] = px * (1 - red) + RED[c] * red;
        }
        v[i + 3] = 255;
      }
    }
    ctx.putImageData(view, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }

  // Soft round brush along the segment a-b. Max/min instead of adding up keeps the edge soft.
  function stroke(a, b) {
    const scale = w / canvas.getBoundingClientRect().width;
    const r = Math.max(1, input('size').value / 2 * scale);
    const hard = 1 - input('soft').value / 100;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - r)), x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x) + r));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - r)), y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y) + r));
    if (x0 >= x1 || y0 >= y1) return;
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const t = len2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2)) : 0;
        const d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy) / r;
        if (d >= 1) continue;
        let s = d <= hard ? 1 : (1 - d) / (1 - hard);
        s = s * s * (3 - 2 * s) * 255;
        const p = y * w + x;
        if (tool === 'add') { if (s > mask[p]) mask[p] = s; }
        else if (255 - s < mask[p]) mask[p] = 255 - s;
      }
    }
    paint(x0, y0, x1, y1);
    box = box ? [Math.min(box[0], x0), Math.min(box[1], y0), Math.max(box[2], x1), Math.max(box[3], y1)] : [x0, y0, x1, y1];
  }

  // Remember only the changed rectangle, so undo stays small even for large photos.
  function remember(old, [x0, y0, x1, y1]) {
    const data = new Uint8ClampedArray((x1 - x0) * (y1 - y0));
    for (let y = y0; y < y1; y++) data.set(old.subarray(y * w + x0, y * w + x1), (y - y0) * (x1 - x0));
    undo.push({ box: [x0, y0, x1, y1], data });
    if (undo.length > UNDO_LIMIT) undo.shift();
  }

  function undoLast() {
    const step = undo.pop();
    if (!step) return;
    const [x0, y0, x1, y1] = step.box;
    for (let y = y0; y < y1; y++) mask.set(step.data.subarray((y - y0) * (x1 - x0), (y - y0 + 1) * (x1 - x0)), y * w + x0);
    paint(x0, y0, x1, y1);
  }

  function fit() {
    const k = Math.min((stage.clientWidth - 2) / w, (stage.clientHeight - 2) / h) * zoom;
    canvas.style.width = `${w * k}px`;
    canvas.style.height = `${h * k}px`;
  }

  // Zoom so that the spot of the photo under (cx, cy) stays where it is.
  function zoomTo(value, cx, cy) {
    const a = canvas.getBoundingClientRect();
    const fx = (cx - a.left) / a.width, fy = (cy - a.top) / a.height;
    zoom = Math.max(1, Math.min(8, value));
    fit();
    const b = canvas.getBoundingClientRect();
    stage.scrollLeft += b.left + fx * b.width - cx;
    stage.scrollTop += b.top + fy * b.height - cy;
    input('zoom').value = Math.round(zoom * 100);
  }

  function setTool(name) {
    tool = name;
    dlg.querySelectorAll('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === name));
    stage.classList.toggle('can-pan', name === 'move');
    if (name === 'move') ring.style.display = 'none';
  }

  const point = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * w / r.width, y: (e.clientY - r.top) * h / r.height };
  };
  const showRing = e => {
    if (tool === 'move') return;
    const s = `${input('size').value}px`;
    Object.assign(ring.style, { display: 'block', width: s, height: s, left: `${e.clientX}px`, top: `${e.clientY}px` });
  };

  // Left button paints; right or middle button, Space or the Move tool drag the picture.
  stage.onpointerdown = e => {
    if (!e.isPrimary || e.button > 2) return;
    const wantsPan = e.button !== 0 || tool === 'move' || space;
    if (!wantsPan && e.target !== canvas) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    if (wantsPan) {
      pan = { x: e.clientX + stage.scrollLeft, y: e.clientY + stage.scrollTop };
      stage.classList.add('panning');
      ring.style.display = 'none';
      return;
    }
    before = mask.slice();
    box = null;
    last = point(e);
    stroke(last, last);
    showRing(e);
  };
  stage.onpointermove = e => {
    if (!e.isPrimary) return;
    if (pan) { stage.scrollLeft = pan.x - e.clientX; stage.scrollTop = pan.y - e.clientY; return; }
    showRing(e);
    if (!last) return;
    const p = point(e);
    stroke(last, p);
    last = p;
  };
  stage.onpointerup = stage.onpointercancel = e => {
    if (!e.isPrimary) return;
    if (before && box) remember(before, box);
    before = last = pan = null;
    stage.classList.remove('panning');
    if (e.pointerType !== 'mouse') ring.style.display = 'none';
  };
  stage.onpointerleave = () => { ring.style.display = 'none'; };
  stage.oncontextmenu = e => e.preventDefault();
  stage.onauxclick = e => e.preventDefault();
  stage.onwheel = e => {
    e.preventDefault();
    const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    zoomTo(zoom * Math.exp(-delta * 0.0015), e.clientX, e.clientY);
  };

  return new Promise(resolve => {
    let result = null;
    dlg.onclick = async e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tool) setTool(b.dataset.tool);
      else if (b.dataset.act === 'undo') undoLast();
      else if (b.dataset.act === 'reset') {
        remember(mask, [0, 0, w, h]);
        mask.set(base);
        paint(0, 0, w, h);
      } else if (b.dataset.act === 'cancel') dlg.close();
      else {
        const out = new ImageData(new Uint8ClampedArray(src), w, h);
        for (let p = 0; p < mask.length; p++) out.data[p * 4 + 3] = mask[p];
        result = await createImageBitmap(out);
        dlg.close();
      }
    };
    const holdSpace = on => {
      space = on;
      stage.classList.toggle('can-pan', on || tool === 'move');
      if (on) ring.style.display = 'none';
    };
    // preventDefault on both events, otherwise Space also presses the focused button
    dlg.onkeydown = e => {
      if (e.code === 'Space') { e.preventDefault(); holdSpace(true); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoLast(); }
    };
    dlg.onkeyup = e => { if (e.code === 'Space') { e.preventDefault(); holdSpace(false); } };
    input('zoom').oninput = () => {
      const r = stage.getBoundingClientRect();
      zoomTo(input('zoom').value / 100, r.left + r.width / 2, r.top + r.height / 2);
    };
    input('red').onchange = () => paint(0, 0, w, h);
    const onResize = () => fit();
    addEventListener('resize', onResize);
    dlg.onclose = () => {
      removeEventListener('resize', onResize);
      ring.style.display = 'none';
      stage.classList.remove('can-pan', 'panning');
      resolve(result);
    };
    input('zoom').value = 100;
    setTool('add');
    dlg.showModal();
    fit();
    paint(0, 0, w, h);
  });
}
