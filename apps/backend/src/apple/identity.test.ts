import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('Apple identity cryptographic verification', () => {
  const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const key = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'apple-test', alg: 'RS256', use: 'sig' };
  const token = (claims: Record<string, unknown> = {}, options: jwt.SignOptions = {}) => jwt.sign({ sub: 'apple-user', email: 'private@privaterelay.appleid.com', email_verified: 'true', nonce: 'challenge', ...claims }, pair.privateKey, { algorithm: 'RS256', keyid: key.kid, issuer: 'https://appleid.apple.com', audience: 'uz.edujp.app', expiresIn: '5m', ...options });
  let verify: typeof import('./identity').verifyAppleIdentity;
  beforeEach(async () => {
    vi.resetModules(); vi.stubEnv('APPLE_BUNDLE_ID', 'uz.edujp.app');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ keys: [key] }), { status: 200 })));
    verify = (await import('./identity')).verifyAppleIdentity;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it('accepts a signed Apple identity and verified private relay email', async () => {
    await expect(verify(token(), 'challenge')).resolves.toMatchObject({ sub: 'apple-user', email: 'private@privaterelay.appleid.com' });
  });
  it.each([
    ['wrong application', {}, { audience: 'attacker.app' }],
    ['wrong issuer', {}, { issuer: 'https://attacker.example' }],
    ['expired', {}, { expiresIn: -60 }],
    ['unverified email', { email_verified: false }, {}],
    ['wrong nonce', { nonce: 'stolen' }, {}],
    ['old token', { iat: Math.floor(Date.now() / 1000) - 1200 }, { expiresIn: '1h' }],
  ] as Array<[string, Record<string, unknown>, jwt.SignOptions]>)('rejects %s', async (_name, claims, options) => {
    await expect(verify(token(claims, options), 'challenge')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('rejects an attacker signature and alg confusion', async () => {
    const attacker = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const forged = jwt.sign({ sub: 'apple-user', nonce: 'challenge' }, attacker.privateKey, { algorithm: 'RS256', keyid: key.kid, issuer: 'https://appleid.apple.com', audience: 'uz.edujp.app', expiresIn: '5m' });
    await expect(verify(forged, 'challenge')).rejects.toMatchObject({ statusCode: 401 });
    await expect(verify(jwt.sign({ sub: 'apple-user' }, 'secret', { algorithm: 'HS256' }))).rejects.toMatchObject({ statusCode: 401 });
  });
  it('encrypts Apple refresh tokens with independent authenticated nonces', async () => {
    vi.stubEnv('APPLE_TOKEN_ENCRYPTION_KEY', crypto.randomBytes(32).toString('hex'));
    const { encryptAppleToken } = await import('./identity');
    const first = encryptAppleToken('secret-refresh'), second = encryptAppleToken('secret-refresh');
    expect(first).not.toEqual(second); expect(first).not.toContain('secret-refresh'); expect(first.split('.')).toHaveLength(3);
  });
});
