// Original synthesized arcade effects; no network or third-party recordings.
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');
const output = path.join(__dirname, '../assets/sounds/blocks');
fs.mkdirSync(output, { recursive: true });
const rate = 22050;
function write(name, notes) {
  const duration = Math.max(...notes.map((n) => n.start + n.length));
  const count = Math.ceil(rate * duration), pcm = Buffer.alloc(count * 2);
  for (let i = 0; i < count; i++) {
    const time = i / rate;
    let sample = 0;
    for (const n of notes) {
      const t = time - n.start;
      if (t < 0 || t >= n.length) continue;
      const phase = 2 * Math.PI * (n.hz * t + (n.slide || 0) * t * t / 2);
      const envelope = Math.min(t / 0.008, 1) * Math.pow(1 - t / n.length, 2);
      sample += (Math.sin(phase) + 0.22 * Math.sin(phase * 2)) * envelope * (n.volume || 0.3);
    }
    pcm.writeInt16LE(Math.round(Math.max(-0.9, Math.min(0.9, sample)) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28); header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(path.join(output, `${name}.wav`), Buffer.concat([header, pcm]));
}
const note = (hz, start = 0, length = 0.15, slide = 0) => ({ hz, start, length, slide });
write('pick', [note(620, 0, 0.11, 900)]);
write('place', [note(180, 0, 0.13, -600), note(740, 0.015, 0.11)]);
write('clear', [note(523, 0, 0.24), note(659, 0.075, 0.24), note(784, 0.15, 0.3), note(1047, 0.225, 0.35)]);
write('correct', [note(659, 0, 0.2), note(880, 0.08, 0.2), note(1319, 0.16, 0.3)]);
write('denied', [note(160, 0, 0.2, -140), note(130, 0.08, 0.2)]);
write('over', [note(440, 0, 0.3), note(349, 0.16, 0.3), note(262, 0.32, 0.5)]);
console.log('Generated 6 block-game WAV effects.');
