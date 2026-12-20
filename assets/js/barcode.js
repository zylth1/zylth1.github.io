// ===== Barcode generator page =====
import { $, downloadBlob, canvasToBlob, store } from './common.js?v=14';
import { TYPES, barcodeSvg, drawBarcode } from './barcodelib.js?v=1';

const INFO = {
  ean13: { label: 'Number (12 or 13 digits)', example: '590123412345', numeric: true,
    help: 'Type 12 digits and the 13th (check digit) is added for you.' },
  upca: { label: 'Number (11 or 12 digits)', example: '03600029145', numeric: true,
    help: 'Type 11 digits and the 12th (check digit) is added for you.' },
  ean8: { label: 'Number (7 or 8 digits)', example: '9638507', numeric: true,
    help: 'Type 7 digits and the 8th (check digit) is added for you.' },
  code128: { label: 'Text or number', example: 'IVY-2026-0042', numeric: false,
    help: 'Letters, digits, spaces and symbols. Long runs of digits are packed tightly so the code stays short.' },
};

const saved = store.get('barcode', {});
if (saved.type in TYPES) $('#bc-type').value = saved.type;
if (typeof saved.text === 'string') $('#bc-text').value = saved.text;

let current = null;
const opts = () => ({
  fg: $('#bc-fg').value, bg: $('#bc-bg').value, showText: $('#bc-showtext').checked,
  height: +$('#bc-height').value,
});

function typeChanged(reset) {
  const t = INFO[$('#bc-type').value];
  $('#bc-label').textContent = t.label;
  $('#bc-help').textContent = t.help;
  $('#bc-text').inputMode = t.numeric ? 'numeric' : 'text';
  $('#bc-text').placeholder = t.example;
  if (reset) $('#bc-text').value = t.example;
}

function update() {
  const type = $('#bc-type').value;
  const r = TYPES[type]($('#bc-text').value);
  const canvas = $('#bc-canvas');
  $('#bc-err').textContent = r.error ? '⚠ ' + r.error : '';
  if (r.error) {
    current = null;
    canvas.style.opacity = 0.15;
    $('#bc-info').textContent = '';
  } else {
    current = r;
    drawBarcode(canvas, r, { ...opts(), module: 3 });
    canvas.style.opacity = 1;
    canvas.style.width = Math.min(canvas.width / 1.5, 520) + 'px';
    $('#bc-info').textContent = r.added ? `Check digit added: ${r.code}` : (type === 'code128' ? `${r.code.length} characters` : 'Check digit is correct.');
  }
  $('#dl-png').disabled = $('#dl-svg').disabled = !current;
  store.set('barcode', { type, text: $('#bc-text').value });
}

const fileName = ext => `barcode-${(current.code.replace(/[^\w-]+/g, '_').slice(0, 40) || 'code')}.${ext}`;

$('#bc-type').addEventListener('change', () => { typeChanged(true); update(); });
document.querySelector('#bc-app').addEventListener('input', update);
document.querySelector('#bc-app').addEventListener('change', update);

$('#dl-png').addEventListener('click', async () => {
  const c = document.createElement('canvas');
  drawBarcode(c, current, { ...opts(), module: +$('#bc-module').value });
  downloadBlob(await canvasToBlob(c, 'image/png'), fileName('png'));
});
$('#dl-svg').addEventListener('click', () => {
  downloadBlob(new Blob([barcodeSvg(current, { ...opts(), module: 3 })], { type: 'image/svg+xml' }), fileName('svg'));
});

typeChanged(false);
update();
