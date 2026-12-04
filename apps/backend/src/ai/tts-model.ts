import { createHash } from 'crypto';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';
import { createError } from '../middleware/error.middleware';
import { getAiConfig } from './config';

/**
 * The Supertonic 3 model the phone app downloads once (~145 MB) to voice
 * replies itself (admin TTS: «Supertonic»). The files are sherpa-onnx's int8
 * release (sherpa-onnx-supertonic-3-tts-int8-2026-05-11; model licence
 * OpenRAIL-M) and live on the server outside the release directories, in
 * TTS_MODEL_DIR/<MODEL>/, so a deploy never copies them.
 */
export const SUPERTONIC_MODEL = 'supertonic-3-int8-2026-05-11';
export const SUPERTONIC_FILES = [
  'duration_predictor.int8.onnx', 'text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.int8.onnx',
  'tts.json', 'unicode_indexer.bin', 'voice.bin',
] as const;
const modelDir = () => path.join(process.env.TTS_MODEL_DIR || '/var/www/vocabjp/tts-models', SUPERTONIC_MODEL);

type ModelFile = { name: string; size: number; md5: string };
let manifest: Promise<ModelFile[]> | null = null;
const md5 = (file: string) => new Promise<string>((resolve, reject) => {
  const hash = createHash('md5');
  createReadStream(file).on('data', chunk => hash.update(chunk)).on('end', () => resolve(hash.digest('hex'))).on('error', reject);
});
/** Names, sizes and checksums, worked out once per process: the app checks every file it downloads. */
function files(): Promise<ModelFile[]> {
  manifest ??= Promise.all(SUPERTONIC_FILES.map(async name => {
    const file = path.join(modelDir(), name);
    const { size } = await fs.stat(file);
    return { name, size, md5: await md5(file) };
  }));
  manifest.catch(() => { manifest = null; });
  return manifest;
}

/** What the app needs to know: whether to use Supertonic now, and the files to have. */
export async function supertonicModel() {
  const config = await getAiConfig();
  const enabled = config.ttsProvider === 'supertonic';
  if (!enabled) return { enabled, model: SUPERTONIC_MODEL, files: [] as ModelFile[] };
  try { return { enabled, model: SUPERTONIC_MODEL, files: await files() }; }
  catch { throw createError('Ovoz modeli serverga hali yuklanmagan.', 503); }
}

/** The path of one model file, refusing anything that is not one of them. */
export function supertonicFile(name: string) {
  if (!(SUPERTONIC_FILES as readonly string[]).includes(name)) throw createError('Bunday fayl yo‘q.', 404);
  return path.join(modelDir(), name);
}
