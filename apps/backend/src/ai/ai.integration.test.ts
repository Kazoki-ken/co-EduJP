import 'express-async-errors';
import express from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import type { Server } from 'http';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const databaseUrl = process.env.SENSEI_TEST_DATABASE_URL;
describe.skipIf(!databaseUrl)('Sensei AI on isolated PostgreSQL and HTTP', () => {
  let db: PrismaClient, server: Server, base: string;
  let service: typeof import('./service');
  let configModule: typeof import('./config');
  const generate = vi.fn(), tts = vi.fn();
  const ids = { student: `ai_${randomUUID()}`, other: `ai_${randomUUID()}`, admin: `ai_${randomUUID()}` };
  const secret = 'sensei-isolated-test-secret';
  const token = (role = 'student') => jwt.sign({ id: ids[role as keyof typeof ids], role: 'ADMIN' }, secret);
  const output = { transcript: 'こんにちは', reply: 'こんにちは！ (Konnichiwa!) お名前は？', inputTokens: 70, outputTokens: 30, totalTokens: 100 };
  async function request(path: string, method = 'GET', body?: unknown, role = 'student') {
    const response = await fetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(role ? { Authorization: `Bearer ${token(role)}` } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  }
  async function settings(patch: Record<string, unknown>) {
    const value = { ...structuredClone(configModule.DEFAULT_CONFIG), ...patch };
    await db.siteConfiguration.upsert({ where: { key: 'sensei_ai_v2' }, create: { key: 'sensei_ai_v2', value: JSON.stringify(value) }, update: { value: JSON.stringify(value) } });
  }
  async function session(adult = false, persona = 'classic') {
    await service.consent(ids.student, configModule.TERMS_VERSION, adult);
    return service.startSession(ids.student, persona, adult);
  }
  beforeAll(async () => {
    const url = new URL(databaseUrl!);
    if (url.hostname !== '127.0.0.1' || url.port !== '5439' || !url.pathname.startsWith('/sensei_test_')) throw new Error('Only the explicit local sensei_test_ database is allowed.');
    db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    vi.resetModules(); vi.doMock('../lib/prisma', () => ({ default: db }));
    vi.doMock('./gemini', () => ({ resolveApiKey: async () => 'isolated-key', generateReply: generate }));
    vi.doMock('../services/tts.service', () => ({ synthesiseDialogue: tts }));
    vi.doMock('./speech', () => ({ googleSpeech: async () => ({ buffer: Buffer.from('fake-wav'), mimeType: 'audio/wav', totalTokens: 12, inputTokens: 2, outputTokens: 10 }) }));
    vi.stubEnv('JWT_ACCESS_SECRET', secret); vi.stubEnv('AUTH_SINGLE_SESSION_ENABLED', 'false');
    configModule = await import('./config'); service = await import('./service');
    const app = express(); app.use(express.json()); app.use('/ai', (await import('./routes')).default); app.use((await import('../middleware/error.middleware')).errorHandler);
    server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/ai`;
    for (const [role, id] of Object.entries(ids)) {
      await db.user.create({ data: { id, username: id, role: role === 'admin' ? 'ADMIN' : 'USER', tier: 'PREMIUM', profile: { create: {} } } });
    }
  });
  beforeEach(async () => {
    generate.mockReset().mockResolvedValue(output); tts.mockReset().mockResolvedValue(Buffer.from('fake-mp3'));
    await db.aiSession.deleteMany({ where: { userId: { in: Object.values(ids) } } });
    await db.aiProfile.deleteMany({ where: { userId: { in: Object.values(ids) } } });
    await db.profile.updateMany({ where: { userId: { in: Object.values(ids) } }, data: { dailyAiCount: 0, quotaDate: new Date(0), quotaTimezoneOffset: null } });
    await db.siteConfiguration.deleteMany({ where: { key: { in: ['sensei_ai_v2', 'gemini_api_key', 'limit_free_dailyAiMessages'] } } });
  });
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    if (db) { await db.user.deleteMany({ where: { id: { in: Object.values(ids) } } }); await db.$disconnect(); }
    vi.unstubAllEnvs();
  });
  it('authenticates, hides prompts/keys and ignores a forged admin claim', async () => {
    expect((await request('/me', 'GET', undefined, '')).status).toBe(401);
    expect((await request('/admin/config')).status).toBe(403);
    const response = await request('/me'); expect(response.status).toBe(200);
    expect(response.body.personas).toHaveLength(4);
    expect(JSON.stringify(response.body.personas)).not.toContain('character');
    expect(JSON.stringify(response.body)).not.toContain('apiKey');
    expect((await request('/admin/config', 'GET', undefined, 'admin')).status).toBe(200);
  });
  it('opens standard voice without a gate and requires consent only for 18+', async () => {
    expect((await request('/sessions', 'POST', { personaId: 'angry', adult: false })).status).toBe(201);
    expect((await request('/consent', 'POST', { version: 'old', accepted: true, adult: false })).status).toBe(409);
    expect((await request('/consent', 'POST', { version: configModule.TERMS_VERSION, accepted: false, adult: false })).status).toBe(400);
    await service.consent(ids.student, configModule.TERMS_VERSION, false);
    await expect(service.startSession(ids.student, 'angry', true)).rejects.toMatchObject({ statusCode: 403 });
    const s = await session(true, 'angry'); expect(s.adult).toBe(true);
    await expect(service.startSession(ids.student, 'classic', true)).rejects.toMatchObject({ statusCode: 403 });
    await service.consent(ids.student, configModule.TERMS_VERSION, false);
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'hello')).rejects.toMatchObject({ statusCode: 403 });
    expect(generate).not.toHaveBeenCalled();
  });
  it('serializes accounts across sessions and returns retries without a second bill', async () => {
    const a = await session(), b = await service.startSession(ids.student, 'friendly', false);
    let release!: (value: typeof output) => void;
    let entered!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    generate.mockImplementationOnce(() => { entered(); return new Promise(resolve => { release = resolve; }); });
    const id = randomUUID(), first = service.sendTurn(ids.student, a.id, id, 'こんにちは');
    await started;
    await expect(service.sendTurn(ids.student, b.id, randomUUID(), 'hello')).rejects.toMatchObject({ statusCode: 409 });
    await expect(service.deleteSession(ids.student, a.id)).rejects.toMatchObject({ statusCode: 409 });
    release(output); const turn = await first;
    expect((await service.sendTurn(ids.student, a.id, id, 'こんにちは')).id).toBe(turn.id);
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await db.profile.findUniqueOrThrow({ where: { userId: ids.student } })).dailyAiCount).toBe(1);
    expect((await service.getMe(ids.student)).usage.tokensUsed).toBe(100);
  });
  it('does not spend failed replies and retries a failed request in the same row', async () => {
    const s = await session(), id = randomUUID();
    generate.mockRejectedValueOnce(new Error('provider unavailable'));
    await expect(service.sendTurn(ids.student, s.id, id, 'test')).rejects.toThrow('provider unavailable');
    expect((await service.getMe(ids.student)).usage.repliesToday).toBe(0);
    await service.sendTurn(ids.student, s.id, id, 'test');
    expect(await db.aiTurn.count({ where: { sessionId: s.id } })).toBe(1);
    expect((await service.getMe(ids.student)).usage.repliesToday).toBe(1);
  });
  it('blocks ownership violations and expires sessions before calling Google', async () => {
    const s = await session();
    expect((await request(`/sessions/${s.id}`, 'GET', undefined, 'other')).status).toBe(404);
    expect((await request(`/sessions/${s.id}`, 'DELETE', undefined, 'other')).status).toBe(409);
    await expect(service.sendTurn(ids.other, s.id, randomUUID(), 'x')).rejects.toMatchObject({ statusCode: 404 });
    await db.aiSession.update({ where: { id: s.id }, data: { startedAt: new Date(Date.now() - 16 * 60000) } });
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'x')).rejects.toMatchObject({ statusCode: 410 });
    expect(generate).not.toHaveBeenCalled();
  });
  it('enforces global daily, per-user token and existing subscription limits', async () => {
    const s = await session(); await settings({ dailyReplies: 1 });
    await service.sendTurn(ids.student, s.id, randomUUID(), 'hello');
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'again')).rejects.toMatchObject({ statusCode: 429 });
    await settings({ dailyReplies: 0, tokenLimitsEnabled: true, defaultTokens: 1000 });
    await db.aiProfile.update({ where: { userId: ids.student }, data: { tokenLimit: 100 } });
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'again')).rejects.toMatchObject({ statusCode: 429 });
    await db.aiProfile.update({ where: { userId: ids.student }, data: { tokenLimit: 0 } });
    await db.siteConfiguration.create({ data: { key: 'limit_free_dailyAiMessages', value: '1' } });
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'again')).rejects.toMatchObject({ statusCode: 402 });
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it('accepts binary microphone audio, saves transcription and sends server history', async () => {
    const s = await session();
    const form = new FormData(); form.append('requestId', randomUUID());
    form.append('audio', new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0])], { type: 'audio/webm' }), 'voice.webm');
    const response = await fetch(`${base}/sessions/${s.id}/audio`, { method: 'POST', headers: { Authorization: `Bearer ${token()}` }, body: form });
    expect(response.status).toBe(200); const turn = await response.json() as any;
    expect(turn.input).toBe('こんにちは'); expect(turn.audio).toBe(true);
    expect(generate.mock.calls[0][0].contents.at(-1).parts[0].inlineData.mimeType).toBe('audio/webm');
    await service.sendTurn(ids.student, s.id, randomUUID(), '私の名前はアリです');
    expect(generate.mock.calls[1][0].contents[0].parts[0].text).toBe('こんにちは');
    expect(generate.mock.calls[1][0].contents[1].role).toBe('model');
    expect((await db.aiTurn.findMany({ where: { sessionId: s.id } })).some(t => JSON.stringify(t).includes('inlineData'))).toBe(false);
  });
  it('rechecks shutdown/disabled characters and validates admin settings', async () => {
    const s = await session();
    expect((await request('/admin/config', 'PUT', { config: { ...configModule.DEFAULT_CONFIG, personas: [] } }, 'admin')).status).toBe(400);
    await settings({ enabled: false });
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'x')).rejects.toMatchObject({ statusCode: 503 });
    await settings({ personas: configModule.DEFAULT_CONFIG.personas.map(p => ({ ...p, enabled: p.id !== 'classic' })) });
    await expect(service.sendTurn(ids.student, s.id, randomUUID(), 'x')).rejects.toMatchObject({ statusCode: 404 });
    expect(generate).not.toHaveBeenCalled();
  });
  it('uses character TTS, erases transcript on deletion and preserves budget usage', async () => {
    const s = await session(); const turn = await service.sendTurn(ids.student, s.id, randomUUID(), 'hello');
    await settings({ ttsProvider: 'edge' });
    await expect(service.speechFor(ids.other, turn.id)).rejects.toMatchObject({ statusCode: 404 });
    await service.speechFor(ids.student, turn.id);
    expect(tts).toHaveBeenCalledWith(expect.not.stringContaining('Konnichiwa'), 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural');
    await service.deleteSession(ids.student, s.id);
    const saved = await db.aiTurn.findUniqueOrThrow({ where: { id: turn.id } }); expect(saved.input).toBe(''); expect(saved.reply).toBe('');
    await expect(service.getSession(ids.student, s.id)).rejects.toMatchObject({ statusCode: 404 });
    expect((await service.getMe(ids.student)).usage.tokensUsed).toBe(100);
    expect((await service.getMe(ids.student)).sessions).toHaveLength(0);
  });
});
