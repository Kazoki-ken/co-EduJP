import prisma from '../lib/prisma';

/**
 * The voices phones report for «Telefon ovozi» (Japanese, Uzbek, Turkish),
 * so the admin can see whether Uzbek can be read natively. One entry per kind
 * of phone (platform + OS version + model), newest first; no user is stored.
 */
export type DeviceVoice = { identifier: string; name: string; language: string; quality: string };
export type DeviceVoiceReport = { platform: 'ios' | 'android' | 'web'; os: string; model?: string; voices: DeviceVoice[] };
export type StoredReport = Omit<DeviceVoiceReport, 'voices'> & { at: string; voices: DeviceVoice[]; uzbek: boolean };
const KEY = 'ai_device_voices';
const KEEP = 12;
const WANTED = /^(ja|uz|tr)([-_]|$)/i;

export async function listDeviceVoices(): Promise<StoredReport[]> {
  const row = await prisma.siteConfiguration.findUnique({ where: { key: KEY } });
  try { return row ? JSON.parse(row.value) as StoredReport[] : []; } catch { return []; }
}
export async function saveDeviceVoices(_userId: string, report: DeviceVoiceReport) {
  const voices = report.voices.filter(v => WANTED.test(v.language)).slice(0, 80);
  const entry: StoredReport = { platform: report.platform, os: report.os, model: report.model, at: new Date().toISOString(), voices, uzbek: voices.some(v => /^uz/i.test(v.language)) };
  const same = (r: StoredReport) => r.platform === entry.platform && r.os === entry.os && (r.model || '') === (entry.model || '');
  const list = [entry, ...(await listDeviceVoices()).filter(r => !same(r))].slice(0, KEEP);
  const value = JSON.stringify(list);
  await prisma.siteConfiguration.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
}
