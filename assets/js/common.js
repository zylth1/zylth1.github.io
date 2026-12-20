// ===== Ivy Tools – shared code for every page =====

// ---------------------------------------------------------------
// ADVERTISING (Adsterra)
// In Adsterra: Websites -> your site -> Get code. Paste each code
// between the backticks below, exactly as Adsterra shows it.
//   banner: Banner 728x90 (top of the page on computers)
//   mobile: Banner 320x50 (top of the page on phones)
//   native: Native Banner (bottom of the page)
// While all three are empty, no ads load, the ad places stay hidden
// and no consent bar shows.
// ---------------------------------------------------------------
export const ADSTERRA = {
  banner: ``,
  mobile: ``,
  native: ``,
};

// ---------------------------------------------------------------
// VISITOR STATISTICS (Cloudflare Web Analytics, no cookies)
// In Cloudflare: Analytics & Logs -> Web Analytics -> Add a site,
// then copy the token from the snippet it shows ("token": "...").
// While it is empty, nothing is measured.
// ---------------------------------------------------------------
export const CF_ANALYTICS_TOKEN = '8568835fe8f240c68e7154799ab4e5bf';

// ---------------------------------------------------------------
// WHO RUNS THE SITE (shown on the privacy and terms pages)
// The law requires a name and a way to contact you.
// ---------------------------------------------------------------
export const OPERATOR = {
  // Stored as character codes so the name is not plain text in the source and code search.
  name: String.fromCharCode(70,105,108,105,112,32,67,104,118,111,106,107,97),
  email: 'webstart.cz@proton.me',
  country: 'the Czech Republic',
};

export const SITE_NAME = 'Ivy Tools';

const TOOLS = [
  { href: 'video.html', label: 'Video' },
  { href: 'pdf.html', label: 'PDF' },
  { href: 'images.html', label: 'Images' },
  { href: 'background-remover.html', label: 'Remove background' },
  { href: 'resume.html', label: 'Resume' },
  { href: 'invoice.html', label: 'Invoice' },
  { href: 'qr.html', label: 'QR code' },
  { href: 'barcode.html', label: 'Barcode' },
  { href: 'word-counter.html', label: 'Word count' },
];

// ---------- Line icons ----------
const LEAF_PATH = 'M50 86C38 92 20 88 13 76C10 68 20 61 27 57C18 50 8 38 16 28C24 21 33 25 38 30C37 18 43 8 50 5C57 8 63 18 62 30C67 25 76 21 84 28C92 38 82 50 73 57C80 61 90 68 87 76C80 88 62 92 50 86Z';
const LEAF_VEINS = 'M50 100V72M50 72V12M50 72L21 33M50 72L79 33M50 72L18 73M50 72L82 73';

export const ICONS = {
  leaf: `<svg viewBox="0 0 100 104" aria-hidden="true"><path d="${LEAF_PATH}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><path d="${LEAF_VEINS}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>`,
  video: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z"/><circle class="fill-bud" cx="18" cy="8" r="1.4"/></svg>',
  pdf: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/><circle class="fill-bud" cx="18.5" cy="4.5" r="1.6"/></svg>',
  image: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 16l5-5 4 4 3-3 5 5"/><circle class="fill-bud" cx="15.5" cy="9" r="1.7"/></svg>',
  cutout: '<svg viewBox="0 0 24 24"><circle cx="6" cy="6.5" r="2.6"/><circle cx="6" cy="17.5" r="2.6"/><path d="M8.2 8 20 16.5M8.2 16 20 7.5"/><circle class="fill-bud" cx="20" cy="12" r="1.5"/></svg>',
  resume: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="9" r="2.5"/><path d="M8.5 16c.8-1.8 2-2.8 3.5-2.8s2.7 1 3.5 2.8"/><circle class="fill-bud" cx="17.5" cy="4.5" r="1.5"/></svg>',
  invoice: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/><circle class="fill-bud" cx="15.5" cy="16" r="1.4"/></svg>',
  qr: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18v2M18 14h2"/><circle class="fill-bud" cx="7" cy="7" r="1.2"/></svg>',
  barcode: '<svg viewBox="0 0 24 24"><path d="M4 5v14M7 5v11M9.5 5v11M13 5v11M15.5 5v11M18 5v11M20 5v14"/><path d="M8 19.5h8"/><circle class="fill-bud" cx="20" cy="4" r="1.4"/></svg>',
  text: '<svg viewBox="0 0 24 24"><path d="M5 6h14M5 10h14M5 14h9M5 18h6"/><path d="M16.5 15.5v5M14 18h5"/><circle class="fill-bud" cx="19" cy="6" r="1.4"/></svg>',
  upload: '<svg viewBox="0 0 24 24"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
};

// ---------- Ivy drawing (hand-drawn style vines) ----------
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ivySvg({ w = 240, h = 460, leaves = 7, seed = 3, size = 1 } = {}) {
  const rand = rng(seed);
  const amp = w * 0.13, freq = 1 / 75, phase = seed;
  const xAt = y => w / 2 + Math.sin(y * freq + phase) * amp;
  const pts = [];
  for (let y = -20; y <= h + 20; y += 8) pts.push(`${xAt(y).toFixed(1)} ${y}`);
  let out = `<path class="vine" pathLength="1" d="M${pts.join('L')}"/>`;
  for (let i = 0; i < leaves; i++) {
    const y = h * (i + 0.5) / leaves + (rand() - 0.5) * 24;
    const x = xAt(y);
    const side = i % 2 ? 1 : -1;
    const rot = side * (38 + rand() * 46);
    const s = (0.5 + rand() * 0.38) * size;
    const delay = (rand() * -7).toFixed(2);
    out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${s.toFixed(2)}) translate(-50 -104)">` +
      `<g class="sprout" style="animation-delay:${(0.2 + i * 0.16).toFixed(2)}s"><g class="leaf-g" style="animation-delay:${delay}s"><path class="leaf" vector-effect="non-scaling-stroke" d="${LEAF_PATH}"/>` +
      `<path class="vein" vector-effect="non-scaling-stroke" d="${LEAF_VEINS}"/></g></g></g>`;
    if (rand() > 0.45) {
      const by = y + 14 + rand() * 10, bx = xAt(by) - side * 7;
      out += `<path class="vine" pathLength="1" d="M${xAt(by - 8).toFixed(1)} ${(by - 8).toFixed(1)}Q${(bx - side * 2).toFixed(1)} ${(by - 4).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}"/>` +
        `<ellipse class="bud" cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" rx="2.6" ry="3.6"/>`;
    }
  }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${out}</svg>`;
}

function drawIvy() {
  document.querySelectorAll('.ivy').forEach(el => {
    const d = el.dataset;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = ivySvg({ w: +d.w || 240, h: +d.h || 460, leaves: +d.leaves || 7, seed: +d.seed || 3, size: +d.size || 1 });
  });
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ICONS[el.dataset.icon] || ''; });
}

// ---------- Light / dark theme ----------
const THEME_KEY = 'ivy:theme';
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const currentTheme = () => document.documentElement.dataset.theme || (systemDark.matches ? 'dark' : 'light');

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = document.querySelector('.theme-toggle');
  if (btn) {
    btn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
}
// Animated switch: a circle of the new theme grows out of the toggle button.
// Browsers without View Transitions get a short colour cross-fade instead.
function switchTheme(theme, origin) {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { applyTheme(theme); return; }
  if (!document.startViewTransition) {
    root.classList.add('theme-fade');
    applyTheme(theme);
    setTimeout(() => root.classList.remove('theme-fade'), 500);
    return;
  }
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.classList.add('theme-vt');
  const t = document.startViewTransition(() => applyTheme(theme));
  t.ready.then(() => root.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 600, easing: 'cubic-bezier(.4, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' }
  )).catch(() => {});
  t.finished.finally(() => root.classList.remove('theme-vt'));
}

systemDark.addEventListener('change', e => {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
  if (!saved) applyTheme(e.matches ? 'dark' : 'light');
});

// ---------- Header & footer ----------
function currentPage() {
  const p = location.pathname.split('/').pop();
  return p === '' ? 'index.html' : p;
}

function renderHeader() {
  const el = document.getElementById('site-header');
  if (!el) return;
  const page = currentPage();
  el.className = 'site-header';
  el.innerHTML = `
    <div class="container">
      <a class="logo" href="index.html"><span class="logo-mark">${ICONS.leaf}</span>${SITE_NAME}</a>
      <nav class="nav" aria-label="Tools">
        ${TOOLS.map(t => `<a href="${t.href}"${t.href === page ? ' class="active" aria-current="page"' : ''}>${t.label}</a>`).join('')}
      </nav>
      <button class="icon-btn nav-toggle" aria-label="Menu" aria-expanded="false">${ICONS.menu}</button>
      <button class="icon-btn theme-toggle"></button>
    </div>`;
  const btn = el.querySelector('.nav-toggle');
  const nav = el.querySelector('.nav');
  btn.addEventListener('click', () => {
    nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', nav.classList.contains('open'));
  });
  el.querySelector('.theme-toggle').addEventListener('click', e => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
    switchTheme(next, e.currentTarget);
  });
  applyTheme(currentTheme());
}

function renderFooter() {
  const el = document.getElementById('site-footer');
  if (!el) return;
  el.className = 'site-footer';
  el.innerHTML = `
    <div class="container">
      <div>© ${new Date().getFullYear()} ${SITE_NAME} · Every tool is free. Your files never leave your device.</div>
      <div><a href="guides.html">Guides</a> · <a href="cs.html" hreflang="cs" lang="cs">Česky</a></div>
      <div><a href="privacy.html">Privacy &amp; cookies</a> · <a href="terms.html">Terms of use</a> · <a href="terms.html#licenses">Open-source licenses</a>${adsConfigured() ? ' · <a href="#" data-cookie-settings>Cookie settings</a>' : ''}${OPERATOR.email ? ` · <a href="mailto:${esc(OPERATOR.email)}">Contact</a>` : ''}</div>
    </div>`;
}

// ---------- Analytics ----------
function setupAnalytics() {
  if (!CF_ANALYTICS_TOKEN || location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.dataset.cfBeacon = JSON.stringify({ token: CF_ANALYTICS_TOKEN });
  document.head.appendChild(s);
}

// ---------- Legal pages: fill in operator details and show only what is switched on ----------
function fillLegal() {
  const missing = '<mark>[not filled in yet]</mark>';
  document.querySelectorAll('[data-op="name"]').forEach(el => { el.innerHTML = OPERATOR.name ? esc(OPERATOR.name) : missing; });
  document.querySelectorAll('[data-op="email"]').forEach(el => {
    el.innerHTML = OPERATOR.email ? `<a href="mailto:${esc(OPERATOR.email)}">${esc(OPERATOR.email)}</a>` : missing;
  });
  document.querySelectorAll('[data-op="country"]').forEach(el => { el.textContent = OPERATOR.country; });
  const on = { ads: adsConfigured(), analytics: !!CF_ANALYTICS_TOKEN };
  document.querySelectorAll('[data-if]').forEach(el => {
    const [key, want] = el.dataset.if.split(':');
    el.hidden = on[key] !== (want !== 'off');
  });
}

// ---------- Motion: reveal on scroll, card spotlight, click ripple ----------
function setupMotion() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.addEventListener('pointermove', e => {
    const card = e.target.closest?.('.tool-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('.btn, .tab');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), size = Math.hypot(r.width, r.height) * 2;
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.append(dot);
    setTimeout(() => dot.remove(), 650);
  });

  if (!('IntersectionObserver' in window)) return;
  const seen = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach(({ target }, i) => {
      seen.unobserve(target);
      target.style.opacity = '';
      // "translate" leaves "transform" free for the hover effects
      target.animate([{ opacity: 0, translate: '0 34px' }, { opacity: 1, translate: '0 0' }],
        { duration: 650, delay: Math.min(i, 8) * 90, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    });
  });
  document.querySelectorAll('main .card, .section-label, .guide-links, .seo h2, .seo > p, .seo details, .site-footer .container > div')
    .forEach(el => { el.style.opacity = '0'; seen.observe(el); });
}

// ---------- Ads (Adsterra) and consent ----------
const CONSENT_KEY = 'ivy:ads-consent';
const adsConfigured = () => Object.values(ADSTERRA).some(c => c.trim());
function adsConsent() { try { return localStorage.getItem(CONSENT_KEY); } catch { return null; } }

// A banner code sets window.atOptions and may use document.write, so each
// banner runs in its own frame sized from its atOptions.
function bannerFrame(code) {
  const w = +(code.match(/['"]?width['"]?\s*:\s*(\d+)/) || [])[1] || 728;
  const h = +(code.match(/['"]?height['"]?\s*:\s*(\d+)/) || [])[1] || 90;
  const f = document.createElement('iframe');
  f.width = w; f.height = h;
  f.title = 'Advertisement';
  f.loading = 'lazy';
  f.scrolling = 'no';
  f.className = 'ad-frame';
  f.srcdoc = `<!doctype html><html><head><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style></head><body>${code}</body></html>`;
  return f;
}

// A native banner writes into its own <div id="container-…">, so it runs on the page itself
function insertCode(slot, code) {
  const tpl = document.createElement('template');
  tpl.innerHTML = code.trim();
  tpl.content.childNodes.forEach(node => {
    if (node.nodeName === 'SCRIPT') {
      const s = document.createElement('script');
      [...node.attributes].forEach(a => s.setAttribute(a.name, a.value));
      s.textContent = node.textContent;
      slot.appendChild(s);
    } else slot.appendChild(node.cloneNode(true));
  });
}

function loadAds() {
  const narrow = matchMedia('(max-width: 760px)').matches;
  document.querySelectorAll('.ad-slot').forEach(slot => {
    slot.classList.remove('placeholder');
    slot.textContent = '';
    slot.hidden = false;
    const where = slot.dataset.slot || 'top';
    if (where === 'bottom' && ADSTERRA.native.trim()) {
      slot.classList.add('ad-native');
      insertCode(slot, ADSTERRA.native);
    } else {
      const code = (narrow && ADSTERRA.mobile.trim()) || ADSTERRA.banner.trim() || ADSTERRA.mobile.trim();
      if (!code || (narrow && code === ADSTERRA.banner.trim() && !ADSTERRA.mobile.trim())) { slot.hidden = true; return; }
      slot.appendChild(bannerFrame(code));
    }
  });
}

function hideAdSlots() {
  document.querySelectorAll('.ad-slot').forEach(s => { s.hidden = true; s.textContent = ''; });
}

function showConsentBar() {
  document.querySelector('.consent-bar')?.remove();
  const bar = document.createElement('div');
  bar.className = 'consent-bar';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-label', 'Cookie consent');
  bar.innerHTML = `<p>${SITE_NAME} is free thanks to ads. Our ad partner (Adsterra) may use cookies to show and count them.
    <a href="privacy.html#ads">Learn more</a></p>
    <div class="consent-actions">
      <button type="button" class="btn btn-secondary btn-sm" data-consent="no">Decline</button>
      <button type="button" class="btn btn-sm" data-consent="yes">Accept</button>
    </div>`;
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-consent]');
    if (!b) return;
    const choice = b.dataset.consent;
    const before = adsConsent();
    try { localStorage.setItem(CONSENT_KEY, choice); } catch { /* ignore */ }
    bar.remove();
    if (choice === 'yes' && before !== 'yes') loadAds();
    else if (choice === 'no' && before === 'yes') location.reload(); // unload ad scripts already running
    else if (choice === 'no') hideAdSlots();
  });
  document.body.appendChild(bar);
}

function setupAds() {
  const slots = document.querySelectorAll('.ad-slot');
  if (!adsConfigured()) { hideAdSlots(); return; } // no ads yet: show nothing
  document.querySelectorAll('[data-cookie-settings]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showConsentBar(); }));
  const consent = adsConsent();
  if (consent === 'yes') loadAds();
  else {
    hideAdSlots();
    if (consent !== 'no') showConsentBar();
  }
}

// ---------- Helpers ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function baseName(name) {
  return name.replace(/\.[^.]+$/, '');
}

export function setStatus(el, text, type = '') {
  el.textContent = text;
  el.className = 'status' + (type ? ' ' + type : '');
}

export function setProgress(el, ratio) {
  if (!el) return;
  el.parentElement.classList.toggle('hide', ratio == null);
  el.style.width = Math.round((ratio || 0) * 100) + '%';
}

// File drop zone
export function makeDropzone(zone, onFiles) {
  const input = zone.querySelector('input[type=file]');
  // a <label> opens the file picker by itself; other elements need help
  if (zone.tagName !== 'LABEL') zone.addEventListener('click', e => { if (e.target !== input) input.click(); });
  zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  zone.tabIndex = 0;
  input.addEventListener('change', () => {
    if (input.files.length) onFiles([...input.files]);
    input.value = '';
  });
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
  zone.addEventListener('drop', e => {
    const files = [...(e.dataTransfer?.files || [])];
    if (files.length) onFiles(files);
  });
}

// Tabs: buttons .tab[data-tab] and panels #panel-<name>
export function setupTabs(container, onChange) {
  const tabs = $$(':scope > .tabs > .tab', container);
  const show = name => {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    $$(':scope > .panel', container).forEach(p => { p.hidden = p.id !== 'panel-' + name; });
    if (history.replaceState) history.replaceState(null, '', '#' + name);
    onChange?.(name);
  };
  tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab)));
  const fromHash = location.hash.slice(1);
  show(tabs.some(t => t.dataset.tab === fromHash) ? fromHash : tabs[0].dataset.tab);
}

// Load a classic (UMD) script from the CDN only once
const loaded = {};
export function loadScript(src) {
  if (!loaded[src]) {
    loaded[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load a library: ' + src));
      document.head.appendChild(s);
    });
  }
  return loaded[src];
}

let zipPromise;
export async function getJSZip() {
  if (!zipPromise) zipPromise = loadScript('https://cdn.jsdelivr.net/npm/jszip@3.10.2/dist/jszip.min.js').then(() => window.JSZip);
  return zipPromise;
}

// One file downloads directly, several go into a ZIP
export async function downloadMany(files, zipName) {
  if (files.length === 1) return downloadBlob(files[0].blob, files[0].name);
  const JSZip = await getJSZip();
  const zip = new JSZip();
  const used = new Set();
  for (const f of files) {
    let name = f.name, i = 2;
    while (used.has(name)) name = f.name.replace(/(\.[^.]+)?$/, `-${i++}$1`);
    used.add(name);
    zip.file(name, f.blob);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(blob, zipName);
}

// Print a single element (an A4 document); the browser offers "Save as PDF"
export function printElement(el, title) {
  const root = document.createElement('div');
  root.className = 'print-root';
  const clone = el.cloneNode(true);
  clone.style.transform = '';
  root.appendChild(clone);
  document.body.appendChild(root);
  document.body.classList.add('printing');
  const oldTitle = document.title;
  if (title) document.title = title; // suggested as the PDF file name
  const cleanup = () => {
    document.body.classList.remove('printing');
    root.remove();
    document.title = oldTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // images in the clone must be loaded before printing
  const imgs = [...root.querySelectorAll('img')];
  Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))).then(() => {
    window.print();
    setTimeout(() => { if (document.body.classList.contains('printing')) cleanup(); }, 1000);
  });
}

// Browser storage (localStorage)
export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('ivy:' + key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('ivy:' + key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
  remove(key) { localStorage.removeItem('ivy:' + key); },
};

export function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image conversion failed')), type, quality));
}

renderHeader();
renderFooter();
drawIvy();
setupAds();
setupMotion();
setupAnalytics();
fillLegal();
