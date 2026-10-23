/** Standalone, dependency-free billing reader. Credential exists only in this
 * service's environment. No write API, mail, recharge or playback restriction.
 */
const fs = require('node:fs');
const path = require('node:path');
const number = (value, negative = false) => typeof value === 'number' && Number.isFinite(value) && (negative || value >= 0) ? value : null;
function snapshot(body, previous, now = new Date()) {
  const chargesUSD = number(body.ThisMonthCharges);
  if (chargesUSD === null) throw new Error('Provider charge is unavailable');
  const period = now.toISOString().slice(0, 7), checkedAt = now.toISOString();
  const couponUsageUSD = number(body.MonthlyCouponUsage);
  const basis = couponUsageUSD !== null && couponUsageUSD > chargesUSD ? { sourceField: 'MonthlyCouponUsage', amountUSD: couponUsageUSD } : { sourceField: 'ThisMonthCharges', amountUSD: chargesUSD };
  const alerts = (previous?.alerts ?? []).filter(a => a.period === period && [15,20].includes(a.thresholdUSD) && number(a.amountUSD) !== null && ['ThisMonthCharges','MonthlyCouponUsage'].includes(a.sourceField) && typeof a.createdAt === 'string').map(a => ({period:a.period,thresholdUSD:a.thresholdUSD,amountUSD:a.amountUSD,sourceField:a.sourceField,createdAt:a.createdAt}));
  const added = [];
  for (const thresholdUSD of [15,20]) if (basis.amountUSD >= thresholdUSD && !alerts.some(a => a.thresholdUSD === thresholdUSD)) {
    const alert = { period, thresholdUSD, ...basis, createdAt: checkedAt }; alerts.push(alert); added.push(alert);
  }
  return { value: { version:1,status:'READY',source:'BUNNY_ACCOUNT',period,checkedAt,attemptedAt:checkedAt,stale:false,chargesUSD,couponUsageUSD,balanceUSD:number(body.AvailableBalance ?? body.Balance,true),couponBalanceUSD:number(body.CouponBalance),billingEnabled:typeof body.BillingEnabled==='boolean'?body.BillingEnabled:null,alerts }, added };
}
function unavailable(previous, now = new Date()) {
  return previous ? { ...previous, attemptedAt:now.toISOString(),stale:true } : {version:1,status:'UNAVAILABLE',source:'BUNNY_ACCOUNT',period:now.toISOString().slice(0,7),checkedAt:null,attemptedAt:now.toISOString(),stale:true,chargesUSD:null,couponUsageUSD:null,balanceUSD:null,couponBalanceUSD:null,billingEnabled:null,alerts:[]};
}
function atomic(file, value) { const temporary = file + '.part'; fs.writeFileSync(temporary,JSON.stringify(value),{mode:0o640});fs.chmodSync(temporary,0o640);fs.renameSync(temporary,file); }
async function main() {
  const key = process.env.BUNNY_ACCOUNT_BILLING_API_KEY;
  const file = process.env.COURSE_BILLING_STATUS_FILE || '/var/lib/edujp-billing/status.json';
  if (!key || file !== '/var/lib/edujp-billing/status.json') throw new Error('Billing service configuration is unavailable');
  let previous = null;try{previous=JSON.parse(fs.readFileSync(file,'utf8'));}catch(error){if(error.code!=='ENOENT')throw new Error('Billing state cannot be read');}
  try {
    const response = await fetch('https://api.bunny.net/billing',{method:'GET',headers:{AccessKey:key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('Provider temporarily unavailable');
    const { value, added } = snapshot(await response.json(),previous);
    atomic(file,value);
    console.log(JSON.stringify({event:'billing_checked',period:value.period,newAlerts:added.map(a=>a.thresholdUSD)}));
  } catch {
    atomic(file,unavailable(previous));console.error('Bunny billing is temporarily unavailable; last successful amounts retained.');process.exitCode=1;
  }
}
module.exports = {snapshot,unavailable};
if(require.main===module)main().catch(()=>{console.error('Billing service failed; raw provider/configuration output suppressed.');process.exitCode=1;});
