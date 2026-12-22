// node scripts/sound/render.js OUT [TAKES] [filter] : every take, dry, as 32-bit WAV, with how long each took to make
'use strict';
const fs = require('fs'), path = require('path');
const F = require(path.join(__dirname, '..', '..', 'static', 'js', 'foley.js'));
const [out, takes = '3', filter] = process.argv.slice(2);
if (!out) { console.log('node scripts/sound/render.js OUT [TAKES] [filter]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const ARGS = { 'card.tick': [0, 1], 'bell.enter': [0, 5], 'bell.ring': [0, 3, 5], 'bell.answer': [0, 3, 5], 'room.tick': [0, 1], 'room.far': [0, 1], 'room.air': [0, 1] };
function wav(chs, rate) {
  const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(3, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * c * 4, 28);
  b.writeUInt16LE(c * 4, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * c * 4, 40);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeFloatLE(chs[k][i], 44 + (i * c + k) * 4);
  return b;
}
let bytes = 0, ms = 0;
for (const name of F.names) {
  if (filter && !new RegExp(filter).test(name)) continue;
  for (const a of ARGS[name] || [undefined]) for (let k = 0; k < +takes; k++) {
    const id = a === undefined ? name : name + '@' + a, t0 = performance.now();
    F.sow(7919 * (k + 1) + 31 * (a || 0));
    const chs = F.make(id), took = performance.now() - t0, peak = Math.max(...chs.map(x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
    if (chs.some(x => x.some(v => !Number.isFinite(v)))) console.log('NOT A NUMBER', id);
    ms += took; bytes += chs.length * chs[0].length * 4;
    fs.writeFileSync(path.join(out, `${id}.${k}.wav`), wav(chs, F.rate));
    if (!k) console.log(id.padEnd(16), (chs[0].length / F.rate).toFixed(2) + 's', chs.length + 'ch', took.toFixed(0).padStart(4) + 'ms', 'peak', (20 * Math.log10(peak)).toFixed(1).padStart(6), 'LUFS', F.loudness(chs).toFixed(1));
  }
}
console.log((bytes / 1e6 / +takes).toFixed(1) + ' MB a take of everything,', (ms / +takes).toFixed(0) + ' ms to make it');
