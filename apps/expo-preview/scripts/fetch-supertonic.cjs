#!/usr/bin/env node
/**
 * Puts the Supertonic 3 voice model (int8, ~145 MB) into assets/supertonic so
 * the app ships with it. The files are too big for git, so this runs before
 * every build: on EAS as the eas-build-post-install hook, locally by hand
 * (`npm run fetch-supertonic`). Files already there with the right MD5 are kept.
 *
 * Source: sherpa-onnx's release sherpa-onnx-supertonic-3-tts-int8-2026-05-11,
 * mirrored on Hugging Face by its author (model licence: OpenRAIL-M, see LICENSE).
 * SUPERTONIC_SOURCE_DIR=<folder> copies from a local folder instead.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const BASE = 'https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/main';
const FILES = {
  'duration_predictor.int8.onnx': 'f85f44db6dcf2a5ceb99fe8ee297620d',
  'text_encoder.int8.onnx': '94ee39e5d93fd5d590c1b158c20f35fc',
  'vector_estimator.int8.onnx': 'fcee9c62eb1b29461f4d088c3ab07bc2',
  'vocoder.int8.onnx': '7b7be74ba7fa0dc48b27426843ee7c12',
  'tts.json': 'ccd1012302c3eef729dd5835fd6f2129',
  'unicode_indexer.bin': 'd40f8079db08a219dc13510481672c93',
  'voice.bin': 'a90a0e19b45c5399415afbd6941df8d7',
  LICENSE: 'a602dd91f309c3fbd2520e948198ec8c',
};
const target = path.join(__dirname, '..', 'assets', 'supertonic');
const md5 = file => new Promise((resolve, reject) => {
  const hash = crypto.createHash('md5');
  fs.createReadStream(file).on('data', chunk => hash.update(chunk)).on('end', () => resolve(hash.digest('hex'))).on('error', reject);
});
const good = async (file, sum) => fs.existsSync(file) && await md5(file) === sum;

async function fetchFile(name, sum) {
  const file = path.join(target, name);
  if (await good(file, sum)) return 'kept';
  const part = `${file}.part`;
  const local = process.env.SUPERTONIC_SOURCE_DIR;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      if (local) fs.copyFileSync(path.join(local, name), part);
      else {
        const response = await fetch(`${BASE}/${name}`, { redirect: 'follow', signal: AbortSignal.timeout(15 * 60000) });
        if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
        await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(part));
      }
      if (!await good(part, sum)) throw new Error('MD5 mos kelmadi');
      fs.renameSync(part, file);
      return local ? 'copied' : 'downloaded';
    } catch (error) {
      fs.rmSync(part, { force: true });
      if (attempt === 3) throw new Error(`${name}: ${error.message}`);
      console.warn(`[supertonic] ${name}: ${error.message}, qayta urinilmoqda (${attempt + 1}/3)`);
    }
  }
}

(async () => {
  fs.mkdirSync(target, { recursive: true });
  for (const [name, sum] of Object.entries(FILES)) console.log(`[supertonic] ${name}: ${await fetchFile(name, sum)}`);
})().catch(error => { console.error(`[supertonic] Model olinmadi: ${error.message}`); process.exit(1); });
