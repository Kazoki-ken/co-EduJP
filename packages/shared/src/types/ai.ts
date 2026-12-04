export interface AiPersona {
  id: string; name: string; description: string; color: string; adultAllowed: boolean;
  jaVoice: string; uzVoice: string;
}
export interface AiTurn {
  id: string; requestId: string; input: string; reply: string; audio: boolean; createdAt: string;
}
export interface AiSessionSummary { id: string; personaId: string; adult: boolean; startedAt: string }
export interface AiSession extends AiSessionSummary { turns: AiTurn[] }
export interface AiMe {
  enabled: boolean; personas: AiPersona[]; adultAvailable: boolean;
  terms: string; termsVersion: string; termsAccepted: boolean; adultAccepted: boolean;
  dailyReplies: number; sessionMinutes: number; tokenLimit: number;
  usage: { repliesToday: number; tokensUsed: number; cost: number };
  sessions: AiSessionSummary[];
}
/** Supertonic 3's expression tags. */
export type AiExpressionTag = 'laugh' | 'breath' | 'sigh' | 'surprise' | 'scream' | 'throatclear' | 'sad' | 'angry' | 'cough' | 'yawn';
export interface AiAdminConfig {
  enabled: boolean; model: string; dailyReplies: number; sessionMinutes: number; maxReplyTokens: number;
  uzFrequency: 'never' | 'rare' | 'sometimes' | 'often'; adultMode: boolean; adultWords: string;
  tokenLimitsEnabled: boolean; defaultTokens: number; resetPeriod: 'day' | 'week' | 'month'; priceIn: number; priceOut: number;
  priceAudioIn: number; replyLanguage: 'ja' | 'mix';
  ttsProvider: 'gemini' | 'edge' | 'azure' | 'openai' | 'elevenlabs' | 'device' | 'supertonic'; speechMode: 'whole' | 'sentences'; engine: 'classic' | 'stream' | 'live';
  liveModel: string; livePriceTextIn: number; livePriceAudioIn: number; livePriceTextOut: number; livePriceAudioOut: number;
  ttsModel: string; ttsPriceIn: number; ttsPriceOut: number;
  openaiTtsModel: string; openaiVoiceFemale: string; openaiVoiceMale: string; openaiPriceIn: number; openaiPriceOut: number;
  elevenModel: string; elevenVoiceFemale: string; elevenVoiceMale: string; elevenPricePerMChars: number;
  deviceUzVoice: 'auto' | 'turkish'; deviceRate: number;
  supertonicFallback: 'gemini' | 'edge' | 'azure' | 'openai' | 'elevenlabs'; supertonicUzbek: 'turkish' | 'katakana' | 'latin';
  supertonicUzTags: AiExpressionTag[]; supertonicTags: boolean; supertonicSteps: number;
  supertonicVoices: Record<string, { voice: number; speed: number }>;
  azureRegion: string; azureVoiceJaFemale: string; azureVoiceJaMale: string; azureVoiceUzFemale: string; azureVoiceUzMale: string; azureRate: number; azurePricePerMChars: number;
  personas: (AiPersona & { character: string; uzWords: string; enabled: boolean; ttsVoice: string; ttsStyle: string })[];
}

/** A conversation card in the app's "Suhbat" tab. */
export interface AiTopic {
  id: string; title: string; description: string; imageUrl: string | null; color: string;
  language: 'ja' | 'uz' | 'mix'; favorite: boolean;
}
export interface AiCharacter { id: string; name: string; description: string; color: string }
export interface AiCompanions {
  enabled: boolean; premium: boolean; sessionMinutes: number;
  topics: AiTopic[]; characters: AiCharacter[]; characterId: string | null;
}
