import 'express-async-errors';
import express from 'express';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import type { Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const url = process.env.APPLE_TEST_DATABASE_URL;
describe.skipIf(!url)('Apple auth and billing on isolated PostgreSQL / HTTP', () => {
  let db: PrismaClient, server: Server, base: string;
  const ids = { first: `apple_test_${randomUUID()}`, other: `apple_test_${randomUUID()}` };
  const verifyIdentity = vi.fn(), exchangeCode = vi.fn(), revokeIdentity = vi.fn(), loadStatus = vi.fn(), decodeNotification = vi.fn();
  const products = { monthly: 'uz.edujp.premium.monthly', yearly: 'uz.edujp.premium.yearly' };
  const auth = (id = ids.first) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'apple-test-access')}` });
  async function request(path: string, method = 'GET', body?: unknown, userId?: string | false) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(userId === false ? {} : auth(userId || ids.first)) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  }
  async function proof(purpose: 'LOGIN' | 'LINK' | 'DELETE' = 'LOGIN', id = ids.first) {
    const result = await request('/auth/apple/' + (purpose === 'LOGIN' ? 'challenge' : 'account-challenge'), 'POST', purpose === 'LOGIN' ? {} : { purpose }, purpose === 'LOGIN' ? false : id);
    expect(result.status).toBe(200);
    return { identityToken: 'signed-apple-token-for-test', authorizationCode: 'one-time-code', nonce: result.body.nonce };
  }
  beforeAll(async () => {
    const value = new URL(url!); if (value.hostname !== '127.0.0.1' || value.port !== '5439' || !value.pathname.startsWith('/apple_test_')) throw Error('Use only the explicit isolated apple_test_ database.');
    db = new PrismaClient({ datasources: { db: { url } } });
    vi.resetModules(); vi.stubEnv('JWT_ACCESS_SECRET', 'apple-test-access'); vi.stubEnv('JWT_REFRESH_SECRET', 'apple-test-refresh'); vi.stubEnv('AUTH_SINGLE_SESSION_ENABLED', 'false');
    vi.doMock('../lib/prisma', () => ({ default: db }));
    vi.doMock('./identity', () => ({ verifyAppleIdentity: verifyIdentity, exchangeAppleCode: exchangeCode, revokeAppleIdentity: revokeIdentity }));
    vi.doMock('./store', () => ({ appleProducts: () => products, assertAppleBillingReady: () => {}, loadAppleStatus: loadStatus, decodeAppleNotification: decodeNotification }));
    const app = express(); app.use(express.json());
    app.use('/auth', (await import('./auth-routes')).default);
    app.use('/premium/apple', (await import('./billing-routes')).default);
    app.use((await import('../middleware/error.middleware')).errorHandler);
    await new Promise<void>(resolve => { server = app.listen(0, '127.0.0.1', resolve); });
    base = `http://127.0.0.1:${(server.address() as import('node:net').AddressInfo).port}`;
    for (const id of Object.values(ids)) await db.user.create({ data: { id, username: id.slice(0, 30), profile: { create: {} } } });
  });
  beforeEach(async () => {
    vi.clearAllMocks();
    verifyIdentity.mockResolvedValue({ sub: 'apple-person', email: 'private@privaterelay.appleid.com' });
    exchangeCode.mockResolvedValue('encrypted-only'); revokeIdentity.mockResolvedValue(undefined);
    decodeNotification.mockImplementation(() => { throw Object.assign(Error('invalid'), { statusCode: 401 }); });
    const account = await request('/premium/apple/account');
    loadStatus.mockResolvedValue({ environment: 'Production', status: 1, transaction: { originalTransactionId: '100', transactionId: '101', productId: products.monthly, type: 'Auto-Renewable Subscription', expiresDate: Date.now() + 3600000, appAccountToken: account.body.appAccountToken } });
  });
  afterAll(async () => {
    if (db) { await db.user.deleteMany({ where: { OR: [{ id: { in: Object.values(ids) } }, { appleIdentity: { subject: { startsWith: 'apple-person' } } }] } }); await db.appleAuthChallenge.deleteMany({}); await db.$disconnect(); }
    if (server) await new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve()));
    vi.unstubAllEnvs();
  });
  it('creates an Apple account and rejects replayed login challenges', async () => {
    const p = await proof(); const result = await request('/auth/apple', 'POST', p, false);
    expect(result.status).toBe(200); expect(result.body.user).toMatchObject({ hasAppleLogin: true, hasPassword: false, googleProfilePending: false });
    expect(JSON.stringify(result.body)).not.toContain('encrypted-only');
    expect((await request('/auth/apple', 'POST', p, false)).status).toBe(401);
  });
  it('refuses to auto-link an email collision to another user', async () => {
    verifyIdentity.mockResolvedValue({ sub: 'different-subject', email: 'collision@example.test' });
    await db.user.update({ where: { id: ids.other }, data: { email: 'collision@example.test' } });
    expect((await request('/auth/apple', 'POST', await proof(), false)).status).toBe(409);
    expect(await db.appleIdentity.findUnique({ where: { subject: 'different-subject' } })).toBeNull();
  });
  it('protects purchase and account-challenge routes and rejects forged notifications', async () => {
    expect((await request('/premium/apple/account', 'GET', undefined, false)).status).toBe(401);
    expect((await request('/auth/apple/account-challenge', 'POST', { purpose: 'DELETE' }, false)).status).toBe(401);
    expect((await request('/premium/apple/notifications', 'POST', { signedPayload: 'forged-signed-apple-notification' }, false)).status).toBe(401);
  });
  it('keeps a stable random appAccountToken across requests', async () => {
    const first = await request('/premium/apple/account'), second = await request('/premium/apple/account');
    expect(first.body.appAccountToken).toMatch(/^[a-f0-9-]{36}$/); expect(first.body).toEqual(second.body);
  });
  it('grants once for a verified transaction, then removes access after refund', async () => {
    const first = await request('/premium/apple/verify', 'POST', { transactionId: '101' }); expect(first.body.active).toBe(true);
    await request('/premium/apple/verify', 'POST', { transactionId: '101' });
    expect(await db.premiumGrant.count({ where: { userId: ids.first, source: 'APPLE' } })).toBe(1);
    const previous = await loadStatus(); loadStatus.mockResolvedValue({ ...previous, status: 5, transaction: { ...previous.transaction, revocationDate: Date.now() } });
    expect((await request('/premium/apple/verify', 'POST', { transactionId: '101' })).body.active).toBe(false);
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.first } })).tier).toBe('FREE');
  });
  it('rejects reuse of a purchase from another EduJP account', async () => {
    expect((await request('/premium/apple/verify', 'POST', { transactionId: '101' }, ids.other)).status).toBe(403);
  });
  it('accepts a StoreKit environment only as a routing hint and still enforces purchase ownership', async () => {
    expect((await request('/premium/apple/verify', 'POST', { transactionId: '101', environment: 'Sandbox' })).status).toBe(200);
    expect(loadStatus).toHaveBeenLastCalledWith('101', 'Sandbox');
    expect((await request('/premium/apple/verify', 'POST', { transactionId: '101', environment: 'Sandbox' }, ids.other)).status).toBe(403);
    expect((await request('/premium/apple/verify', 'POST', { transactionId: '101', environment: 'Xcode' })).status).toBe(400);
  });
  it('does not let a slower old verification overwrite a newer refund', async () => {
    const prior = await loadStatus();
    let release!: (value: unknown) => void, entered!: () => void;
    const started = new Promise<void>(resolve => { entered = resolve; });
    loadStatus.mockImplementationOnce(() => { entered(); return new Promise(resolve => { release = resolve; }); });
    const oldRequest = request('/premium/apple/verify', 'POST', { transactionId: '101' });
    await started; await new Promise(resolve => setTimeout(resolve, 10));
    loadStatus.mockResolvedValue({ ...prior, status: 5, transaction: { ...prior.transaction, revocationDate: Date.now() } });
    await request('/premium/apple/verify', 'POST', { transactionId: '101' });
    release(prior); expect((await oldRequest).body.active).toBe(false);
    expect((await db.user.findUniqueOrThrow({ where: { id: ids.first } })).tier).toBe('FREE');
  });
  it('recovers a verified purchase notification when the phone never called verify', async () => {
    const prior = await loadStatus();
    const transaction = { ...prior.transaction, originalTransactionId: '200', transactionId: '201' };
    loadStatus.mockResolvedValue({ ...prior, transaction });
    decodeNotification.mockResolvedValue({ notificationType: 'SUBSCRIBED', data: { environment: 'Production', signedTransactionInfo: 'header.' + Buffer.from(JSON.stringify(transaction)).toString('base64url') + '.signature' } });
    expect((await request('/premium/apple/notifications', 'POST', { signedPayload: 'verified-apple-notification-envelope' }, false)).status).toBe(200);
    expect(await db.appleSubscription.findUnique({ where: { environment_originalTransactionId: { environment: 'Production', originalTransactionId: '200' } } })).toMatchObject({ userId: ids.first, active: true });
  });
  it('does not revoke an independent lifetime grant after Apple expiration', async () => {
    await db.premiumGrant.create({ data: { userId: ids.first, source: 'ADMIN', expiresAt: null } });
    const previous = await loadStatus(); loadStatus.mockResolvedValue({ ...previous, status: 2 });
    await request('/premium/apple/verify', 'POST', { transactionId: '101' });
    expect(await db.user.findUnique({ where: { id: ids.first }, select: { tier: true, premiumUntil: true } })).toEqual({ tier: 'PREMIUM', premiumUntil: null });
  });
  it('requires matching confirmation and Apple reauthentication, revokes Apple, then deletes the user', async () => {
    verifyIdentity.mockResolvedValue({ sub: 'apple-person-other', email: 'other@privaterelay.appleid.com' });
    expect((await request('/auth/apple/link', 'POST', await proof('LINK', ids.other), ids.other)).status).toBe(200);
    expect((await request('/auth/account', 'DELETE', { confirmation: 'wrong' }, ids.other)).status).toBe(400);
    const other = await db.user.findUniqueOrThrow({ where: { id: ids.other } });
    expect((await request('/auth/account', 'DELETE', { confirmation: other.username }, ids.other)).status).toBe(401);
    const result = await request('/auth/account', 'DELETE', { confirmation: other.username, appleProof: await proof('DELETE', ids.other) }, ids.other);
    expect(result.status).toBe(200); expect(revokeIdentity).toHaveBeenCalledWith('encrypted-only'); expect(await db.user.findUnique({ where: { id: ids.other } })).toBeNull();
  });
});
