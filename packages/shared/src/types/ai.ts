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
export interface AiAdminConfig {
  enabled: boolean; model: string; dailyReplies: number; sessionMinutes: number; maxReplyTokens: number;
  uzFrequency: 'never' | 'rare' | 'sometimes' | 'often'; adultMode: boolean; adultWords: string;
  tokenLimitsEnabled: boolean; defaultTokens: number; resetPeriod: 'day' | 'week' | 'month'; priceIn: number; priceOut: number;
  ttsProvider: 'google' | 'edge'; ttsModel: string; ttsPriceIn: number; ttsPriceOut: number;
  personas: (AiPersona & { character: string; uzWords: string; enabled: boolean; ttsVoice: string; ttsStyle: string })[];
}
