// ===== Word and character counter =====
import { $, $$, esc, store } from './common.js?v=14';

const text = $('#wc-text');
const LIMITS = [
  ['X (Twitter) post', 280],
  ['Meta description (Google)', 160],
  ['YouTube title', 100],
  ['Instagram caption', 2200],
  ['YouTube description', 5000],
];
// Short words left out of "most used words"
const STOP = new Set(('a an and are as at be but by for from has have he her his i in is it its me my not of on or our she so ' +
  'that the their them they this to us was we were what when which who will with you your ' +
  'a i k o s u v z ze na je se to že do od po pro jak ale ten ta tak by byl jsem jsou jako už mi mě si').split(' '));

const seg = kind => (typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: kind }) : null);
const graphemes = seg('grapheme'), wordSeg = seg('word'), sentSeg = seg('sentence');

function words(s) {
  if (wordSeg) return [...wordSeg.segment(s)].filter(x => x.isWordLike).map(x => x.segment);
  return s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
}
// Words joined by an apostrophe or hyphen count once ("don't", "e-mail"), as in word processors
function countWords(s) {
  return (s.match(/[\p{L}\p{N}\p{M}]+(?:['’\-‐][\p{L}\p{N}\p{M}]+)*/gu) || []).length;
}
const chars = s => (graphemes ? [...graphemes.segment(s)].length : [...s].length);
function sentences(s) {
  if (!/[\p{L}\p{N}]/u.test(s)) return 0;
  if (sentSeg) return [...sentSeg.segment(s)].filter(x => /[\p{L}\p{N}]/u.test(x.segment)).length;
  return s.split(/[.!?…]+(?:\s|$)/).filter(p => /[\p{L}\p{N}]/u.test(p)).length;
}
const paragraphs = s => s.split(/\n\s*\n/).filter(p => p.trim()).length;

function duration(mins) {
  const secs = Math.round(mins * 60);
  if (secs < 60) return `${secs} s`;
  const m = Math.floor(secs / 60), r = secs % 60;
  if (m < 60) return r ? `${m} min ${r} s` : `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
const fmt = n => n.toLocaleString('en-US');

$('#wc-limits').innerHTML = LIMITS.map(([name, max], i) =>
  `<div class="wc-limit" data-i="${i}"><span>${name}</span><em></em><span class="bar"><i></i></span></div>`).join('');

function update() {
  const s = text.value;
  const n = countWords(s), c = chars(s);
  $('#s-words').textContent = fmt(n);
  $('#s-chars').textContent = fmt(c);
  $('#s-nospace').textContent = fmt(chars(s.replace(/\s+/g, '')));
  $('#s-sent').textContent = fmt(sentences(s));
  $('#s-para').textContent = fmt(paragraphs(s));
  $('#s-read').textContent = duration(n / 230);
  $('#s-speak').textContent = duration(n / 150);

  $$('.wc-limit').forEach(el => {
    const max = LIMITS[+el.dataset.i][1];
    el.classList.toggle('over', c > max);
    el.querySelector('em').textContent = c > max ? `${fmt(c - max)} over` : `${fmt(c)} / ${fmt(max)}`;
    el.querySelector('i').style.width = `${Math.min(100, (c / max) * 100)}%`;
  });

  const freq = new Map();
  for (const w of words(s)) {
    const k = w.toLocaleLowerCase();
    if (k.length < 3 || STOP.has(k) || /^\d+$/.test(k)) continue;
    freq.set(k, (freq.get(k) || 0) + 1);
  }
  const top = [...freq].filter(([, f]) => f > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
  $('#wc-top').innerHTML = top.length
    ? top.map(([w, f]) => `<li>${esc(w)}<small>× ${f}</small></li>`).join('')
    : `<li><small>${s.trim() ? 'No word is repeated yet' : 'Type some text first'}</small></li>`;
}

let saveTimer;
function changed() {
  update();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.set('wordcount', text.value), 400);
}

// ---------- Text changes ----------
const OPS = {
  upper: s => s.toLocaleUpperCase(),
  lower: s => s.toLocaleLowerCase(),
  title: s => s.toLocaleLowerCase().replace(/(^|[\s"“„(\[–—/])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase()),
  sentence: s => s.toLocaleLowerCase().replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase()),
  spaces: s => s.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
  lines: s => s.replace(/\s*\n\s*/g, ' ').trim(),
};
let undo = null;
$('.wc-tools').addEventListener('click', async e => {
  const b = e.target.closest('[data-op]');
  if (!b) return;
  const op = b.dataset.op;
  if (op === 'copy') {
    try { await navigator.clipboard.writeText(text.value); } catch { text.select(); document.execCommand('copy'); }
    b.textContent = 'Copied ✓';
    setTimeout(() => { b.textContent = 'Copy'; }, 1500);
    return;
  }
  const before = text.value;
  if (op === 'undo') { text.value = undo ?? before; undo = null; }
  else if (op === 'clear') { if (!before) return; undo = before; text.value = ''; }
  else { const after = OPS[op](before); if (after === before) return; undo = before; text.value = after; }
  $('[data-op="undo"]').hidden = undo === null;
  text.focus();
  changed();
});

text.addEventListener('input', () => { undo = null; $('[data-op="undo"]').hidden = true; changed(); });
text.value = store.get('wordcount', '');
update();
