// ===== Shared: QR code drawing and payment QR formats (SPAYD, EPC) =====
import qrcode from 'https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode.mjs';
import { stringToBytes as utf8 } from 'https://cdn.jsdelivr.net/npm/qrcode-generator@2.0.4/dist/qrcode_UTF8.mjs';

qrcode.stringToBytes = utf8; // full Unicode (UTF-8) text

// Returns the QR matrix: { size, dark(r, c) }
export function makeQr(text, ecl = 'M') {
  const qr = qrcode(0, ecl);
  qr.addData(text, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  return { size, dark: (r, c) => qr.isDark(r, c) };
}

export function drawQr(canvas, text, { ecl = 'M', px = 512, margin = 4, fg = '#000000', bg = '#ffffff', rounded = false } = {}) {
  const m = makeQr(text, ecl);
  const total = m.size + margin * 2;
  const cell = Math.max(1, Math.floor(px / total));
  const dim = cell * total;
  canvas.width = canvas.height = dim;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, dim, dim);
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, dim, dim); }
  ctx.fillStyle = fg;
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (!m.dark(r, c)) continue;
    const x = (c + margin) * cell, y = (r + margin) * cell;
    if (rounded) {
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, cell, cell, cell * 0.38) : ctx.rect(x, y, cell, cell);
      ctx.fill();
    } else ctx.fillRect(x, y, cell, cell);
  }
  return { modules: m.size, dim };
}

export function qrSvg(text, { ecl = 'M', margin = 4, fg = '#000000', bg = '#ffffff' } = {}) {
  const m = makeQr(text, ecl);
  const total = m.size + margin * 2;
  let path = '';
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (m.dark(r, c)) path += `M${c + margin} ${r + margin}h1v1h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">` +
    (bg ? `<rect width="${total}" height="${total}" fill="${bg}"/>` : '') +
    `<path d="${path}" fill="${fg}"/></svg>`;
}

// ---------- Payment QR codes ----------

// Remainder mod 97 of a long number given as a string
function mod97(digits) {
  let rem = 0;
  for (let i = 0; i < digits.length; i += 7) rem = parseInt(rem + digits.slice(i, i + 7), 10) % 97;
  return rem;
}

// Check a Czech account number part (weighted sum mod 11)
function validCzPart(num) {
  const w = [6, 3, 7, 9, 10, 5, 8, 4, 2, 1];
  const s = num.padStart(10, '0');
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(s[i], 10) * w[i];
  return sum % 11 === 0;
}

// "19-2000145399/0800" (Czech) or any IBAN -> { iban } | { error }
export function toIban(input) {
  const raw = String(input || '').replace(/\s+/g, '').toUpperCase();
  if (!raw) return { error: 'Enter an IBAN or account number.' };
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(raw)) {
    const re = raw.slice(4) + raw.slice(0, 4);
    const digits = re.replace(/[A-Z]/g, ch => String(ch.charCodeAt(0) - 55));
    return mod97(digits) === 1 ? { iban: raw } : { error: 'This IBAN has an invalid checksum. Please check it.' };
  }
  const m = raw.match(/^(?:(\d{1,6})-)?(\d{2,10})\/(\d{4})$/);
  if (!m) return { error: 'Enter an IBAN (e.g. DE89 3704 0044 0532 0130 00) or a Czech account number (123456789/0800).' };
  const [, prefix = '', number, bank] = m;
  if ((prefix && !validCzPart(prefix)) || !validCzPart(number)) return { error: 'This account number does not look valid. Please check it.' };
  const bban = bank + prefix.padStart(6, '0') + number.padStart(10, '0');
  const check = 98 - mod97(bban + '123500'); // C=12, Z=35, 00
  return { iban: 'CZ' + String(check).padStart(2, '0') + bban };
}

const stripAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// Banks reliably accept only basic characters: no accents, no asterisk
const clean = (s, max) => stripAccents(s).replace(/[‐-―]/g, '-').replace(/[^\x20-\x7E]/g, '').replace(/\*/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

// Czech "QR Platba" (SPAYD) payload. due = 'YYYY-MM-DD'
export function spayd({ iban, amount, vs, ss, ks, message, due, name, currency = 'CZK' }) {
  const parts = ['SPD', '1.0', 'ACC:' + iban];
  if (amount > 0) parts.push('AM:' + Number(amount).toFixed(2));
  parts.push('CC:' + currency);
  if (due) parts.push('DT:' + due.replace(/-/g, ''));
  if (message) parts.push('MSG:' + clean(message, 60));
  if (name) parts.push('RN:' + clean(name, 35));
  if (vs) parts.push('X-VS:' + String(vs).replace(/\D/g, '').slice(0, 10));
  if (ss) parts.push('X-SS:' + String(ss).replace(/\D/g, '').slice(0, 10));
  if (ks) parts.push('X-KS:' + String(ks).replace(/\D/g, '').slice(0, 10));
  return parts.join('*');
}

// European Payments Council QR (SEPA credit transfer, "GiroCode"); EUR only
export function epc({ iban, bic = '', name, amount, message = '' }) {
  const lines = ['BCD', '002', '1', 'SCT', clean(bic, 11).replace(/\s/g, ''), clean(name, 70), iban,
    amount > 0 ? 'EUR' + Number(amount).toFixed(2) : '', '', '', clean(message, 140)];
  return lines.join('\n').replace(/\n+$/, '');
}
