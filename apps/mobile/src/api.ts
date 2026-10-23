export interface Word {
  id: string;
  japaneseWord: string;
  hiragana: string | null;
  meaning: string;
  jlptLevel?: string | null;
}

interface WordResponse {
  data: Word[];
  meta: { total: number };
}

const configuredBase = import.meta.env.VITE_API_URL?.trim();
export const apiBase = (configuredBase || '/api').replace(/\/$/, '');

export async function searchWords(query: string, signal: AbortSignal): Promise<WordResponse> {
  const params = new URLSearchParams({ search: query, page: '1', limit: '20', compact: '1' });
  const response = await fetch(`${apiBase}/words?${params}`, { signal });
  if (!response.ok) throw new Error(`Lug‘atni yuklab bo‘lmadi (${response.status})`);
  return response.json() as Promise<WordResponse>;
}

export async function playPronunciation(word: Word): Promise<void> {
  const text = word.hiragana || word.japaneseWord;
  const params = new URLSearchParams({ text, voice: 'ja-JP-NanamiNeural' });
  const response = await fetch(`${apiBase}/tts?${params}`);
  if (!response.ok) throw new Error('Talaffuzni yuklab bo‘lmadi');
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const audio = new Audio(url);
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error('Audio ijro etilmadi'));
      audio.play().catch(reject);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
