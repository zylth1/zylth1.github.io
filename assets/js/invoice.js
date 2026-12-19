// ===== Invoice generator with a payment QR code =====
import { $, $$, esc, store, printElement, downloadBlob, readAsDataURL, plural } from './common.js?v=12';
import { drawQr, toIban, spayd, epc } from './qrlib.js?v=10';

const L = () => (inv?.lang === 'cs' ? 'cs-CZ' : 'en-GB');
const money = n => {
  try { return new Intl.NumberFormat(L(), { style: 'currency', currency: inv.currency || 'EUR' }).format(n || 0); }
  catch { return (n || 0).toFixed(2) + ' ' + inv.currency; }
};
const num = n => new Intl.NumberFormat(L(), { maximumFractionDigits: 3 }).format(n || 0);
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtDate = s => s ? new Date(s + 'T12:00').toLocaleDateString(L(), inv?.lang === 'cs' ? { day: 'numeric', month: 'numeric', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };

const DEFAULT_SUPPLIER = {
  name: '', address: '', ico: '', dic: '', vatPayer: false, taxName: 'VAT', account: '', bic: '', email: '', phone: '',
  registry: '', logo: '', stamp: '',
};

let history = store.get('inv-history', []);

function nextNumber() {
  const y = new Date().getFullYear();
  const nums = history.map(h => String(h.number || '')).filter(n => n.startsWith(String(y))).map(n => parseInt(n.slice(4), 10) || 0);
  return `${y}${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0')}`;
}

const newItem = (lang = store.get('inv-lang', 'en')) => ({ desc: '', qty: 1, unit: lang === 'cs' ? 'ks' : 'pcs', price: 0, vat: store.get('inv-rate', 20) });

function newInvoice() {
  const today = iso(new Date());
  const number = nextNumber();
  return {
    customer: { name: '', address: '', ico: '', dic: '' },
    number, vs: number, issued: today, due: addDays(today, 14), taxDate: today,
    currency: store.get('inv-currency', 'EUR'), payment: 'Bank transfer', color: store.get('inv-color', '#1f5230'),
    items: [newItem()],
    taxMode: 'standard',
    lang: store.get('inv-lang', 'en'),
    note: '',
  };
}

let supplier = Object.assign({}, DEFAULT_SUPPLIER, store.get('inv-supplier', {}));
let inv = Object.assign(newInvoice(), store.get('inv-draft', {}));

// ---------- form ----------
function getVal(path) {
  const [root, key] = path.split('.');
  if (root === 'supplier') return supplier[key];
  if (key) return inv[root]?.[key];
  return inv[root];
}
function setVal(path, value) {
  const [root, key] = path.split('.');
  if (root === 'supplier') supplier[key] = value;
  else if (key) inv[root][key] = value;
  else inv[root] = value;
}

function fillForm() {
  $$('[data-bind]').forEach(el => {
    const v = getVal(el.dataset.bind);
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
  });
  renderItems();
  updateVatUI();
  renderHistory();
  if (!supplier.name) $('#supplier-block').open = true;
}

function updateVatUI() {
  $$('.vat-only').forEach(el => el.classList.toggle('hide', !supplier.vatPayer));
  const h = $('#tax-mode-hint');
  h.textContent = inv.taxMode === 'reverse' && !inv.customer.dic ? '⚠ For reverse charge, add the customer\'s VAT ID.' :
    inv.taxMode !== 'standard' ? 'A note about this is added to the invoice.' : '';
}

function renderItems() {
  const vat = supplier.vatPayer;
  $('#items').innerHTML = inv.items.map((it, i) => `
    <div class="item-row${vat && inv.taxMode === 'standard' ? '' : ' no-vat'}">
      <div class="field f-desc"><label>Description</label><input type="text" data-it="${i}.desc" value="${esc(it.desc)}" placeholder="e.g. Website design"></div>
      <div class="field"><label>Quantity</label><input type="number" step="any" data-it="${i}.qty" value="${esc(it.qty)}"></div>
      <div class="field"><label>Unit</label><input type="text" data-it="${i}.unit" value="${esc(it.unit)}"></div>
      <div class="field"><label>Unit price</label><input type="number" step="any" data-it="${i}.price" value="${esc(it.price)}"></div>
      ${vat && inv.taxMode === 'standard' ? `<div class="field"><label>${esc(taxName())} %</label><input type="number" step="any" min="0" data-it="${i}.vat" value="${esc(it.vat)}"></div>` : ''}
      <button class="btn btn-danger btn-sm" data-del-item="${i}" title="Remove" ${inv.items.length === 1 ? 'disabled' : ''}>✕</button>
    </div>`).join('');
}

const form = $('#inv-form');
form.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.bind) {
    const v = el.type === 'checkbox' ? el.checked : el.value;
    const prevNumber = inv.number;
    setVal(el.dataset.bind, v);
    if (['supplier.vatPayer', 'supplier.taxName', 'taxMode'].includes(el.dataset.bind)) { renderItems(); updateVatUI(); }
    // the payment reference follows the invoice number until the user changes it
    if (el.dataset.bind === 'number' && inv.vs === prevNumber) {
      inv.vs = v;
      $('[data-bind="vs"]').value = inv.vs;
    }
    if (el.dataset.bind === 'issued' && v) {
      inv.taxDate = v; $('[data-bind="taxDate"]').value = v;
      inv.due = addDays(v, 14); $('[data-bind="due"]').value = inv.due;
    }
  } else if (el.dataset.it) {
    const [i, key] = el.dataset.it.split('.');
    inv.items[+i][key] = ['qty', 'price', 'vat'].includes(key) ? (el.value === '' ? '' : parseFloat(el.value)) : el.value;
    if (key === 'vat' && el.value !== '') store.set('inv-rate', parseFloat(el.value));
  } else return;
  changed();
});

form.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.delItem) { inv.items.splice(+b.dataset.delItem, 1); renderItems(); changed(); }
  if (b.dataset.ares) aresLookup(b.dataset.ares);
});
$('#add-item').addEventListener('click', () => {
  inv.items.push(newItem(inv.lang));
  renderItems(); changed();
  $$('#items [data-it$=".desc"]').pop()?.focus();
});

// Logo and stamp (scaled down to fit in browser storage)
async function loadSmallImage(file, max) {
  const img = new Image();
  img.src = await readAsDataURL(file);
  await img.decode();
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
$('#logo-file').addEventListener('change', async e => { if (e.target.files[0]) { supplier.logo = await loadSmallImage(e.target.files[0], 500); changed(); } });
$('#stamp-file').addEventListener('change', async e => { if (e.target.files[0]) { supplier.stamp = await loadSmallImage(e.target.files[0], 500); changed(); } });
$('#logo-del').addEventListener('click', () => { supplier.logo = ''; $('#logo-file').value = ''; changed(); });
$('#stamp-del').addEventListener('click', () => { supplier.stamp = ''; $('#stamp-file').value = ''; changed(); });

// ---------- ARES (public Czech business register) ----------
function aresAddress(s) {
  if (!s) return '';
  const street = s.nazevUlice || s.nazevCastiObce || s.nazevObce || '';
  let no = s.cisloDomovni ? String(s.cisloDomovni) : '';
  if (s.cisloOrientacni) no += '/' + s.cisloOrientacni + (s.cisloOrientacniPismeno || '');
  const psc = s.psc ? String(s.psc).replace(/^(\d{3})(\d{2})$/, '$1 $2') : '';
  const city = s.nazevObce || '';
  if (!street || !psc) return s.textovaAdresa || '';
  return `${street} ${no}`.trim() + `\n${psc} ${city}`.trimEnd();
}

async function aresLookup(who) {
  const target = who === 'supplier' ? supplier : inv.customer;
  const ico = String(target.ico || '').replace(/\D/g, '').padStart(8, '0');
  const msg = $('#ares-status');
  if (!/^\d{8}$/.test(ico) || ico === '00000000') { msg.textContent = '⚠ ARES looks up Czech companies. Enter a valid 8-digit company number (IČO).'; return; }
  msg.textContent = 'Searching the ARES register…';
  try {
    const res = await fetch(`https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/${ico}`, { headers: { Accept: 'application/json' } });
    if (res.status === 404) { msg.textContent = '⚠ No company with this number in ARES.'; return; }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json();
    target.ico = ico;
    target.name = d.obchodniJmeno || target.name;
    target.address = aresAddress(d.sidlo) || target.address;
    target.dic = d.dic || '';
    if (who === 'supplier') supplier.vatPayer = !!d.dic && (d.seznamRegistraci?.stavZdrojeDph === 'AKTIVNI' || supplier.vatPayer);
    fillForm(); changed();
    msg.textContent = `✓ Filled in from ARES: ${d.obchodniJmeno}`;
  } catch (e) {
    console.error(e);
    msg.textContent = '⚠ The ARES register is not responding. Please fill in the details by hand.';
  }
}

// ---------- calculations ----------
function totals() {
  const vat = supplier.vatPayer;
  const lines = inv.items.map(it => {
    const net = r2((+it.qty || 0) * (+it.price || 0));
    const rate = vat && inv.taxMode === 'standard' ? (+it.vat || 0) : 0;
    return { ...it, net, rate };
  });
  const byRate = {};
  for (const l of lines) {
    byRate[l.rate] ??= { base: 0, vat: 0 };
    byRate[l.rate].base = r2(byRate[l.rate].base + l.net);
  }
  let sumBase = 0, sumVat = 0;
  for (const [rate, g] of Object.entries(byRate)) {
    g.vat = r2(g.base * rate / 100);
    sumBase += g.base; sumVat += g.vat;
  }
  return { lines, byRate, base: r2(sumBase), vat: r2(sumVat), total: r2(sumBase + sumVat) };
}

// ---------- preview ----------
let qrDataUrl = '', qrLabel = '';
const isTransfer = () => inv.payment === 'Bank transfer';
const TEXT = {
  en: {
    invoice: 'Invoice', vatInvoice: 'VAT invoice', taxInvoice: 'Tax invoice', no: 'No.',
    from: 'From', billTo: 'Bill to', companyNo: 'Company no.', vatId: 'VAT ID', taxId: 'Tax ID',
    account: 'Account', reference: 'Reference', payment: 'Payment',
    issued: 'Issue date', taxPoint: 'Tax point', due: 'Due date',
    desc: 'Description', qty: 'Quantity', unitPrice: 'Unit price', unitPriceExcl: t => `Unit price excl. ${t}`,
    net: 'Net amount', amount: 'Amount', addItems: 'Add invoice items',
    subtotal: 'Subtotal', rateOn: (t, r, b) => `${t} ${r} % on ${b}`, reverse: 'reverse charge', export: 'export',
    total: 'Total due', scan: 'Scan to pay', signature: 'Authorised signature', qrMsg: 'Invoice',
    notPayer: '', pay: {},
    notes: {
      reverse: 'Reverse charge: VAT to be accounted for by the customer (Article 196, Council Directive 2006/112/EC).',
      export: 'Export: no VAT charged, the place of supply is outside the EU.',
    },
  },
  cs: {
    invoice: 'Faktura', vatInvoice: 'Faktura – daňový doklad', taxInvoice: 'Faktura – daňový doklad', no: 'č.',
    from: 'Dodavatel', billTo: 'Odběratel', companyNo: 'IČO', vatId: 'DIČ', taxId: 'DIČ',
    account: 'Číslo účtu', reference: 'Variabilní symbol', payment: 'Způsob platby',
    issued: 'Datum vystavení', taxPoint: 'Datum zdanitelného plnění', due: 'Datum splatnosti',
    desc: 'Popis', qty: 'Množství', unitPrice: 'Cena za jednotku', unitPriceExcl: t => `Cena za jedn. bez ${t}`,
    net: 'Základ', amount: 'Částka', addItems: 'Přidejte položky faktury',
    subtotal: 'Základ celkem', rateOn: (t, r, b) => `${t} ${r} % ze základu ${b}`, reverse: 'přenesená daňová povinnost', export: 'vývoz',
    total: 'Celkem k úhradě', scan: 'QR Platba', signature: 'Podpis a razítko', qrMsg: 'Faktura',
    notPayer: 'Dodavatel není plátcem DPH.',
    pay: { 'Bank transfer': 'Bankovním převodem', 'Cash': 'Hotově', 'Card': 'Kartou', 'PayPal': 'PayPal' },
    notes: {
      reverse: 'Daň odvede zákazník – přenesení daňové povinnosti (čl. 196 směrnice Rady 2006/112/ES).',
      export: 'Osvobozeno od DPH – vývoz zboží nebo služby mimo EU.',
    },
  },
};
const tx = () => TEXT[inv.lang] || TEXT.en;
const TAX_NOTES = new Proxy({}, { get: (_, k) => tx().notes[k] });
const taxName = () => {
  const n = supplier.taxName || 'VAT';
  return inv.lang === 'cs' && n === 'VAT' ? 'DPH' : n;
};
function buildQr(t) {
  qrDataUrl = qrLabel = '';
  const hint = $('#acc-err');
  hint.textContent = '';
  if (!supplier.account || t.total <= 0 || !isTransfer()) return;
  const r = toIban(supplier.account);
  if (r.error) { hint.textContent = '⚠ ' + r.error + ' No payment QR code will be added.'; return; }
  let payload = '';
  if (r.iban.startsWith('CZ') && ['CZK', 'EUR'].includes(inv.currency)) {
    payload = spayd({ iban: r.iban, amount: t.total, vs: inv.vs, due: inv.due, message: `${tx().qrMsg} ${inv.number}`, name: supplier.name, currency: inv.currency });
    qrLabel = inv.lang === 'cs' ? 'QR Platba' : 'QR Platba (Czech QR payment)';
  } else if (inv.currency === 'EUR') {
    if (!supplier.name) { hint.textContent = 'Add your name above to get a SEPA payment QR code.'; return; }
    payload = epc({ iban: r.iban, bic: supplier.bic, name: supplier.name, amount: t.total, message: `${tx().qrMsg} ${inv.number}${inv.vs && inv.vs !== inv.number ? ' ' + inv.vs : ''}` });
    qrLabel = tx().scan;
  } else {
    hint.textContent = 'Payment QR codes are available for EUR invoices (SEPA) and Czech accounts in CZK.';
    return;
  }
  const c = document.createElement('canvas');
  drawQr(c, payload, { px: 300, margin: 2, ecl: 'M' });
  qrDataUrl = c.toDataURL('image/png');
}

const party = (title, p, extra = '') => `
  <div class="party">
    <h3>${title}</h3>
    <div class="pname">${esc(p.name) || '<span style="color:#9aa1b3">—</span>'}</div>
    ${p.address ? `<div class="pline">${esc(p.address)}</div>` : ''}
    ${p.ico ? `<div>${tx().companyNo}: ${esc(p.ico)}</div>` : ''}
    ${p.dic ? `<div>${['VAT', 'DPH'].includes(taxName()) ? tx().vatId : tx().taxId}: ${esc(p.dic)}</div>` : ''}
    ${extra}
  </div>`;

function render() {
  const t = totals();
  const vat = supplier.vatPayer;
  const T = esc(taxName());
  const X = tx();
  const rc = vat && inv.taxMode !== 'standard';
  updateVatUI();
  buildQr(t);
  const rows = t.lines.filter(l => l.desc || l.net).map(l => `
    <tr><td>${esc(l.desc)}</td><td class="num">${num(l.qty)} ${esc(l.unit)}</td><td class="num">${money(l.price)}</td>
    ${vat ? `<td class="num">${rc ? '–' : num(l.rate) + ' %'}</td>` : ''}<td class="num">${money(l.net)}</td></tr>`).join('')
    || `<tr><td colspan="${vat ? 5 : 4}" style="color:#9aa1b3">${X.addItems}</td></tr>`;

  const vatRows = vat ? `<tr><td>${X.subtotal}</td><td class="num">${money(t.base)}</td></tr>` +
    (rc ? `<tr><td>${T} (${inv.taxMode === 'reverse' ? X.reverse : X.export})</td><td class="num">${money(0)}</td></tr>` :
    Object.entries(t.byRate).filter(([rate]) => +rate).sort((a, b) => b[0] - a[0]).map(([rate, g]) =>
      `<tr><td>${X.rateOn(T, num(+rate), money(g.base))}</td><td class="num">${money(g.vat)}</td></tr>`).join('')) : '';

  const contacts = [supplier.email, supplier.phone].filter(Boolean).map(esc).join(' · ');
  const transfer = isTransfer() && supplier.account;
  $('#paper').innerHTML = `
  <div class="inv" style="--accent:${esc(inv.color)}">
    <div class="inv-head">
      <div>
        <h1>${!vat ? X.invoice : ['VAT', 'DPH'].includes(taxName()) ? X.vatInvoice : taxName() === 'GST' ? X.taxInvoice : X.invoice}</h1>
        <div class="inv-no">${X.no} ${esc(inv.number)}</div>
      </div>
      ${supplier.logo ? `<img class="logo-img" src="${supplier.logo}" alt="">` : ''}
    </div>
    <div class="parties">
      ${party(X.from, supplier, contacts ? `<div>${contacts}</div>` : '')}
      ${party(X.billTo, inv.customer)}
    </div>
    <div class="meta-grid">
      <div class="box"><dl class="kv">
        ${transfer ? `<dt>${/^[A-Z]{2}\d/i.test(supplier.account.trim()) ? 'IBAN' : X.account}</dt><dd>${esc(supplier.account)}</dd>` : ''}
        ${transfer && supplier.bic ? `<dt>BIC</dt><dd>${esc(supplier.bic)}</dd>` : ''}
        ${inv.vs ? `<dt>${X.reference}</dt><dd>${esc(inv.vs)}</dd>` : ''}
        <dt>${X.payment}</dt><dd>${esc(X.pay[inv.payment] || inv.payment)}</dd>
      </dl></div>
      <div class="box"><dl class="kv">
        <dt>${X.issued}</dt><dd>${fmtDate(inv.issued)}</dd>
        ${vat ? `<dt>${X.taxPoint}</dt><dd>${fmtDate(inv.taxDate)}</dd>` : ''}
        <dt>${X.due}</dt><dd>${fmtDate(inv.due)}</dd>
      </dl></div>
    </div>
    <table>
      <thead><tr><th>${X.desc}</th><th class="num">${X.qty}</th><th class="num">${vat ? X.unitPriceExcl(T) : X.unitPrice}</th>${vat ? `<th class="num">${T}</th>` : ''}<th class="num">${vat ? X.net : X.amount}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="totals">
      <div class="qr">${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR">${qrLabel}` : ''}</div>
      <table class="sum-table"><tbody>
        ${vatRows}
        <tr class="grand"><td>${X.total}</td><td class="num">${money(t.total)}</td></tr>
      </tbody></table>
    </div>
    ${rc ? `<div class="note"><b>${esc(TAX_NOTES[inv.taxMode])}</b></div>` : ''}
    ${!vat && X.notPayer ? `<div class="note">${X.notPayer}</div>` : ''}
    ${inv.note ? `<div class="note">${esc(inv.note)}</div>` : ''}
    <div class="sign"><div>${supplier.stamp ? `<img class="stamp" src="${supplier.stamp}" alt="">` : ''}${X.signature}</div></div>
    ${supplier.registry ? `<div class="footer-line">${esc(supplier.registry)}</div>` : ''}
  </div>`;
  fitPaper();
}

function fitPaper() {
  const avail = $('#paper-wrap').clientWidth - 36;
  $('#paper-scale').style.zoom = Math.min(1, avail / (210 * 96 / 25.4));
}
window.addEventListener('resize', fitPaper);

// ---------- saving and history ----------
let saveTimer;
function changed() {
  render();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ok = store.set('inv-supplier', supplier) && store.set('inv-draft', inv);
    store.set('inv-color', inv.color);
    store.set('inv-currency', inv.currency);
    store.set('inv-lang', inv.lang);
    $('#inv-msg').textContent = ok ? '' : '⚠ Could not save: browser storage is full (try a smaller logo).';
  }, 400);
}

function renderHistory() {
  $('#hist-count').textContent = history.length;
  $('#history').innerHTML = history.length ? history.map((h, i) => `
    <li><span><b>${esc(h.number)}</b> · ${esc(h.customer?.name || '—')} · ${esc(h.totalText || h.total)} · ${fmtDate(h.issued)}</span>
      <button class="btn btn-secondary btn-sm" data-load="${i}">Open</button>
      <button class="btn btn-secondary btn-sm" data-copy="${i}" title="New invoice with the same client and items">Copy</button>
      <button class="btn btn-danger btn-sm" data-hdel="${i}" title="Delete">✕</button></li>`).join('')
    : '<li><span class="muted">No saved invoices yet.</span></li>';
  // known clients for autocomplete
  const seen = new Map();
  history.forEach(h => h.customer?.name && seen.set(h.customer.name, h.customer));
  $('#customers').innerHTML = [...seen.keys()].map(n => `<option value="${esc(n)}">`).join('');
  knownCustomers = seen;
}
let knownCustomers = new Map();

// picking a known client fills in their details
$('[data-bind="customer.name"]').addEventListener('change', e => {
  const c = knownCustomers.get(e.target.value);
  if (c) { inv.customer = { ...c }; fillForm(); changed(); }
});

function saveToHistory() {
  const t = totals();
  const entry = { ...structuredClone(inv), total: t.total, totalText: money(t.total), savedAt: Date.now() };
  const i = history.findIndex(h => h.number === inv.number);
  if (i >= 0) history[i] = entry; else history.unshift(entry);
  history.sort((a, b) => String(b.number).localeCompare(String(a.number), 'en', { numeric: true }));
  const ok = store.set('inv-history', history);
  renderHistory();
  return ok;
}

$('#history').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.load) {
    const { total, totalText, savedAt, ...rest } = history[+b.dataset.load];
    inv = Object.assign(newInvoice(), structuredClone(rest)); fillForm(); changed();
  }
  if (b.dataset.copy) {
    const src = history[+b.dataset.copy];
    inv = newInvoice();
    inv.customer = structuredClone(src.customer);
    inv.items = structuredClone(src.items);
    inv.currency = src.currency || inv.currency;
    inv.taxMode = src.taxMode || 'standard';
    inv.note = src.note;
    fillForm(); changed();
  }
  if (b.dataset.hdel && confirm(`Delete invoice ${history[+b.dataset.hdel].number} from the history? This cannot be undone.`)) {
    history.splice(+b.dataset.hdel, 1);
    store.set('inv-history', history);
    renderHistory();
  }
});

$('#inv-save').addEventListener('click', () => {
  $('#inv-msg').textContent = saveToHistory() ? `✓ Invoice ${inv.number} is saved in your history.` : '⚠ Saving failed.';
});
$('#inv-new').addEventListener('click', () => {
  inv = newInvoice(); fillForm(); changed();
  $('#inv-msg').textContent = 'New invoice ready.';
});
$('#inv-pdf').addEventListener('click', () => {
  if (!supplier.name || !inv.customer.name) {
    if (!confirm('Your name or the client name is missing. Continue anyway?')) return;
  }
  saveToHistory();
  printElement($('#paper'), `Invoice ${inv.number}`);
});
$('#hist-export').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify({ supplier, history }, null, 2)], { type: 'application/json' }), 'invoices-backup.json');
});
$('#hist-import').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.history)) throw new Error();
    const known = new Set(history.map(h => h.number));
    history = [...history, ...d.history.filter(h => !known.has(h.number))];
    if (d.supplier && !supplier.name) supplier = Object.assign({}, DEFAULT_SUPPLIER, d.supplier);
    store.set('inv-history', history);
    store.set('inv-supplier', supplier);
    fillForm(); changed();
    $('#inv-msg').textContent = `✓ Restored. Your history now has ${plural(history.length, 'invoice')}.`;
  } catch { alert('Could not read the file. Is it an invoice backup from this site?'); }
  e.target.value = '';
});

// ?lang=cs opens the invoice in Czech (used by the Czech guide)
const urlLang = new URLSearchParams(location.search).get('lang');
if (urlLang === 'cs' || urlLang === 'en') inv.lang = urlLang;

fillForm();
render();
