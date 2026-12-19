// ===== Resume builder =====
import { $, $$, esc, store, printElement, downloadBlob, readAsDataURL, ivySvg } from './common.js?v=13';

const LISTS = {
  experience: {
    label: 'Job',
    fields: [
      { key: 'role', label: 'Job title', half: true },
      { key: 'company', label: 'Company', half: true },
      { key: 'from', label: 'From', half: true, ph: '03/2021' },
      { key: 'to', label: 'To', half: true, ph: 'Present' },
      { key: 'desc', label: 'Responsibilities and results', area: true, ph: 'One point per line' },
    ],
  },
  education: {
    label: 'School',
    fields: [
      { key: 'school', label: 'School', half: true },
      { key: 'field', label: 'Degree / subject', half: true },
      { key: 'from', label: 'From', half: true, ph: '2015' },
      { key: 'to', label: 'To', half: true, ph: '2019' },
      { key: 'desc', label: 'Notes', area: true },
    ],
  },
  languages: {
    label: 'Language',
    fields: [
      { key: 'name', label: 'Language', half: true, ph: 'Spanish' },
      { key: 'level', label: 'Level', half: true, ph: 'B2 – upper intermediate' },
    ],
  },
};

const EMPTY = () => ({
  template: 'modern', color: '#1f5230', scale: 1, styles: {},
  personal: { name: '', title: '', email: '', phone: '', city: '', web: '', photo: '' },
  summary: '', experience: [{}], education: [{}], languages: [{}],
  skills: '', courses: '', interests: '', driving: false,
});

const SAMPLE = {
  template: 'modern', color: '#1f5230', scale: 1,
  personal: { name: 'Jane Smith', title: 'Marketing Specialist', email: 'jane.smith@example.com', phone: '+44 7700 900123', city: 'Manchester', web: 'linkedin.com/in/janesmith', photo: '' },
  summary: 'Marketing specialist with <b>6 years</b> of experience in online marketing and social media. I love numbers, testing and campaigns that deliver measurable results. Looking for a role where I can lead a small team.',
  experience: [
    { role: 'Online Marketing Specialist', company: 'Garden Store Ltd', from: '03/2021', to: 'Present', desc: '- Ran Google Ads and Meta campaigns with a monthly budget of £15,000\n- Grew PPC revenue by 38 % in a year on the same budget\n- Built email marketing from scratch (25,000 subscribers)' },
    { role: 'Junior Marketer', company: 'Kreativ Agency', from: '09/2018', to: '02/2021', desc: '- Managed social media for 8 clients\n- Created content and campaign performance reports' },
  ],
  education: [
    { school: 'University of Leeds', field: 'BA Marketing', from: '2015', to: '2018', desc: '' },
  ],
  languages: [{ name: 'English', level: 'Native' }, { name: 'German', level: 'B1 – intermediate' }],
  skills: 'Google Ads, Meta Ads, Google Analytics 4, Mailchimp, Canva, Excel, Copywriting',
  courses: 'Google Ads Search Certification (2024)\nTeam Leadership Course (2023)',
  interests: 'Running, photography, travelling around Scandinavia',
  driving: true,
};

let state = Object.assign(EMPTY(), store.get('cv', {}));

// ---------- helpers ----------
const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
function setPath(obj, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((o, k) => (o[k] ??= {}), obj)[last] = value;
}
const splitList = s => String(s || '').split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
// keys starting with _ are helpers added for the preview, not user data
const filled = obj => Object.entries(obj || {}).some(([k, v]) => k[0] !== '_' && String(v || '').trim());

// ---------- rich text (bold / italic / underline) ----------
// Rich fields are stored as text with only <b>, <i> and <u> tags; everything
// else is escaped (&lt; &gt; &amp;). rich() turns that into safe HTML.
function rich(text) {
  const html = esc(text).replace(/&lt;(\/?)([biu])&gt;/g, '<$1$2>').replace(/&amp;(lt|gt|amp);/g, '&$1;');
  // balance the tags so a broken backup cannot make the rest of the page bold
  const stack = [];
  const out = html.replace(/<(\/?)([biu])>/g, (m, close, t) => {
    if (!close) { stack.push(t); return m; }
    const at = stack.lastIndexOf(t);
    if (at < 0) return '';
    const closed = stack.splice(at).reverse();
    return closed.map(x => `</${x}>`).join('') + closed.slice(0, -1).reverse().map(x => (stack.push(x), `<${x}>`)).join('');
  });
  return out + stack.reverse().map(t => `</${t}>`).join('');
}
const richBlock = text => rich(text).replace(/\n/g, '<br>');

// stored text -> editor content (one <div> per line)
function editorHtml(text) {
  if (!String(text || '')) return '';
  return String(text).split('\n').map(l => `<div>${rich(l) || '<br>'}</div>`).join('');
}

// editor content -> stored text
const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE']);
function readEditor(root) {
  let out = '';
  const ent = t => t.replace(/\u00a0/g, ' ').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const walk = (node, fmt) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) {
        const t = ent(n.nodeValue);
        if (!t) continue;
        const on = ['b', 'i', 'u'].filter(k => fmt[k]);
        out += on.map(k => `<${k}>`).join('') + t + on.reverse().map(k => `</${k}>`).join('');
      } else if (n.nodeType === 1) {
        if (n.nodeName === 'BR') {
          // a browser's placeholder <br> at the end of a line is not a new line
          if (!(n === n.parentNode.lastChild && (n.parentNode === root || BLOCKS.has(n.parentNode.nodeName)))) out += '\n';
          continue;
        }
        const f = { ...fmt }, st = n.style || {};
        if (/^(B|STRONG)$/.test(n.nodeName) || st.fontWeight === 'bold' || +st.fontWeight >= 600) f.b = true;
        if (/^(I|EM)$/.test(n.nodeName) || st.fontStyle === 'italic') f.i = true;
        if (n.nodeName === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) f.u = true;
        const block = BLOCKS.has(n.nodeName);
        if (block && out && !out.endsWith('\n')) out += '\n';
        walk(n, f);
        if (block && n.nextSibling && !out.endsWith('\n')) out += '\n';
      }
    }
  };
  walk(root, {});
  let prev;
  do { prev = out; out = out.replace(/<\/([biu])><\1>/g, ''); } while (out !== prev);
  return out.replace(/\n+$/, '');
}

// Description: lines starting with "-" or "•" become bullet points
function formatDesc(text, path) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  let html = '', inList = false;
  for (const l of lines) {
    const m = l.match(/^[-•*–]\s*(.*)$/);
    if (m) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${rich(m[1])}</li>`; }
    else { if (inList) { html += '</ul>'; inList = false; } html += `<p>${rich(l)}</p>`; }
  }
  if (inList) html += '</ul>';
  return `<div class="desc"${path ? ` data-edit="${path}" data-kind="desc"` : ''}>${html}</div>`;
}

// Text in the preview that can be edited right on the page. data-edit is the
// path in the resume data; data-kind says how to read the text back.
const edPlain = (path, v) => `<span data-edit="${path}" data-kind="plain">${esc(v)}</span>`;
const edRich = (path, v) => `<span data-edit="${path}" data-kind="rich">${richBlock(v)}</span>`;

const dates = (a, b) => [a, b].filter(Boolean).map(esc).join(' – ');

// ---------- form ----------
function renderLists() {
  for (const [name, def] of Object.entries(LISTS)) {
    const host = $(`[data-list="${name}"]`);
    host.innerHTML = state[name].map((item, i) => `
      <div class="repeat-item">
        <div class="repeat-head"><span>${def.label} ${i + 1}</span>
          <span>
            <button class="btn btn-secondary btn-sm" data-move="${name}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} title="Move up">↑</button>
            <button class="btn btn-secondary btn-sm" data-move="${name}" data-i="${i}" data-d="1" ${i === state[name].length - 1 ? 'disabled' : ''} title="Move down">↓</button>
            <button class="btn btn-danger btn-sm" data-del="${name}" data-i="${i}" title="Remove">✕</button>
          </span></div>
        <div class="row">
          ${def.fields.filter(f => f.half).map(f => `<div class="field"><label>${f.label}</label>
            <input type="text" data-item="${name}.${i}.${f.key}" value="${esc(item[f.key])}" placeholder="${esc(f.ph || '')}"></div>`).join('')}
        </div>
        ${def.fields.filter(f => f.area).map(f => `<div class="field"><label>${f.label}</label>
          <div class="rt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(f.label)}" data-item="${name}.${i}.${f.key}" data-ph="${esc(f.ph || '')}">${editorHtml(item[f.key])}</div></div>`).join('')}
      </div>`).join('');
  }
}

function fillForm() {
  $$('[data-bind]').forEach(el => {
    const v = getPath(state, el.dataset.bind);
    if (el.classList.contains('rt')) el.innerHTML = editorHtml(v);
    else if (el.type === 'checkbox') el.checked = !!v; else el.value = v ?? '';
  });
  renderLists();
}

const form = $('#cv-form');
form.addEventListener('input', e => {
  const el = e.target;
  let value = el.type === 'checkbox' ? el.checked : el.value;
  if (el.classList.contains('rt')) {
    if (el.textContent === '' && el.children.length <= 1) el.innerHTML = ''; // shows the placeholder again
    value = readEditor(el);
  }
  if (el.dataset.bind) setPath(state, el.dataset.bind, value);
  else if (el.dataset.item) {
    const [list, i, key] = el.dataset.item.split('.');
    state[list][+i][key] = value;
  } else return;
  changed();
});

form.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.add) { state[b.dataset.add].push({}); renderLists(); changed(); }
  if (b.dataset.del) { state[b.dataset.del].splice(+b.dataset.i, 1); renderLists(); changed(); }
  if (b.dataset.move) {
    const arr = state[b.dataset.move], i = +b.dataset.i, j = i + +b.dataset.d;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    renderLists(); changed();
  }
});

// ---------- formatting bar: B / I / U over the text being edited ----------
// Works in the fields on the left (.rt) and on the page itself ([data-edit]).
const FORMATS = [['bold', 'B', 'Bold (Ctrl+B)'], ['italic', 'I', 'Italic (Ctrl+I)'], ['underline', 'U', 'Underline (Ctrl+U)']];
const bar = document.createElement('div');
bar.className = 'rt-bar';
bar.hidden = true;
bar.setAttribute('role', 'toolbar');
bar.setAttribute('aria-label', 'Text formatting');
bar.innerHTML = FORMATS.map(([cmd, label, title]) =>
  `<button type="button" data-cmd="${cmd}" class="rt-${cmd}" title="${title}" aria-label="${title}" aria-pressed="false">${label}</button>`).join('') +
  `<span class="rt-sep"></span>
  <button type="button" data-size="-1" class="rt-size" title="Smaller text" aria-label="Smaller text">A−</button>
  <span class="rt-size-val" aria-live="polite">100%</span>
  <button type="button" data-size="1" class="rt-size rt-size-up" title="Bigger text" aria-label="Bigger text">A+</button>`;
document.body.appendChild(bar);
let editing = null;
const editable = t => t?.closest?.('.rt, #paper [data-edit]');
const pathOf = el => el.dataset.edit || el.dataset.bind || el.dataset.item;
const isPlain = el => el.dataset.kind === 'plain';
const formattable = el => !!el;
function placeBar() {
  if (!editing) return;
  const r = editing.getBoundingClientRect(), h = bar.offsetHeight || 32;
  const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
  const top = r.top - h - 6 < header + 4 ? r.bottom + 6 : r.top - h - 6;
  bar.style.top = `${Math.max(header + 4, Math.min(top, innerHeight - h - 4))}px`;
  bar.style.left = `${Math.max(4, Math.min(r.right - bar.offsetWidth, innerWidth - bar.offsetWidth - 4))}px`;
}
const CSS_ON = {
  bold: cs => +cs.fontWeight >= 600 || cs.fontWeight === 'bold',
  italic: cs => cs.fontStyle === 'italic',
  underline: cs => /underline/.test(cs.textDecorationLine || cs.textDecoration),
};
function markBar() {
  if (!editing) return;
  const cs = isPlain(editing) && getComputedStyle(editing);
  bar.querySelectorAll('[data-cmd]').forEach(b => {
    let on = false;
    try { on = cs ? CSS_ON[b.dataset.cmd](cs) : document.queryCommandState(b.dataset.cmd); } catch { /* ignore */ }
    b.setAttribute('aria-pressed', on);
  });
  const size = state.styles?.[pathOf(editing)]?.size || 1;
  bar.querySelector('.rt-size-val').textContent = `${Math.round(size * 100)}%`;
}
// Short texts (name, job title, company…) are formatted as a whole
function toggleWhole(el, cmd) {
  const path = pathOf(el);
  const st = (state.styles[path] ??= {});
  st[cmd] = !CSS_ON[cmd](getComputedStyle(el));
  styleField(path);
  save();
}
function changeSize(el, step) {
  const path = pathOf(el);
  const st = (state.styles[path] ??= {});
  st.size = Math.round(Math.min(2.5, Math.max(0.6, (st.size || 1) + step * 0.1)) * 100) / 100;
  if (st.size === 1) delete st.size;
  styleField(path);
  showFill();
  save();
}
document.addEventListener('focusin', e => {
  const el = editable(e.target);
  editing = formattable(el) ? el : null;
  bar.hidden = !editing;
  if (editing) { placeBar(); markBar(); }
});
document.addEventListener('focusout', e => {
  if (editable(e.target) && e.target === editing) { editing = null; bar.hidden = true; }
});
addEventListener('scroll', placeBar, { capture: true, passive: true });
addEventListener('resize', placeBar);
bar.addEventListener('mousedown', e => e.preventDefault()); // keep the text selected
bar.addEventListener('click', e => {
  const b = e.target.closest('[data-cmd], [data-size]');
  if (!b || !editing) return;
  if (b.dataset.size) changeSize(editing, +b.dataset.size);
  else if (isPlain(editing)) toggleWhole(editing, b.dataset.cmd);
  else {
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(b.dataset.cmd);
  }
  markBar();
  placeBar();
});
document.addEventListener('selectionchange', markBar);
// pasted text comes in plain, without fonts and colours from elsewhere
document.addEventListener('paste', e => {
  if (!editable(e.target)) return;
  e.preventDefault();
  let text = e.clipboardData.getData('text/plain');
  if (editable(e.target).dataset.kind === 'plain') text = text.replace(/\s*\n\s*/g, ' ');
  document.execCommand('insertText', false, text);
});
document.addEventListener('keydown', e => {
  const el = editable(e.target);
  if (!el) return;
  const plain = el.dataset.kind === 'plain';
  if (plain && e.key === 'Enter') { e.preventDefault(); return; }
  if (!(e.ctrlKey || e.metaKey)) return;
  const cmd = { b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()];
  if (!cmd) return;
  e.preventDefault();
  if (plain) toggleWhole(el, cmd); else document.execCommand(cmd);
  markBar();
});

// photo: scale down to 400 px so it fits in browser storage
$('#cv-photo').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.src = await readAsDataURL(f);
  await img.decode();
  const s = Math.min(1, 400 / Math.min(img.width, img.height));
  const side = Math.min(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(side * s);
  // square crop from the centre
  c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, c.width, c.height);
  state.personal.photo = c.toDataURL('image/jpeg', 0.85);
  changed();
});
$('#cv-photo-del').addEventListener('click', () => { state.personal.photo = ''; $('#cv-photo').value = ''; changed(); });

// ---------- preview ----------
function sections(d = state) {
  const p = d.personal;
  const exp = d.experience.map((x, i) => ({ ...x, _p: `experience.${i}` })).filter(filled);
  const edu = d.education.map((x, i) => ({ ...x, _p: `education.${i}` })).filter(filled);
  const langs = d.languages.filter(filled);
  const skills = splitList(d.skills);
  const courses = String(d.courses || '').split('\n').map(s => s.trim()).filter(Boolean);
  const contacts = [
    p.email && `✉&nbsp;${esc(p.email)}`, p.phone && `☎&nbsp;${esc(p.phone)}`, p.city && `⌂&nbsp;${esc(p.city)}`, p.web && `🔗&nbsp;${esc(p.web)}`,
  ].filter(Boolean);
  const photo = p.photo ? `<img class="photo" src="${p.photo}" alt="">` : '';
  const name = p.name ? edPlain('personal.name', p.name) : '<span class="empty-hint">Your name</span>';

  const expHtml = exp.map(x => `<div class="item"><div class="item-head"><div><span class="item-title">${edPlain(`${x._p}.role`, x.role)}</span>${x.company ? ` <span class="item-sub">· ${edPlain(`${x._p}.company`, x.company)}</span>` : ''}</div><div class="dates">${dates(x.from, x.to)}</div></div>${formatDesc(x.desc, `${x._p}.desc`)}</div>`).join('');
  const eduHtml = edu.map(x => `<div class="item"><div class="item-head"><div><span class="item-title">${edPlain(`${x._p}.school`, x.school)}</span></div><div class="dates">${dates(x.from, x.to)}</div></div>${x.field ? `<div class="item-sub">${edPlain(`${x._p}.field`, x.field)}</div>` : ''}${formatDesc(x.desc, `${x._p}.desc`)}</div>`).join('');
  const langHtml = langs.map(l => `<div class="lang"><span>${esc(l.name)}</span><span class="muted-line">${esc(l.level)}</span></div>`).join('');
  const skillHtml = skills.length ? `<div class="tags">${skills.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>` : '';
  const courseHtml = courses.length ? `<div data-edit="courses" data-kind="lines">${courses.map(c => `<div class="item" style="margin-bottom:4px">${rich(c)}</div>`).join('')}</div>` : '';
  const other = [d.driving && 'Full driving licence'].filter(Boolean);
  return { d, p, exp, edu, langs, skills, courses, contacts, photo, name, expHtml, eduHtml, langHtml, skillHtml, courseHtml, other };
}

const sec = (title, body) => body ? `<h2>${title}</h2>${body}` : '';

function tplModern(s) {
  return `<div class="cv cv-modern">
    <aside class="side">
      ${s.photo}
      ${sec('Contact', s.contacts.length ? `<ul class="contact">${s.contacts.map(c => `<li>${c}</li>`).join('')}</ul>` : '')}
      ${sec('Skills', s.skillHtml)}
      ${sec('Languages', s.langHtml)}
      ${sec('Courses & certificates', s.courseHtml)}
      ${sec('Interests', s.d.interests ? `<div>${edRich('interests', s.d.interests)}</div>` : '')}
      ${sec('Other', s.other.map(esc).join('<br>'))}
    </aside>
    <section class="main">
      <h1>${s.name}</h1>
      ${s.p.title ? `<div class="cv-title">${edPlain('personal.title', s.p.title)}</div>` : ''}
      ${sec('About me', s.d.summary ? `<div>${edRich('summary', s.d.summary)}</div>` : '')}
      ${sec('Work experience', s.expHtml)}
      ${sec('Education', s.eduHtml)}
    </section>
  </div>`;
}

function tplClassic(s) {
  return `<div class="cv cv-classic">
    <header>
      ${s.photo}
      <h1>${s.name}</h1>
      ${s.p.title ? `<div class="cv-title">${edPlain('personal.title', s.p.title)}</div>` : ''}
      ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp;·&nbsp; ')}</div>` : ''}
    </header>
    ${sec('Profile', s.d.summary ? `<div>${edRich('summary', s.d.summary)}</div>` : '')}
    ${sec('Work experience', s.expHtml)}
    ${sec('Education', s.eduHtml)}
    <div class="two">
      <div>${sec('Skills', s.skillHtml)}${sec('Courses & certificates', s.courseHtml)}</div>
      <div>${sec('Languages', s.langHtml)}${sec('Interests', s.d.interests ? `<div>${edRich('interests', s.d.interests)}</div>` : '')}${sec('Other', s.other.map(esc).join('<br>'))}</div>
    </div>
  </div>`;
}

function tplMinimal(s) {
  const parts = String(s.p.name || '').trim().split(/\s+/);
  const nameHtml = s.p.name ? `${esc(parts.slice(0, -1).join(' '))} <b>${esc(parts.slice(-1)[0])}</b>` : s.name;
  const grid = (items, fn) => items.map(fn).join('');
  return `<div class="cv cv-minimal">
    <header>
      <div>
        <h1>${nameHtml}</h1>
        ${s.p.title ? `<div class="cv-title">${edPlain('personal.title', s.p.title)}</div>` : ''}
        ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp; ')}</div>` : ''}
      </div>
      ${s.photo}
    </header>
    <hr>
    ${sec('About me', s.d.summary ? `<div>${edRich('summary', s.d.summary)}</div>` : '')}
    ${sec('Experience', grid(s.exp, x => `<div class="grid-item"><div class="dates">${dates(x.from, x.to)}</div><div><span class="item-title">${edPlain(`${x._p}.role`, x.role)}</span>${x.company ? ` <span class="item-sub">· ${edPlain(`${x._p}.company`, x.company)}</span>` : ''}${formatDesc(x.desc, `${x._p}.desc`)}</div></div>`))}
    ${sec('Education', grid(s.edu, x => `<div class="grid-item"><div class="dates">${dates(x.from, x.to)}</div><div><span class="item-title">${edPlain(`${x._p}.school`, x.school)}</span>${x.field ? `<div class="item-sub">${edPlain(`${x._p}.field`, x.field)}</div>` : ''}${formatDesc(x.desc, `${x._p}.desc`)}</div></div>`))}
    ${s.skills.length ? `<div class="grid-item" style="margin-top:20px"><h2 style="margin:0">Skills</h2><div>${s.skillHtml}</div></div>` : ''}
    ${s.langs.length ? `<div class="grid-item"><h2 style="margin:0">Languages</h2><div>${s.langHtml}</div></div>` : ''}
    ${s.courses.length ? `<div class="grid-item"><h2 style="margin:0">Courses</h2><div>${s.courseHtml}</div></div>` : ''}
    ${s.d.interests ? `<div class="grid-item"><h2 style="margin:0">Interests</h2><div>${edRich('interests', s.d.interests)}</div></div>` : ''}
    ${s.other.length ? `<div class="grid-item"><h2 style="margin:0">Other</h2><div>${s.other.map(esc).join('<br>')}</div></div>` : ''}
  </div>`;
}

// shared little pieces for the newer templates
const txt = (v, path) => v ? `<div>${path ? edRich(path, v) : richBlock(v)}</div>` : '';
const otherHtml = s => s.other.map(esc).join('<br>');
const titleHtml = s => s.p.title ? `<div class="cv-title">${edPlain('personal.title', s.p.title)}</div>` : '';
const initials = s => String(s.p.name || '').trim().split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const sideBlocks = s => `
  ${sec('Skills', s.skillHtml)}
  ${sec('Languages', s.langHtml)}
  ${sec('Courses & certificates', s.courseHtml)}
  ${sec('Interests', txt(s.d.interests, 'interests'))}
  ${sec('Other', otherHtml(s))}`;

function tplExecutive(s) {
  return `<div class="cv cv-executive">
    <header>
      ${s.photo}
      <div><h1>${s.name}</h1>${titleHtml(s)}</div>
    </header>
    ${s.contacts.length ? `<div class="contact-bar">${s.contacts.map(c => `<span>${c}</span>`).join('')}</div>` : ''}
    <div class="body">
      <section class="main">
        ${sec('Profile', txt(s.d.summary, 'summary'))}
        ${sec('Work experience', s.expHtml)}
        ${sec('Education', s.eduHtml)}
      </section>
      <aside>${sideBlocks(s)}</aside>
    </div>
  </div>`;
}

function tplTimeline(s) {
  const tl = (items, fn) => items.length ? `<div class="tl">${items.map(fn).join('')}</div>` : '';
  const row = (x, t, sub) => `<div class="tl-item"><div class="dates">${dates(x.from, x.to) || '&nbsp;'}</div>
    <div class="item-title">${edPlain(`${x._p}.${t}`, x[t])}</div>${x[sub] ? `<div class="item-sub">${edPlain(`${x._p}.${sub}`, x[sub])}</div>` : ''}${formatDesc(x.desc, `${x._p}.desc`)}</div>`;
  return `<div class="cv cv-timeline">
    <header>
      <div><h1>${s.name}</h1>${titleHtml(s)}
      ${s.contacts.length ? `<div class="contact-line">${s.contacts.join('<i></i>')}</div>` : ''}</div>
      ${s.photo}
    </header>
    ${sec('About me', txt(s.d.summary, 'summary'))}
    ${sec('Experience', tl(s.exp, x => row(x, 'role', 'company')))}
    ${sec('Education', tl(s.edu, x => row(x, 'school', 'field')))}
    <div class="three">
      <div>${sec('Skills', s.skillHtml)}</div>
      <div>${sec('Languages', s.langHtml)}</div>
      <div>${sec('Courses', s.courseHtml)}${sec('Interests', txt(s.d.interests, 'interests'))}${sec('Other', otherHtml(s))}</div>
    </div>
  </div>`;
}

function tplElegant(s) {
  const h = (t, body) => body ? `<h2><span>${t}</span></h2>${body}` : '';
  return `<div class="cv cv-elegant">
    <header>
      ${s.photo}
      <h1>${s.name}</h1>
      ${titleHtml(s)}
      ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp;◆&nbsp; ')}</div>` : ''}
    </header>
    ${h('Profile', s.d.summary ? `<div class="center">${edRich('summary', s.d.summary)}</div>` : '')}
    ${h('Experience', s.expHtml)}
    ${h('Education', s.eduHtml)}
    ${h('Skills', s.skills.length ? `<div class="center">${s.skills.map(esc).join(' · ')}</div>` : '')}
    <div class="two">
      <div>${h('Languages', s.langHtml)}</div>
      <div>${h('Courses', s.courseHtml)}</div>
    </div>
    ${h('Interests', s.d.interests ? `<div class="center">${edRich('interests', s.d.interests)}</div>` : '')}
    ${h('Other', s.other.length ? `<div class="center">${otherHtml(s)}</div>` : '')}
  </div>`;
}

function tplCreative(s) {
  return `<div class="cv cv-creative">
    <header>
      <div class="avatar">${s.photo || `<span>${esc(initials(s))}</span>`}</div>
      <div><h1>${s.name}</h1>${titleHtml(s)}
      ${s.d.summary ? `<div class="summary">${edRich('summary', s.d.summary)}</div>` : ''}</div>
    </header>
    <div class="body">
      <section class="main">
        ${sec('Experience', s.expHtml)}
        ${sec('Education', s.eduHtml)}
      </section>
      <aside>
        ${sec('Contact', s.contacts.length ? `<ul class="contact">${s.contacts.map(c => `<li>${c}</li>`).join('')}</ul>` : '')}
        ${sideBlocks(s)}
      </aside>
    </div>
  </div>`;
}

function tplCompact(s) {
  return `<div class="cv cv-compact">
    <header>
      <div><h1>${s.name}</h1>${titleHtml(s)}</div>
      ${s.contacts.length ? `<ul class="contact">${s.contacts.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
    </header>
    ${s.d.summary ? `<div class="summary">${edRich('summary', s.d.summary)}</div>` : ''}
    <div class="cols">
      <section>${sec('Experience', s.expHtml)}</section>
      <section>${sec('Education', s.eduHtml)}${sideBlocks(s)}</section>
    </div>
  </div>`;
}

function tplIvy(s) {
  return `<div class="cv cv-ivy">
    <div class="vine">${ivySvg({ w: 120, h: 230, leaves: 5, seed: 7, size: 0.8 })}</div>
    <header>
      ${s.photo}
      <div><h1>${s.name}</h1>${titleHtml(s)}
      ${s.contacts.length ? `<div class="contact-line">${s.contacts.join(' &nbsp;•&nbsp; ')}</div>` : ''}</div>
    </header>
    ${sec('About me', txt(s.d.summary, 'summary'))}
    <div class="body">
      <section>
        ${sec('Experience', s.expHtml)}
        ${sec('Education', s.eduHtml)}
      </section>
      <aside>${sideBlocks(s)}</aside>
    </div>
  </div>`;
}

const TEMPLATES = {
  modern: ['Modern', tplModern], classic: ['Classic', tplClassic], minimal: ['Minimal', tplMinimal],
  executive: ['Executive', tplExecutive], timeline: ['Timeline', tplTimeline], elegant: ['Elegant', tplElegant],
  creative: ['Creative', tplCreative], compact: ['Compact', tplCompact], ivy: ['Ivy', tplIvy],
};
const COLORS = ['#1f5230', '#1e3a5f', '#2b6cb0', '#0f766e', '#6b21a8', '#9d174d', '#b45309', '#b91c1c', '#374151', '#111111'];

const paper = $('#paper');
function renderPreview() {
  const s = sections();
  const tpl = (TEMPLATES[state.template] || TEMPLATES.modern)[1];
  paper.innerHTML = tpl(s);
  markPicker();
  paper.firstElementChild.style.setProperty('--accent', state.color);
  makeEditable();
  fitPaper();
  applyScale();
}

// ---------- editing right on the page ----------
function readPreview(el) {
  const kind = el.dataset.kind;
  if (kind === 'plain') return el.textContent.replace(/\s*\n\s*/g, ' ').replace(/\u00a0/g, ' ');
  if (kind === 'desc' && el.children.length) {
    const lines = [];
    for (const n of el.childNodes) {
      if (n.nodeName === 'UL' || n.nodeName === 'OL') {
        for (const li of n.children) { const t = readEditor(li); if (t.trim()) lines.push(`- ${t}`); }
      } else if (n.nodeType === 1) { const t = readEditor(n); if (t.trim()) lines.push(t); }
      else if (n.nodeType === 3 && n.nodeValue.trim()) lines.push(n.nodeValue.trim());
    }
    return lines.join('\n');
  }
  return readEditor(el);
}
// show the same text in the matching field on the left
function syncField(path) {
  const v = getPath(state, path) ?? '';
  const f = form.querySelector(`[data-bind="${path}"], [data-item="${path}"]`);
  if (!f) return;
  if (f.classList.contains('rt')) f.innerHTML = editorHtml(v); else f.value = v;
}
// size and whole-text formatting chosen with the bar, per text
function styleField(path) {
  const st = state.styles?.[path] || {};
  paper.querySelectorAll(`[data-edit="${CSS.escape(path)}"]`).forEach(el => {
    el.style.fontSize = st.size ? `${st.size}em` : '';
    el.style.fontWeight = st.bold === undefined ? '' : st.bold ? '700' : '400';
    el.style.fontStyle = st.italic === undefined ? '' : st.italic ? 'italic' : 'normal';
    el.style.textDecoration = st.underline === undefined ? '' : st.underline ? 'underline' : 'none';
    if (st.size && !/^(plain|rich)$/.test(el.dataset.kind)) el.style.display = 'block';
  });
}
function makeEditable() {
  state.styles ??= {};
  Object.keys(state.styles).forEach(styleField);
  paper.querySelectorAll('[data-edit]').forEach(el => {
    if (el.dataset.kind === 'plain') {
      try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
    } else el.contentEditable = 'true';
    el.spellcheck = true;
  });
}
paper.addEventListener('input', e => {
  const el = e.target.closest?.('[data-edit]');
  if (!el) return;
  setPath(state, el.dataset.edit, readPreview(el));
  syncField(el.dataset.edit);
  showFill();
  save();
});
// when you leave the page text, redraw it cleanly (bullets, empty parts)
paper.addEventListener('focusout', () => {
  setTimeout(() => { if (!paper.contains(document.activeElement)) renderPreview(); }, 0);
});

// ---------- size: everything on the page grows or shrinks together ----------
const scaleInput = $('#cv-scale');
const clampScale = v => Math.min(1.4, Math.max(0.7, +v || 1));
function applyScale() {
  const cv = paper.firstElementChild;
  if (!cv) return;
  const k = clampScale(state.scale);
  // zoom the content but keep it exactly one A4 page wide
  cv.style.zoom = k;
  cv.style.width = `${210 / k}mm`;
  cv.style.minHeight = `${297 / k}mm`;
  scaleInput.value = Math.round(k * 100);
  $('#cv-scale-val').textContent = `${Math.round(k * 100)} %`;
  showFill();
}
// how much of one page the content uses (1 = exactly one page)
function pageFill() {
  const cv = paper.firstElementChild;
  const keep = cv.style.minHeight;
  cv.style.minHeight = '0';
  const h = cv.getBoundingClientRect().height;
  cv.style.minHeight = keep;
  const page = paper.getBoundingClientRect().width * 297 / 210;
  return page ? h / page : 0;
}
function showFill() {
  const el = $('#cv-fill');
  if (!paper.offsetWidth) { el.textContent = ''; return; }
  const f = pageFill();
  const pages = Math.ceil(f - 0.003);
  el.textContent = pages > 1 ? `Runs onto page ${pages}` : `Page ${Math.round(f * 100)} % full`;
  el.classList.toggle('over', pages > 1);
}
scaleInput.addEventListener('input', () => {
  state.scale = clampScale(scaleInput.value / 100);
  applyScale();
  save();
});
// largest size that still fits on one page
$('#cv-fit').addEventListener('click', () => {
  if (!paper.offsetWidth) return;
  let lo = 0.7, hi = 1.4;
  const fits = k => { state.scale = k; applyScale(); return pageFill() <= 0.97; };
  if (fits(hi)) { save(); return; }
  if (!fits(lo)) { save(); return; }
  for (let n = 0; n < 9; n++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
  state.scale = Math.floor(lo * 100) / 100;
  applyScale();
  save();
});

// Scale the A4 preview to fit the column
function fitPaper() {
  const wrap = $('#paper-wrap'), scaler = $('#paper-scale');
  const avail = wrap.clientWidth - 36;
  const full = 210 * 96 / 25.4; // 210 mm in px
  scaler.style.zoom = Math.min(1, avail / full);
}
window.addEventListener('resize', () => { fitPaper(); showFill(); });

// ---------- saving ----------
let saveTimer;
function changed() {
  renderPreview();
  save();
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const ok = store.set('cv', state);
    $('#cv-saved').textContent = ok ? '✓ Saved in this browser' : '⚠ Could not save (the photo may be too large)';
  }, 400);
}

$('#cv-pdf').addEventListener('click', () => {
  const name = (state.personal.name || 'resume').trim();
  printElement(paper, `Resume – ${name}`);
});
$('#cv-sample').addEventListener('click', () => {
  if (filled(state.personal) && !confirm('Replace your details with the example?')) return;
  state = structuredClone(SAMPLE); fillForm(); changed();
});
$('#cv-reset').addEventListener('click', () => {
  if (!confirm('Delete your whole resume? This cannot be undone.')) return;
  state = EMPTY(); fillForm(); changed();
});
$('#cv-export').addEventListener('click', () => {
  downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'resume-backup.json');
});
$('#cv-import').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    state = Object.assign(EMPTY(), JSON.parse(await f.text()));
    fillForm(); changed();
  } catch { alert('Could not read the file. Is it a backup from this site?'); }
  e.target.value = '';
});

// ---------- step 1: template gallery (thumbnails use example data) ----------
const BLURBS = {
  modern: 'Colored sidebar, easy to scan', classic: 'Centered header, timeless', minimal: 'Lots of white space',
  executive: 'Dark header band, senior roles', timeline: 'Career on a timeline', elegant: 'Serif type, centered',
  creative: 'Big initials or photo', compact: 'Fits a lot on one page', ivy: 'Cream paper with ivy',
};
function buildPicker() {
  const host = $('#tpl-picker');
  const demo = sections(SAMPLE);
  host.innerHTML = Object.entries(TEMPLATES).map(([key, [label, fn]]) => `
    <div class="tpl-card" role="button" tabindex="0" data-tpl="${key}" aria-label="Use the ${label} template">
      <div class="tpl-mini" aria-hidden="true"><div class="tpl-mini-inner">${fn(demo)}</div></div>
      <div class="tpl-info"><b>${label}</b><span>${BLURBS[key]}</span></div>
    </div>`).join('');
  const pick = card => {
    state.template = card.dataset.tpl;
    showEditor(true);
    changed();
  };
  host.addEventListener('click', e => { const c = e.target.closest('[data-tpl]'); if (c) pick(c); });
  host.addEventListener('keydown', e => {
    const c = e.target.closest('[data-tpl]');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(c); }
  });
  new ResizeObserver(scaleThumbs).observe(host);

  $('#tpl-change').addEventListener('click', () => showEditor(false));

  const sw = $('#cv-swatches');
  sw.innerHTML = COLORS.map(c => `<button type="button" class="swatch" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('');
  sw.addEventListener('click', e => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    state.color = b.dataset.color; $('#cv-color').value = state.color; changed();
  });
}
// thumbnails are real A4 pages scaled down to the card width
function scaleThumbs() {
  const full = 210 * 96 / 25.4;
  $$('.tpl-mini').forEach(m => { m.firstElementChild.style.transform = `scale(${m.clientWidth / full})`; });
}
function showEditor(on) {
  $('#cv-gallery').hidden = on;
  $('#cv-app').hidden = !on;
  if (on) { fitPaper(); showFill(); } else { scaleThumbs(); markPicker(); }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function markPicker() {
  $$('.tpl-card').forEach(b => b.classList.toggle('active', b.dataset.tpl === state.template));
  $$('.tpl-mini .cv').forEach(el => el.style.setProperty('--accent', state.color));
  $$('.swatch').forEach(b => b.classList.toggle('active', b.dataset.color.toLowerCase() === String(state.color).toLowerCase()));
  $('#tpl-current-name').textContent = (TEMPLATES[state.template] || TEMPLATES.modern)[0];
}

buildPicker();
fillForm();
renderPreview();
