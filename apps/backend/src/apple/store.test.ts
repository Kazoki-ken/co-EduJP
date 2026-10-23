import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ info: vi.fn(), status: vi.fn(), transaction: vi.fn(), renewal: vi.fn(), notification: vi.fn(), environments: [] as string[] }));
vi.mock('@apple/app-store-server-library', () => ({
  Environment: { PRODUCTION: 'Production', SANDBOX: 'Sandbox' },
  AppStoreServerAPIClient: class {
    constructor(_key: string, _kid: string, _issuer: string, _bundle: string, public environment: string) { mock.environments.push(environment); }
    getTransactionInfo(id: string) { return mock.info(id, this.environment); }
    getAllSubscriptionStatuses(id: string) { return mock.status(id, this.environment); }
  },
  SignedDataVerifier: class {
    verifyAndDecodeTransaction(value: string) { return mock.transaction(value); }
    verifyAndDecodeRenewalInfo(value: string) { return mock.renewal(value); }
    verifyAndDecodeNotification(value: string) { return mock.notification(value); }
  },
}));
import { loadAppleStatus } from './store';
describe('App Store authoritative status adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks(); mock.environments.length = 0;
    for (const [key, value] of Object.entries({ APPLE_APP_ID: '1234', APPLE_BUNDLE_ID: 'uz.edujp.app', APPLE_IAP_KEY_ID: 'test-key', APPLE_IAP_ISSUER_ID: 'test-issuer', APPLE_IAP_PRIVATE_KEY: 'test-private-key', APPLE_ALLOW_SANDBOX: 'false' })) vi.stubEnv(key, value);
    vi.stubEnv('APPLE_IAP_PRIVATE_KEY_PATH', '');
    mock.info.mockResolvedValue({ signedTransactionInfo: 'seed' });
    mock.transaction.mockImplementation(async value => ({ originalTransactionId: '100', transactionId: value === 'seed' ? '101' : '102', productId: 'uz.edujp.premium.monthly', signedDate: 2000 }));
    mock.renewal.mockResolvedValue({ originalTransactionId: '100' });
    mock.status.mockResolvedValue({ bundleId: 'uz.edujp.app', data: [{ lastTransactions: [{ originalTransactionId: '100', signedTransactionInfo: 'latest', signedRenewalInfo: 'renewal', status: 1 }] }] });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('looks up current subscription state and verifies both signed transaction and renewal', async () => {
    const result = await loadAppleStatus('101');
    expect(result.transaction.transactionId).toBe('102'); expect(mock.status).toHaveBeenCalledWith('100', 'Production'); expect(mock.transaction).toHaveBeenCalledWith('latest'); expect(mock.renewal).toHaveBeenCalledWith('renewal');
  });
  it('rejects an unrelated bundle', async () => {
    mock.status.mockResolvedValue({ bundleId: 'attacker.app', data: [] });
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 403 });
  });
  it('does not allow Sandbox by default', async () => {
    mock.info.mockRejectedValue({ apiError: 4040010 });
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 503 }); expect(mock.environments).toEqual(['Production']);
  });
  it('only retries a transaction-not-found error in explicitly enabled Sandbox', async () => {
    vi.stubEnv('APPLE_ALLOW_SANDBOX', 'true');
    mock.info.mockImplementation(async (_id, env) => { if (env === 'Production') throw { apiError: 4040010 }; return { signedTransactionInfo: 'seed' }; });
    expect((await loadAppleStatus('101')).environment).toBe('Sandbox'); expect(mock.environments).toEqual(['Production', 'Sandbox']);
  });
  it('never falls back to Sandbox for invalid signatures or API outages', async () => {
    vi.stubEnv('APPLE_ALLOW_SANDBOX', 'true'); mock.transaction.mockRejectedValue(new Error('invalid certificate'));
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 503 }); expect(mock.environments).toEqual(['Production']);
    mock.info.mockRejectedValue({ httpStatusCode: 500 }); mock.environments.length = 0;
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 503 }); expect(mock.environments).toEqual(['Production']);
  });
  it('routes an explicit Sandbox purchase directly before the first production release', async () => {
    vi.stubEnv('APPLE_ALLOW_SANDBOX', 'true');
    mock.info.mockImplementation(async (_id, environment) => {
      if (environment === 'Production') throw { httpStatusCode: 401 };
      return { signedTransactionInfo: 'seed' };
    });
    expect((await loadAppleStatus('101', 'Sandbox')).environment).toBe('Sandbox');
    expect(mock.environments).toEqual(['Sandbox']);
    expect(mock.transaction).toHaveBeenCalledWith('seed');
    expect(mock.transaction).toHaveBeenCalledWith('latest');
    expect(mock.renewal).toHaveBeenCalledWith('renewal');
  });
  it('rejects an explicit Sandbox hint unless the server enables Sandbox', async () => {
    await expect(loadAppleStatus('101', 'Sandbox')).rejects.toMatchObject({ statusCode: 403 });
    expect(mock.info).not.toHaveBeenCalled();
  });
  it('does not turn a production authorization error into an automatic Sandbox fallback', async () => {
    vi.stubEnv('APPLE_ALLOW_SANDBOX', 'true'); mock.info.mockRejectedValue({ httpStatusCode: 401 });
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 503 });
    expect(mock.environments).toEqual(['Production']);
  });
  it('rejects nested renewal info for another subscription', async () => {
    mock.renewal.mockResolvedValue({ originalTransactionId: 'other' });
    await expect(loadAppleStatus('101')).rejects.toMatchObject({ statusCode: 403 });
  });
});
