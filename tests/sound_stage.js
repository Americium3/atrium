/* A hall with no page and no speaker: enough of window, document, Worker and
   Web Audio for node to run static/js/sound.js and write down what it asks
   for. The clock only moves when it is told to. test_sound.py uses it. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'static', 'js');
const read = f => fs.readFileSync(path.join(JS, f), 'utf8');
const FOLEY = new vm.Script(read('foley.js')), SOUND = new vm.Script(read('sound.js'));

module.exports = function stage(set) {
  set = Object.assign({ sound: 'fx', theme: 'onyx', motion: 'full', bells: 3, seed: 7 }, set);
  let now = 1000, seq = 0, queue = [], live = [];
  const S = { contexts: [], played: [], workers: 0, asked: [], root: { dataset: { sound: set.sound, theme: set.theme, motion: set.motion } } };
  const later = (fn, ms) => { queue.push({ at: now + Math.max(0, ms || 0), n: ++seq, fn }); return seq; };
  const cancel = n => { queue = queue.filter(q => q.n !== n); };
  const breathe = () => new Promise(r => setImmediate(r));
  S.run = async ms => {
    const end = now + ms;
    for (;;) {
      await breathe();
      queue.sort((a, b) => a.at - b.at || a.n - b.n);
      if (!queue.length || queue[0].at > end) break;
      const q = queue.shift();
      now = Math.max(now, q.at);
      q.fn();
    }
    now = end;
  };
  let dice = set.seed;
  const random = () => { dice = (dice * 1103515245 + 12345) & 0x7fffffff; return dice / 0x7fffffff; };
  const FairMath = Object.create(Math, { random: { value: random } });

  /* ---- Web Audio */
  class Param {
    constructor(v) { this.value = v; this.ramps = []; }
    setValueAtTime(v) { this.value = v; }
    linearRampToValueAtTime(v, t) { this.ramps.push([v, t]); }
    setTargetAtTime(v, t) { this.ramps.push([v, t]); }
    cancelScheduledValues() { this.ramps = []; }
  }
  class Node { constructor() { this.to = []; } connect(n) { this.to.push(n); return n; } disconnect() { this.to = []; } }
  class AudioContext {
    constructor(o) { this.o = o; this.state = 'suspended'; this.base = 0; this.destination = new Node(); S.contexts.push(this); }
    get currentTime() { return this.state === 'running' ? (now - this.base) / 1000 : this.stopped || 0; }
    resume() { if (this.state !== 'running') { this.base = now - (this.stopped || 0) * 1000; this.state = 'running'; } return Promise.resolve(); }
    suspend() { this.stopped = this.currentTime; this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; }
    createGain() { const n = new Node(); n.kind = 'gain'; n.gain = new Param(1); return n; }
    createStereoPanner() { const n = new Node(); n.pan = new Param(0); return n; }
    createConvolver() { const n = new Node(); n.kind = 'hall'; return n; }
    createBiquadFilter() { const n = new Node(); n.frequency = new Param(350); n.Q = new Param(1); n.gain = new Param(0); return n; }
    createDynamicsCompressor() { const n = new Node(); ['threshold', 'knee', 'ratio', 'attack', 'release'].forEach(k => { n[k] = new Param(0); }); return n; }
    createWaveShaper() { return new Node(); }
    createBufferSource() {
      const c = this, n = new Node();
      n.playbackRate = new Param(1);
      n.start = t => {
        const at = Math.max(t || 0, c.currentTime), e = { asked: now, at, ms: c.base + at * 1000, id: n.buffer.id, take: n.buffer.take, buffer: n.buffer, rate: n.playbackRate.value, loop: !!n.loop, gain: 0, hall: 0, pan: 0, end: Infinity };
        // What reaches the bus and what reaches the hall, whatever hangs between.
        (function walk(m, a, inHall) {
          if (m.pan) e.pan = m.pan.value;
          if (m.kind === 'gain') a *= m.gain.value;
          if (m.kind === 'hall') { e.hall += a; e.tail = m.buffer && m.buffer.id; return; }
          if (!m.to.length || m.frequency) { e.gain += a; return; }
          m.to.forEach(k => walk(k, a));
        })(n, 1);
        S.played.push(n.entry = e);
        if (!n.loop) { e.end = e.ms + n.buffer.length / n.buffer.sampleRate / e.rate * 1000; n.timer = later(() => n.onended && n.onended(), e.end - now); }
      };
      n.stop = t => { const end = c.base + t * 1000; if (end < n.entry.end) { n.entry.end = end; cancel(n.timer); n.timer = later(() => n.onended && n.onended(), end - now); } };
      return n;
    }
  }
  class AudioBuffer {
    constructor(o) { Object.assign(this, o); this.chs = []; this.id = S.answering; this.take = ++seq; }
    copyToChannel(x, i) { this.chs[i] = x; }
  }
  class Worker {
    constructor(url) {
      const w = this;
      S.workers++;
      w.url = url;
      w.box = { importScripts() {}, postMessage: d => later(() => { if (!w.dead) { S.answering = d.id; w.onmessage({ data: d }); } }, 1), Date, Float32Array, Float64Array, Math: FairMath, console };
      w.box.self = w.box.globalThis = w.box;
      FOLEY.runInNewContext(w.box);
    }
    postMessage(id) { S.asked.push(id); later(() => { if (!this.dead) this.box.onmessage({ data: id }); }, 1); }
    terminate() { this.dead = true; }
  }

  /* ---- the page */
  const ears = {}, on = where => (type, fn) => { (ears[where + type] = ears[where + type] || []).push(fn); };
  const fire = (where, type, e) => (ears[where + type] || []).forEach(fn => fn(e || {}));
  const hung = Array.from({ length: set.bells }, (_, i) => ({ i, classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 100 * i, width: 40 }) }));
  const window = {
    AudioContext, StereoPannerNode: class {}, Worker, innerWidth: 1600, addEventListener: on('w'),
    requestIdleCallback: fn => later(fn, 1), whenLive: fn => { S.land = fn; },
    Motion: { hear: (name, fn) => on('m')(name, fn) }
  };
  const document = { documentElement: S.root, currentScript: { src: 'http://hall/static/js/sound.js?v=1' }, visibilityState: 'visible', addEventListener: on('d'), querySelectorAll: () => hung };
  const box = Object.assign(window, { window, document, navigator: { userActivation: { isActive: false } }, performance: { now: () => now }, AudioBuffer, Date: { now: () => 1.7e12 + now }, setTimeout: later, clearTimeout: cancel, WeakMap, Float32Array, Math: FairMath, console });
  SOUND.runInNewContext(box);
  S.sound = window.Sound;
  S.bells = hung;
  S.now = () => now;
  S.tell = (name, d) => fire('m', name, d || {});
  S.press = (key = 'pointerdown', counts = true) => { box.navigator.userActivation.isActive = counts; fire('w', key); box.navigator.userActivation.isActive = false; };
  S.hide = yes => { document.visibilityState = yes ? 'hidden' : 'visible'; fire('d', 'visibilitychange'); };
  S.turn = to => { S.root.dataset.sound = to; fire('w', 'atrium:soundchange'); };
  S.since = ms => S.played.filter(p => p.asked >= ms);
  S.sounding = (ms = now) => S.played.filter(p => p.ms <= ms && p.end > ms);
  return S;
};
