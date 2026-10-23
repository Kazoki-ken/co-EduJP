import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ verifyIdToken: vi.fn(), getTokenInfo: vi.fn() }));
vi.mock('google-auth-library', () => ({ OAuth2Client: vi.fn(() => sdk) }));
import { verifyGoogleIdentity } from './googleIdentity.service';

const audience = 'edujp.apps.googleusercontent.com';
const claims = { sub: 'google-1', email: 'student@gmail.com', email_verified: true };
const fetchMock = vi.fn();

describe('Google identity verification', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('GOOGLE_WEB_CLIENT_ID', audience);
    vi.stubGlobal('fetch', fetchMock);
    sdk.verifyIdToken.mockResolvedValue({ getPayload: () => claims });
    sdk.getTokenInfo.mockResolvedValue({ aud: audience, expiry_date: Date.now() + 60_000, sub: claims.sub });
    fetchMock.mockResolvedValue({ ok: true, json: async () => claims });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('checks the native ID token against the configured client', async () => {
    expect(await verifyGoogleIdentity('id-token')).toMatchObject({ googleId: claims.sub, canLinkByEmail: true });
    expect(sdk.verifyIdToken).toHaveBeenCalledWith({ idToken: 'id-token', audience });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('fails closed when the server client ID is missing', async () => {
    vi.stubEnv('GOOGLE_WEB_CLIENT_ID', '');
    await expect(verifyGoogleIdentity('id-token')).rejects.toMatchObject({ statusCode: 503 });
    expect(sdk.verifyIdToken).not.toHaveBeenCalled();
  });
  it('rejects a failed signature verification', async () => {
    sdk.verifyIdToken.mockRejectedValue(new Error('bad signature'));
    await expect(verifyGoogleIdentity('id-token')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('rejects an unverified email', async () => {
    sdk.verifyIdToken.mockResolvedValue({ getPayload: () => ({ ...claims, email_verified: false }) });
    await expect(verifyGoogleIdentity('id-token')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('does not allow automatic linking by a verified third-party email', async () => {
    sdk.verifyIdToken.mockResolvedValue({ getPayload: () => ({ ...claims, email: 'student@example.com' }) });
    expect(await verifyGoogleIdentity('id-token')).toMatchObject({ canLinkByEmail: false });
  });
  it('allows verified Google Workspace emails to link', async () => {
    sdk.verifyIdToken.mockResolvedValue({ getPayload: () => ({ ...claims, email: 'student@example.com', hd: 'example.com' }) });
    expect(await verifyGoogleIdentity('id-token')).toMatchObject({ canLinkByEmail: true });
  });
  it('checks the web access token client and sends it in the authorization header', async () => {
    await verifyGoogleIdentity(undefined, 'web-token');
    expect(sdk.getTokenInfo).toHaveBeenCalledWith('web-token');
    expect(fetchMock).toHaveBeenCalledWith('https://www.googleapis.com/oauth2/v3/userinfo', expect.objectContaining({
      headers: { Authorization: 'Bearer web-token' },
    }));
  });
  it('rejects an access token issued to another OAuth client', async () => {
    sdk.getTokenInfo.mockResolvedValue({ aud: 'other-client', expiry_date: Date.now() + 60_000 });
    await expect(verifyGoogleIdentity(undefined, 'web-token')).rejects.toMatchObject({ statusCode: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('rejects an expired access token', async () => {
    sdk.getTokenInfo.mockResolvedValue({ aud: audience, expiry_date: Date.now() - 1000 });
    await expect(verifyGoogleIdentity(undefined, 'web-token')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('rejects disagreement between tokeninfo and userinfo subjects', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...claims, sub: 'different-user' }) });
    await expect(verifyGoogleIdentity(undefined, 'web-token')).rejects.toMatchObject({ statusCode: 401 });
  });
  it('rejects a token with missing identity claims', async () => {
    sdk.verifyIdToken.mockResolvedValue({ getPayload: () => ({ email_verified: true }) });
    await expect(verifyGoogleIdentity('id-token')).rejects.toMatchObject({ statusCode: 401 });
  });
});
