import type { Purchase } from 'expo-iap';

export type AppleBillingAccount = { appAccountToken: string; products: { monthly: string; yearly: string } };
type Verification = { active: boolean };
type Handlers = {
  verify: (purchase: Purchase) => Promise<Verification>;
  finish: (purchase: Purchase) => Promise<void>;
  onVerified: (result: Verification) => Promise<void>;
  onError: (error: unknown) => void;
  onBusy: (busy: boolean) => void;
};

/** StoreKit can replay transactions before the authenticated billing account loads. */
export function createApplePurchaseQueue(handlers: Handlers) {
  let account: AppleBillingAccount | null = null;
  const waiting = new Map<string, Purchase>();
  const running = new Map<string, Promise<void>>();
  const completed = new Set<string>();
  const keyFor = (purchase: Purchase) => `${'environmentIOS' in purchase ? purchase.environmentIOS ?? '' : ''}:${purchase.id}`;

  function enqueue(purchase: Purchase): Promise<void> {
    // Ask to Buy / pending purchases must never be acknowledged or granted access.
    if (purchase.store !== 'apple' || purchase.purchaseState !== 'purchased') return Promise.resolve();
    const key = keyFor(purchase);
    if (completed.has(key)) return Promise.resolve();
    waiting.set(key, purchase);
    if (!account) return Promise.resolve();
    if (!Object.values(account.products).includes(purchase.productId)) {
      waiting.delete(key);
      return Promise.resolve();
    }
    const existing = running.get(key);
    if (existing) return existing;
    // Defer handlers until the task is registered, including synchronous failures.
    const task = Promise.resolve().then(async () => {
      handlers.onBusy(true);
      try {
        const result = await handlers.verify(purchase);
        // Leave the native transaction unfinished when server verification fails.
        await handlers.finish(purchase);
        completed.add(key);
        waiting.delete(key);
        await handlers.onVerified(result);
      } catch (error) {
        handlers.onError(error);
      } finally {
        running.delete(key);
        handlers.onBusy(running.size > 0);
      }
    });
    running.set(key, task);
    return task;
  }

  return {
    enqueue,
    setAccount(value: AppleBillingAccount) { account = value; },
    retry() { return Promise.all([...waiting.values()].map(enqueue)); },
    // A restored subscription may now be expired or refunded; verify it again.
    recheck() { completed.clear(); },
  };
}
