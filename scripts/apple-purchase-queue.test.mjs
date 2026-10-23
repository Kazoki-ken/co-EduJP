import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApplePurchaseQueue } from '../apps/expo-preview/src/lib/apple-purchase-queue.ts';

const account = { appAccountToken: 'test-account', products: { monthly: 'premium.monthly', yearly: 'premium.yearly' } };
const purchase = { store: 'apple', id: '101', productId: account.products.monthly, purchaseState: 'purchased', environmentIOS: 'Sandbox' };
function setup(verify = async () => ({ active: true }), finish = async () => {}) {
  const events = [];
  const queue = createApplePurchaseQueue({
    verify: async p => { events.push('verify:' + p.id); return verify(p); },
    finish: async p => { events.push('finish:' + p.id); await finish(p); },
    onVerified: async result => { events.push('active:' + result.active); },
    onError: error => { events.push('error:' + error.message); },
    onBusy: () => {},
  });
  return { queue, events };
}

test('replays a transaction delivered before the billing account was loaded', async () => {
  const { queue, events } = setup();
  await queue.enqueue(purchase);
  assert.deepEqual(events, []);
  queue.setAccount(account);
  await queue.retry();
  assert.deepEqual(events, ['verify:101', 'finish:101', 'active:true']);
});

test('deduplicates listener and restore delivery during verification', async () => {
  let release;
  const { queue, events } = setup(() => new Promise(resolve => { release = resolve; }));
  queue.setAccount(account);
  const first = queue.enqueue(purchase);
  const duplicate = queue.enqueue(purchase);
  await Promise.resolve();
  release({ active: true });
  await Promise.all([first, duplicate]);
  await queue.enqueue(purchase);
  assert.deepEqual(events, ['verify:101', 'finish:101', 'active:true']);
});

test('keeps a failed verification unfinished and retries without another purchase', async () => {
  let online = false;
  const { queue, events } = setup(async () => {
    if (!online) throw Error('offline');
    return { active: true };
  });
  queue.setAccount(account);
  await queue.enqueue(purchase);
  assert.deepEqual(events, ['verify:101', 'error:offline']);
  online = true;
  await queue.retry();
  assert.deepEqual(events.slice(2), ['verify:101', 'finish:101', 'active:true']);
});

test('retries a failed native finish after the server accepted the purchase', async () => {
  let canFinish = false;
  const { queue, events } = setup(undefined, async () => { if (!canFinish) throw Error('finish failed'); });
  queue.setAccount(account);
  await queue.enqueue(purchase);
  canFinish = true;
  await queue.retry();
  assert.equal(events.filter(e => e === 'active:true').length, 1);
  assert.equal(events.filter(e => e === 'finish:101').length, 2);
});

test('does not verify or finish pending, foreign-store, or unrelated purchases', async () => {
  const { queue, events } = setup();
  queue.setAccount(account);
  await queue.enqueue({ ...purchase, purchaseState: 'pending' });
  await queue.enqueue({ ...purchase, store: 'google' });
  await queue.enqueue({ ...purchase, productId: 'unrelated' });
  assert.deepEqual(events, []);
});

test('restore rechecks previously completed transactions for expiration or refund', async () => {
  let active = true;
  const { queue, events } = setup(async () => ({ active }));
  queue.setAccount(account);
  await queue.enqueue(purchase);
  active = false;
  queue.recheck();
  await queue.enqueue(purchase);
  assert.equal(events.at(-1), 'active:false');
});
