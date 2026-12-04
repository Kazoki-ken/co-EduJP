import { Asset } from 'expo-asset';
import { Platform } from 'react-native';

/**
 * The Supertonic voice model ships inside the app (assets/supertonic, ~145 MB,
 * put there before every build by scripts/fetch-supertonic.cjs), so it works
 * as soon as the app is installed, with no download. iOS reads the files from
 * the app bundle; Android copies them out of the APK once (expo-asset).
 */
/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles assets by require() */
const ASSETS = {
  durationPredictor: require('../../../assets/supertonic/duration_predictor.int8.onnx'),
  textEncoder: require('../../../assets/supertonic/text_encoder.int8.onnx'),
  vectorEstimator: require('../../../assets/supertonic/vector_estimator.int8.onnx'),
  vocoder: require('../../../assets/supertonic/vocoder.int8.onnx'),
  indexer: require('../../../assets/supertonic/unicode_indexer.bin'),
  voices: require('../../../assets/supertonic/voice.bin'),
} as const;
export const MODEL_CONFIG = require('../../../assets/supertonic/tts.json') as { ae: { sample_rate: number; base_chunk_size: number }; ttl: { chunk_compress_factor: number; latent_dim: number } };
/* eslint-enable @typescript-eslint/no-require-imports */

export type ModelFiles = Record<keyof typeof ASSETS, string>;
export type ModelState = { status: 'loading' } | { status: 'unsupported' } | { status: 'ready'; files: ModelFiles } | { status: 'error'; message: string };

let state: ModelState = { status: 'loading' };
export const modelState = () => state;

let resolving: Promise<ModelState> | null = null;
/** The local paths of the model files (the first call on Android copies them, a few seconds). */
export function ensureModel(): Promise<ModelState> {
  if (Platform.OS === 'web') { state = { status: 'unsupported' }; return Promise.resolve(state); }
  resolving ??= (async () => {
    try {
      const entries = await Promise.all(Object.entries(ASSETS).map(async ([key, module]) => {
        const asset = Asset.fromModule(module);
        if (!asset.localUri) await asset.downloadAsync();
        if (!asset.localUri) throw new Error(`${asset.name} topilmadi`);
        return [key, asset.localUri] as const;
      }));
      state = { status: 'ready', files: Object.fromEntries(entries) as ModelFiles };
    } catch (e) {
      state = { status: 'error', message: e instanceof Error ? e.message : 'Ovoz modeli ochilmadi.' };
      resolving = null; // tried again next time
    }
    return state;
  })();
  return resolving;
}
