export interface BlocksRecord { score: number; maxCombo: number }
export interface BlocksRecordStorage {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
}

const valid = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const keyFor = (userId: string) => `edujp.blocks.record.${userId.split('').map(char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('')}`;

function parseRecord(value: string | null): BlocksRecord {
  try {
    const parsed = JSON.parse(value ?? 'null');
    return { score: valid(parsed?.score) ? parsed.score : 0, maxCombo: valid(parsed?.maxCombo) ? parsed.maxCombo : 0 };
  } catch { return { score: 0, maxCombo: 0 }; }
}

export function createBlocksRecordStore(storage: BlocksRecordStorage) {
  const writes = new Map<string, Promise<unknown>>();
  const read = async (userId: string) => parseRecord(await storage.get(keyFor(userId)));
  return {
    read,
    save(userId: string, candidate: BlocksRecord) {
      const key = keyFor(userId);
      const previousWrite = writes.get(key) ?? Promise.resolve();
      // Serialize read/compare/write so replay or retries cannot overwrite a higher record.
      const task = previousWrite.catch(() => {}).then(async () => {
        const previous = await read(userId);
        if (!valid(candidate.score) || !valid(candidate.maxCombo)) throw new Error('Invalid blocks record');
        const record = { score: Math.max(previous.score, candidate.score), maxCombo: Math.max(previous.maxCombo, candidate.maxCombo) };
        const newScore = record.score > previous.score, newCombo = record.maxCombo > previous.maxCombo;
        if (newScore || newCombo) await storage.set(key, JSON.stringify(record));
        return { record, newScore, newCombo };
      });
      writes.set(key, task);
      const cleanup = () => { if (writes.get(key) === task) writes.delete(key); };
      void task.then(cleanup, cleanup);
      return task;
    },
  };
}
