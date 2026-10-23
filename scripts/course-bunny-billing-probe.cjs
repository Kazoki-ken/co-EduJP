/** Reviewable, opt-in account billing GET. Does not acquire/store any key.
 * Library keys are deliberately not accepted as a fallback. This broader
 * credential must be separately authorized before it is placed on a server.
 * No notifications or budget enforcement until the provider contract is verified.
 */
const fs = require('node:fs');
const path = require('node:path');
async function main() {
  if (process.env.COURSE_BILLING_PROBE !== 'true') throw new Error('Explicit account billing probe opt-in required.');
  const config = process.env.COURSE_BILLING_ENV_FILE;
  const env = config ? require(require.resolve('dotenv', { paths: [path.resolve(__dirname, '../apps/backend'), process.cwd()] })).parse(fs.readFileSync(path.resolve(config))) : process.env;
  const key = env.BUNNY_ACCOUNT_BILLING_API_KEY;
  if (!key) throw new Error('Account billing credential has not been authorized/configured.');
  const response = await fetch('https://api.bunny.net/billing', { method: 'GET', headers: { AccessKey: key, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Account billing GET HTTP ${response.status}; body suppressed.`);
  const body = await response.json();
  const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
  // Missing information stays unavailable. Never reinterpret zero views or a
  // trial credit balance as actual spending, and never emit saved payment data.
  const report = { checkedAt: new Date().toISOString(), status: response.status,
    availableFields: Object.keys(body).sort(),
    providerMonthChargesUSD: number(body.ThisMonthCharges), providerBalanceUSD: number(body.Balance),
    contractVerifiedAgainstDashboard: false, thresholdNotificationsEnabled: false,
    intendedThresholdsUSD: [15,20], scope: 'One fixed GET only. Numeric allowlist only; no invoices, addresses, payment methods, raw response or credential output. Trial accounting must be reconciled before enabling cost alerts.' };
  console.log(JSON.stringify(report, null, 2));
}
main().catch(error => { console.error(error.message.startsWith('Account billing GET HTTP') || error.message.includes('authorized/configured') || error.message.includes('opt-in') ? error.message : 'Billing probe failed; raw output suppressed.'); process.exitCode = 1; });
