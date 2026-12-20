// ===== QR code generator =====
import { $, downloadBlob, setupTabs, canvasToBlob } from './common.js?v=14';
import { drawQr, qrSvg, toIban, spayd, epc } from './qrlib.js?v=10';

let tab = 'link';
const v = id => $('#' + id).value.trim();
// Escape special characters for Wi-Fi and vCard payloads
const wifiEsc = s => s.replace(/([\\;,:"])/g, '\\$1');
const vEsc = s => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

function paymentFields() {
  const isEpc = $('#p-std').value === 'epc';
  $('#p-cur-field').classList.toggle('hide', isEpc);
  $('#p-vs-field').classList.toggle('hide', isEpc);
  $('#p-bic-field').classList.toggle('hide', !isEpc);
  $('#p-acc-hint').classList.toggle('hide', isEpc);
  $('#p-help').textContent = isEpc
    ? 'Euro transfers only. Scans in banking apps in Germany, Austria, the Netherlands, Belgium, Finland and many other SEPA countries.'
    : 'Scans in the app of every Czech bank. Great for invoices, collections and market stalls.';
}

function payload() {
  $('#p-err').textContent = '';
  switch (tab) {
    case 'link': {
      const t = $('#q-text').value;
      return t === 'https://' ? '' : t;
    }
    case 'wifi': {
      if (!v('w-ssid')) return '';
      const enc = $('#w-enc').value;
      return `WIFI:T:${enc};S:${wifiEsc(v('w-ssid'))};` + (enc !== 'nopass' ? `P:${wifiEsc($('#w-pass').value)};` : '') + ($('#w-hidden').checked ? 'H:true;' : '') + ';';
    }
    case 'vcard': {
      if (!v('v-first') && !v('v-last') && !v('v-org')) return '';
      const lines = ['BEGIN:VCARD', 'VERSION:3.0',
        `N:${vEsc(v('v-last'))};${vEsc(v('v-first'))};;;`,
        `FN:${vEsc([v('v-first'), v('v-last')].filter(Boolean).join(' ') || v('v-org'))}`];
      if (v('v-org')) lines.push('ORG:' + vEsc(v('v-org')));
      if (v('v-title')) lines.push('TITLE:' + vEsc(v('v-title')));
      if (v('v-tel')) lines.push('TEL;TYPE=CELL:' + v('v-tel'));
      if (v('v-email')) lines.push('EMAIL:' + v('v-email'));
      if (v('v-web')) lines.push('URL:' + v('v-web'));
      if (v('v-adr')) lines.push('ADR;TYPE=WORK:;;' + vEsc(v('v-adr')) + ';;;;');
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    case 'email': {
      if (!v('e-to')) return '';
      const q = new URLSearchParams();
      if (v('e-sub')) q.set('subject', v('e-sub'));
      if (v('e-body')) q.set('body', $('#e-body').value);
      const qs = q.toString().replace(/\+/g, '%20');
      return `mailto:${v('e-to')}${qs ? '?' + qs : ''}`;
    }
    case 'sms': {
      if (!v('s-tel')) return '';
      return `SMSTO:${v('s-tel').replace(/\s/g, '')}:${$('#s-body').value}`;
    }
    case 'payment': {
      paymentFields();
      if (!v('p-acc')) return '';
      const r = toIban(v('p-acc'));
      if (r.error) { $('#p-err').textContent = '⚠ ' + r.error; return ''; }
      const amount = parseFloat(v('p-am')) || 0;
      if ($('#p-std').value === 'epc') {
        if (!/^[A-Z]{2}\d/.test(v('p-acc').replace(/\s/g, '').toUpperCase())) { $('#p-err').textContent = '⚠ SEPA payments need an IBAN.'; return ''; }
        if (!v('p-name')) { $('#p-err').textContent = '⚠ Enter the recipient name. SEPA payments require it.'; return ''; }
        return epc({ iban: r.iban, bic: v('p-bic'), name: v('p-name'), amount, message: v('p-msg') });
      }
      return spayd({ iban: r.iban, amount, vs: v('p-vs'), message: v('p-msg'), name: v('p-name'), currency: $('#p-cur').value });
    }
  }
  return '';
}

function opts() {
  return { ecl: $('#o-ecl').value, fg: $('#o-fg').value, bg: $('#o-bg').value, rounded: $('#o-round').checked };
}

let current = '';
function update() {
  current = payload();
  const canvas = $('#qr-canvas');
  const info = $('#qr-info');
  const empty = !current;
  try {
    const r = drawQr(canvas, current || 'https://', { ...opts(), px: 600 });
    canvas.style.opacity = empty ? 0.15 : 1;
    info.textContent = empty ? 'Fill in the details on the left.' : `${r.modules} × ${r.modules} modules · ${new TextEncoder().encode(current).length} bytes`;
  } catch {
    canvas.style.opacity = 0.15;
    info.textContent = '⚠ Too much text to fit in a QR code. Shorten it or lower the error correction.';
    current = '';
  }
  $('#dl-png').disabled = $('#dl-svg').disabled = !current;
}

document.querySelector('main').addEventListener('input', update);
document.querySelector('main').addEventListener('change', update);

$('#dl-png').addEventListener('click', async () => {
  const c = document.createElement('canvas');
  drawQr(c, current, { ...opts(), px: parseInt($('#o-size').value, 10) });
  downloadBlob(await canvasToBlob(c, 'image/png'), 'qr-code.png');
});
$('#dl-svg').addEventListener('click', () => {
  downloadBlob(new Blob([qrSvg(current, opts())], { type: 'image/svg+xml' }), 'qr-code.svg');
});

paymentFields();
setupTabs($('#qr-app'), name => { tab = name; update(); });
