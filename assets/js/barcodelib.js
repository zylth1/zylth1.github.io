// ===== Barcode encoders: EAN-13, EAN-8, UPC-A and Code 128 =====
// Each encoder returns { bars: '0101…' (one character per module), text, guards }.
// "guards" lists module ranges whose bars run down into the text (EAN/UPC guard bars).

// ---------- EAN / UPC ----------
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map(p => [...p].map(b => (b === '1' ? '0' : '1')).join(''));
const G = R.map(p => [...p].reverse().join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

// Check digit shared by EAN-8, EAN-13 and UPC-A: weights 3,1,3… from the right
export function eanCheck(digits) {
  let sum = 0;
  [...digits].reverse().forEach((d, i) => { sum += +d * (i % 2 ? 1 : 3); });
  return String((10 - (sum % 10)) % 10);
}

// Accepts the code with or without its check digit; returns the full code or an error
function withCheck(input, len, name) {
  const s = input.replace(/[\s-]/g, '');
  if (!/^\d*$/.test(s)) return { error: `${name} codes can only contain digits.` };
  if (s.length === len - 1) return { code: s + eanCheck(s), added: true };
  if (s.length === len) {
    const want = eanCheck(s.slice(0, -1));
    if (s.at(-1) !== want) return { error: `The last digit should be ${want}: that is the check digit for ${s.slice(0, -1)}.` };
    return { code: s };
  }
  return { error: `${name} needs ${len - 1} digits (the check digit is added for you) or all ${len}.` };
}

function ean13Bars(code) {
  const parity = PARITY[+code[0]];
  let bars = '101';
  for (let i = 1; i <= 6; i++) bars += (parity[i - 1] === 'L' ? L : G)[+code[i]];
  bars += '01010';
  for (let i = 7; i <= 12; i++) bars += R[+code[i]];
  return bars + '101';
}

export function ean13(input) {
  const r = withCheck(input, 13, 'EAN-13');
  if (r.error) return r;
  const c = r.code;
  return {
    bars: ean13Bars(c), code: c, added: r.added, quiet: [11, 7],
    guards: [[0, 3], [45, 50], [92, 95]],
    labels: [{ text: c[0], at: -6 }, { text: c.slice(1, 7), from: 3, to: 45 }, { text: c.slice(7), from: 50, to: 92 }],
  };
}

export function upca(input) {
  const r = withCheck(input, 12, 'UPC-A');
  if (r.error) return r;
  const c = r.code;
  return {
    bars: ean13Bars('0' + c), code: c, added: r.added, quiet: [9, 9],
    guards: [[0, 10], [45, 50], [85, 95]],
    labels: [{ text: c[0], at: -5 }, { text: c.slice(1, 6), from: 10, to: 45 }, { text: c.slice(6, 11), from: 50, to: 85 }, { text: c[11], at: 100 }],
  };
}

export function ean8(input) {
  const r = withCheck(input, 8, 'EAN-8');
  if (r.error) return r;
  const c = r.code;
  let bars = '101';
  for (let i = 0; i < 4; i++) bars += L[+c[i]];
  bars += '01010';
  for (let i = 4; i < 8; i++) bars += R[+c[i]];
  bars += '101';
  return {
    bars, code: c, added: r.added, quiet: [7, 7],
    guards: [[0, 3], [31, 36], [64, 67]],
    labels: [{ text: c.slice(0, 4), from: 3, to: 31 }, { text: c.slice(4), from: 36, to: 64 }],
  };
}

// ---------- Code 128 ----------
// Bar/space widths of the 107 symbols (values 0–105, then the stop pattern)
const C128 = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
  '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
  '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
  '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
  '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
  '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
  '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
  '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
  '114131 311141 411131 211412 211214 211232 2331112').split(' ');
const START_B = 104, START_C = 105, CODE_B = 100, CODE_C = 99;

// Symbol values: set B for text, set C (two digits per symbol) for runs of digits
export function code128Values(text) {
  const vals = [];
  let set = null, i = 0;
  const n = text.length;
  const useB = () => { if (set !== 'B') { vals.push(set === null ? START_B : CODE_B); set = 'B'; } };
  while (i < n) {
    let run = 0;
    while (i + run < n && text[i + run] >= '0' && text[i + run] <= '9') run++;
    const atStart = set === null, atEnd = i + run === n;
    const need = atStart && atEnd ? 2 : atStart || atEnd ? 4 : 6;
    if (run >= need && set !== 'C') {
      if (run % 2) { useB(); vals.push(text.charCodeAt(i) - 32); i++; run--; }
      vals.push(set === null ? START_C : CODE_C); set = 'C';
    }
    if (set === 'C' && run >= 2) {
      for (; run >= 2; run -= 2, i += 2) vals.push(+text.substr(i, 2));
      continue;
    }
    useB();
    vals.push(text.charCodeAt(i) - 32);
    i++;
  }
  let sum = vals[0];
  for (let k = 1; k < vals.length; k++) sum += k * vals[k];
  vals.push(sum % 103);
  return vals;
}

export function code128(input) {
  const text = input;
  if (!text) return { error: 'Type some text or a number.' };
  const bad = [...text].find(ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) > 126);
  if (bad) return { error: `Code 128 can't hold "${bad}". Use English letters, digits and common symbols only (no accents or emoji).` };
  if (text.length > 80) return { error: 'That is too long for a barcode scanners can read. Keep it under 80 characters.' };
  const widths = [...code128Values(text).map(v => C128[v]), C128[106]].join('');
  let bars = '';
  [...widths].forEach((w, k) => { bars += (k % 2 ? '0' : '1').repeat(+w); });
  return { bars, code: text, quiet: [10, 10], guards: [], labels: [{ text, from: 0, to: bars.length }] };
}

export const TYPES = { ean13, ean8, upca, code128 };

// ---------- Drawing ----------
// Layout in modules; the caller scales it.
function layout(b, { height, showText }) {
  const [ql, qr] = b.quiet;
  const textH = showText ? 11 : 0;
  return { ql, width: ql + b.bars.length + qr, height: height + (showText ? (b.guards.length ? 6 : textH) : 0), barH: height, textH };
}

function runs(bars) {
  const out = [];
  for (let i = 0; i < bars.length; i++) {
    if (bars[i] !== '1') continue;
    let j = i;
    while (bars[j + 1] === '1') j++;
    out.push([i, j - i + 1]);
    i = j;
  }
  return out;
}
const inGuard = (b, x) => b.guards.some(([s, e]) => x >= s && x < e);

export function barcodeSvg(b, { height = 60, showText = true, fg = '#000000', bg = '#ffffff', module = 2 } = {}) {
  const L = layout(b, { height, showText });
  const H = showText ? height + (b.guards.length ? 11 : 13) : height;
  const rects = runs(b.bars).map(([x, w]) => {
    const h = showText && b.guards.length && !inGuard(b, x) ? height - 5 : height;
    return `<rect x="${L.ql + x}" y="0" width="${w}" height="${h}"/>`;
  }).join('');
  const font = 'font-family="ui-monospace,Consolas,Menlo,monospace" font-size="9" text-anchor="middle"';
  const texts = showText ? b.labels.map(l => {
    const cx = l.at !== undefined ? L.ql + l.at : L.ql + (l.from + l.to) / 2;
    const spread = l.at === undefined && b.guards.length ? ` textLength="${(l.to - l.from) - 4}" lengthAdjust="spacing"` : '';
    return `<text x="${cx}" y="${H - 2}"${spread}>${l.text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</text>`;
  }).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.width} ${H}" width="${L.width * module}" height="${H * module}" shape-rendering="crispEdges">` +
    `<rect width="100%" height="100%" fill="${bg}"/><g fill="${fg}">${rects}</g>` +
    (texts ? `<g fill="${fg}" ${font}>${texts}</g>` : '') + '</svg>';
}

export function drawBarcode(canvas, b, { height = 60, showText = true, fg = '#000000', bg = '#ffffff', module = 2 } = {}) {
  const L = layout(b, { height, showText });
  const H = showText ? height + (b.guards.length ? 11 : 13) : height;
  canvas.width = L.width * module;
  canvas.height = H * module;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  for (const [x, w] of runs(b.bars)) {
    const h = showText && b.guards.length && !inGuard(b, x) ? height - 5 : height;
    ctx.fillRect((L.ql + x) * module, 0, w * module, h * module);
  }
  if (!showText) return;
  ctx.font = `${9 * module}px ui-monospace, Consolas, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const l of b.labels) {
    const cx = (l.at !== undefined ? L.ql + l.at : L.ql + (l.from + l.to) / 2) * module;
    if (l.at === undefined && b.guards.length) {
      // spread the digits evenly under their half of the code
      const chars = [...l.text], span = (l.to - l.from - 4) * module, step = span / chars.length;
      const x0 = (L.ql + l.from + 2) * module + step / 2;
      chars.forEach((ch, k) => ctx.fillText(ch, x0 + k * step, (H - 2) * module));
    } else {
      ctx.fillText(l.text, cx, (H - 2) * module, (l.to !== undefined ? l.to - l.from : 20) * module);
    }
  }
}
