// ===== Video editor: trim, cut and delete parts, export to MP4 – all in the browser =====
import { $, downloadBlob, baseName, setStatus, setProgress, makeDropzone } from './common.js?v=14';

// Loaded only when exporting, so the editor itself stays tiny.
const LIB = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/+esm';
const MIN = 0.1; // shortest clip in seconds

const video = $('#video');
const scroller = $('#tl-scroll');
const track = $('#tl-track');
const ruler = $('#tl-ruler');
const head = $('#tl-head');

let file = null, url = null, length = 0;
let clips = [];          // parts of the source that are kept: { s, e } in seconds, in order
let selected = 0;
let playing = -1;        // index of the clip being played, -1 when paused
let pos = 0;             // playhead on the timeline (cut parts are not counted)
let pps = 50;            // pixels per second
let thumbs = [];
let history = [];
let exporting = false;

const total = () => clips.reduce((t, c) => t + c.e - c.s, 0);
const offset = i => clips.slice(0, i).reduce((t, c) => t + c.e - c.s, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// Which clip is at this timeline position, and where in the source file is that.
function locate(t) {
  let start = 0;
  for (let i = 0; i < clips.length; i++) {
    const d = clips[i].e - clips[i].s;
    if (t < start + d || i === clips.length - 1) return { i, src: clips[i].s + clamp(t - start, 0, d) };
    start += d;
  }
}

// ---------- Loading ----------
const once = (el, ev) => new Promise((resolve, reject) => {
  const done = () => { el.removeEventListener(ev, done); el.removeEventListener('error', fail); resolve(); };
  const fail = () => { el.removeEventListener(ev, done); el.removeEventListener('error', fail); reject(new Error('this browser cannot play the file')); };
  el.addEventListener(ev, done);
  el.addEventListener('error', fail);
});

async function open(f) {
  const status = $('#status');
  try {
    setStatus(status, 'Opening the video…');
    pause();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(f);
    video.src = url;
    await once(video, 'loadedmetadata');
    // recordings from some browsers report no length until the end was visited
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e9;
      await once(video, 'durationchange');
    }
    if (!video.videoWidth) throw new Error('there is no picture in this file');
    file = f;
    length = video.duration;
    clips = [{ s: 0, e: length }];
    selected = 0; history = []; thumbs = [];
    $('#editor').classList.remove('hide');
    $('#drop').classList.add('hide');
    fit();
    seek(0);
    setStatus(status, '');
    makeThumbs(url);
  } catch (e) {
    console.error(e);
    setStatus(status, `It didn't work: ${e.message || e}. MP4 and WebM files work best.`, 'err');
  }
}
makeDropzone($('#drop'), ([f]) => open(f));

// Small pictures along the timeline, taken one by one from a second, hidden player.
async function makeThumbs(src) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'auto'; v.src = src;
  try {
    await once(v, 'loadeddata');
    const n = clamp(Math.round(length), 12, 48);
    const c = document.createElement('canvas');
    c.height = 64;
    c.width = Math.round(64 * v.videoWidth / v.videoHeight);
    for (let k = 0; k < n; k++) {
      if (url !== src) return;
      v.currentTime = (k + 0.5) * length / n;
      await once(v, 'seeked');
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      thumbs.push(c.toDataURL('image/jpeg', 0.6));
      if (k % 6 === 5 || k === n - 1) { thumbs.total = n; render(); }
    }
    thumbs.total = n;
    render();
  } catch (e) { console.warn('No thumbnails:', e); }
}

// ---------- Timeline ----------
function fit() {
  pps = Math.max(4, (scroller.clientWidth - 10) / total()) * $('#zoom').value / 100;
  render();
}

function render() {
  const width = total() * pps;
  track.style.width = ruler.style.width = `${width}px`;
  let x = 0;
  track.querySelectorAll('.clip').forEach(el => el.remove());
  clips.forEach((c, i) => {
    const el = document.createElement('div');
    el.className = `clip${i === selected ? ' selected' : ''}`;
    el.dataset.i = i;
    el.style.left = `${x}px`;
    el.style.width = `${(c.e - c.s) * pps}px`;
    // the strip covers the whole source; the clip shows just its own window of it
    const strip = document.createElement('div');
    strip.className = 'strip';
    strip.style.cssText = `width:${length * pps}px;left:${-c.s * pps}px`;
    for (let k = 0; k < thumbs.length; k++) {
      const img = document.createElement('img');
      img.src = thumbs[k];
      img.alt = '';
      img.draggable = false;
      img.style.width = `${100 / thumbs.total}%`;
      strip.append(img);
    }
    el.append(strip);
    el.insertAdjacentHTML('beforeend', '<i class="trim left" title="Drag to trim"></i><i class="trim right" title="Drag to trim"></i>');
    track.insertBefore(el, head);
    x += (c.e - c.s) * pps;
  });

  const step = [0.5, 1, 2, 5, 10, 30, 60, 120, 300, 600].find(s => s * pps >= 70) || 1200;
  let ticks = '';
  for (let t = 0; t <= total(); t += step) ticks += `<span style="left:${t * pps}px">${fmt(t).replace('.0', '')}</span>`;
  ruler.innerHTML = ticks;
  update();
}

function update() {
  head.style.left = `${pos * pps}px`;
  $('#time').textContent = `${fmt(pos)} / ${fmt(total())}`;
  $('#del').disabled = clips.length < 2;
  $('#undo').disabled = !history.length;
  $('#play').textContent = playing < 0 ? '▶ Play' : '❚❚ Pause';
}

function seek(t) {
  pos = clamp(t, 0, total());
  const at = locate(pos);
  video.currentTime = Math.min(at.src, length - 0.001);
  if (playing >= 0) playing = at.i;
  update();
}

// ---------- Playback: play the source and jump over what was cut out ----------
function play() {
  if (pos >= total() - 0.05) pos = 0;
  const at = locate(pos);
  video.currentTime = at.src;
  playing = at.i;
  video.play().catch(() => pause());
  update();
  requestAnimationFrame(tick);
}
function pause() {
  playing = -1;
  video.pause();
  update();
}
function tick() {
  if (playing < 0) return;
  const c = clips[playing];
  if (video.currentTime >= c.e - 0.015 || video.ended) {
    if (playing === clips.length - 1) { pos = total(); pause(); return; }
    playing++;
    video.currentTime = clips[playing].s;
    if (video.paused) video.play().catch(() => pause());
  } else {
    pos = offset(playing) + clamp(video.currentTime - c.s, 0, c.e - c.s);
  }
  update();
  const x = pos * pps;
  if (x < scroller.scrollLeft || x > scroller.scrollLeft + scroller.clientWidth - 20) scroller.scrollLeft = x - 40;
  requestAnimationFrame(tick);
}
const toggle = () => (playing < 0 ? play() : pause());

// ---------- Editing ----------
const snapshot = () => JSON.stringify({ clips, selected });
function remember(state = snapshot()) {
  history.push(state);
  if (history.length > 50) history.shift();
}
function undo() {
  const s = history.pop();
  if (!s) return;
  pause();
  ({ clips, selected } = JSON.parse(s));
  fit();
  seek(Math.min(pos, total()));
}
function split() {
  const at = locate(pos);
  const c = clips[at.i];
  if (at.src - c.s < MIN || c.e - at.src < MIN) {
    setStatus($('#status'), 'Move the playhead inside a clip, a bit away from its edges, then cut.');
    return;
  }
  pause();
  remember();
  clips.splice(at.i, 1, { s: c.s, e: at.src }, { s: at.src, e: c.e });
  selected = at.i + 1;
  setStatus($('#status'), 'Cut. Click the part you do not want and press Delete.');
  render();
}
function remove() {
  if (clips.length < 2) return;
  pause();
  remember();
  const start = offset(selected);
  clips.splice(selected, 1);
  selected = Math.min(selected, clips.length - 1);
  setStatus($('#status'), '');
  fit();
  seek(start);
}

// Pointer on the timeline: drag a clip edge to trim, anywhere else to move the playhead.
let drag = null;
const timeAt = e => (e.clientX - track.getBoundingClientRect().left) / pps;

scroller.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !file || exporting) return;
  const rect = scroller.getBoundingClientRect();
  if (e.clientY > rect.top + scroller.clientHeight) return; // the scrollbar
  e.preventDefault();
  scroller.setPointerCapture(e.pointerId);
  pause();
  const clip = e.target.closest('.clip');
  if (clip) selected = +clip.dataset.i;
  if (e.target.classList.contains('trim')) {
    const c = clips[selected];
    drag = { side: e.target.classList.contains('left') ? 's' : 'e', x: e.clientX, from: { ...c }, before: snapshot() };
    render();
  } else {
    drag = { side: null };
    seek(timeAt(e));
    if (clip) render();
  }
});
scroller.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.side) { seek(timeAt(e)); return; }
  const c = clips[selected];
  const moved = (e.clientX - drag.x) / pps;
  if (drag.side === 's') c.s = clamp(drag.from.s + moved, selected ? clips[selected - 1].e : 0, c.e - MIN);
  else c.e = clamp(drag.from.e + moved, c.s + MIN, selected < clips.length - 1 ? clips[selected + 1].s : length);
  render();
  // show the frame at the edge being dragged
  video.currentTime = drag.side === 's' ? c.s : Math.max(c.s, c.e - 0.03);
});
const release = () => {
  if (drag?.side) {
    if (snapshot() !== drag.before) remember(drag.before);
    const c = clips[selected];
    pos = offset(selected) + (drag.side === 's' ? 0 : c.e - c.s);
    fit(); // fill the width again with what is left
    seek(pos);
  }
  drag = null;
};
scroller.addEventListener('pointerup', release);
scroller.addEventListener('pointercancel', release);

$('#play').addEventListener('click', toggle);
video.addEventListener('click', toggle);
$('#split').addEventListener('click', split);
$('#del').addEventListener('click', remove);
$('#undo').addEventListener('click', undo);
$('#zoom').addEventListener('input', fit);
addEventListener('resize', () => { if (file) fit(); });
document.addEventListener('keydown', e => {
  if (!file || exporting || e.target.closest('input, select, textarea, summary')) return;
  const key = e.key.toLowerCase();
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if ((e.ctrlKey || e.metaKey) && key === 'z') { e.preventDefault(); undo(); }
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (key === 's') split();
  else if (key === 'delete' || key === 'backspace') { e.preventDefault(); remove(); }
  else if (key === 'arrowleft' || key === 'arrowright') {
    e.preventDefault();
    pause();
    seek(pos + (key === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30));
  }
});
// Space must not also press the focused button
document.addEventListener('keyup', e => { if (file && e.code === 'Space' && e.target.closest('button')) e.preventDefault(); });

$('#new').addEventListener('click', () => $('#drop input').click());

// ---------- Export ----------
async function render_mp4(progress) {
  const mb = await import(LIB);
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
  const vt = await input.getPrimaryVideoTrack();
  if (!vt || !(await vt.canDecode())) throw new Error('this browser cannot decode the video');
  const at = await input.getPrimaryAudioTrack();
  const first = await input.getFirstTimestamp();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat(), target: new mb.BufferTarget() });

  const size = { width: vt.codedWidth, height: vt.codedHeight };
  const vcodec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], size);
  if (!vcodec) throw new Error('this browser cannot encode video, try a current Chrome or Edge');
  const vout = new mb.VideoSampleSource({ codec: vcodec, bitrate: mb.QUALITY_HIGH });
  output.addVideoTrack(vout, { rotation: vt.rotation });

  let aout = null, silent = false;
  if (at) {
    const acodec = (await at.canDecode()) && await mb.getFirstEncodableAudioCodec(['aac', 'opus'],
      { numberOfChannels: at.numberOfChannels, sampleRate: at.sampleRate });
    if (acodec) {
      aout = new mb.AudioSampleSource({ codec: acodec, bitrate: mb.QUALITY_HIGH });
      output.addAudioTrack(aout);
    } else silent = true;
  }
  await output.start();

  const sum = total();
  const video_ = async () => {
    const sink = new mb.VideoSampleSink(vt);
    let at0 = 0, last = -1;
    for (const c of clips) {
      let key = true;
      for await (const sample of sink.samples(first + c.s, first + c.e)) {
        const t = at0 + Math.max(0, sample.timestamp - first - c.s);
        if (t > last) {
          const end = at0 + Math.min(c.e - c.s, sample.timestamp + sample.duration - first - c.s);
          sample.setTimestamp(t);
          sample.setDuration(Math.max(0.001, end - t));
          await vout.add(sample, { keyFrame: key });
          key = false;
          last = t;
          progress(t / sum);
        }
        sample.close();
      }
      at0 += c.e - c.s;
    }
    vout.close();
  };
  const audio_ = async () => {
    if (!aout) return;
    const sink = new mb.AudioSampleSink(at);
    let at0 = 0;
    for (const c of clips) {
      for await (const sample of sink.samples(first + c.s, first + c.e)) {
        // cut the chunk exactly at the clip borders, so sound and picture stay in step
        const rate = sample.sampleRate, begin = first + c.s - sample.timestamp;
        const from = Math.max(0, Math.round(begin * rate));
        const to = Math.min(sample.numberOfFrames, Math.round((first + c.e - sample.timestamp) * rate));
        if (to > from) {
          const piece = from === 0 && to === sample.numberOfFrames ? sample : sample.trim(from, to);
          piece.setTimestamp(at0 + Math.max(0, from / rate - begin));
          await aout.add(piece);
          if (piece !== sample) piece.close();
        }
        sample.close();
      }
      at0 += c.e - c.s;
    }
    aout.close();
  };
  // both at once: the file writer needs picture and sound to arrive side by side
  await Promise.all([video_(), audio_()]);
  await output.finalize();
  return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), silent };
}

$('#export').addEventListener('click', async () => {
  const status = $('#status'), prog = $('#progress');
  pause();
  exporting = true;
  $('#editor').classList.add('busy');
  setStatus(status, 'Exporting… keep this tab open.');
  setProgress(prog, 0);
  try {
    if (!('VideoEncoder' in window)) throw new Error('this browser cannot encode video, try a current Chrome, Edge or Firefox');
    const { blob, silent } = await render_mp4(p => setProgress(prog, p));
    downloadBlob(blob, `${baseName(file.name)}-edited.mp4`);
    setStatus(status, `Done. The video was saved to your downloads.${silent ? ' This browser could not keep the sound.' : ''}`, 'ok');
  } catch (e) {
    console.error(e);
    setStatus(status, `It didn't work: ${e.message || e}.`, 'err');
  }
  setProgress(prog, null);
  $('#editor').classList.remove('busy');
  exporting = false;
});
