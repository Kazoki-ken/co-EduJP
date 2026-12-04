import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.hoisted(() => vi.fn());
vi.mock('../lib/prisma', () => ({ default: { siteConfiguration: { findUnique } } }));

import { invalidateFreeLaunchCache, isFreeLaunch, isFreeLaunchValueOn, premiumFeaturesOpen } from './free-launch.service';

describe('"Tekin davr" switch', () => {
  beforeEach(() => { findUnique.mockReset(); invalidateFreeLaunchCache(); });

  it('accepts the admin panel spellings of "on"', () => {
    for (const value of ['on', 'true', '1', 'Ha', ' yes ']) expect(isFreeLaunchValueOn(value)).toBe(true);
    for (const value of ['off', 'false', '0', '', null, undefined]) expect(isFreeLaunchValueOn(value)).toBe(false);
  });

  it('is off when the setting is missing', async () => {
    findUnique.mockResolvedValue(null);
    expect(await isFreeLaunch()).toBe(false);
    expect(await premiumFeaturesOpen(false)).toBe(false);
  });

  it('opens Premium features to free users while on', async () => {
    findUnique.mockResolvedValue({ key: 'free_launch', value: 'on' });
    expect(await premiumFeaturesOpen(false)).toBe(true);
  });

  it('always lets paying users through', async () => {
    findUnique.mockResolvedValue(null);
    expect(await premiumFeaturesOpen(true)).toBe(true);
  });

  it('caches the flag until the admin writer invalidates it', async () => {
    findUnique.mockResolvedValue({ key: 'free_launch', value: 'on' });
    expect(await isFreeLaunch()).toBe(true);
    findUnique.mockResolvedValue({ key: 'free_launch', value: 'off' });
    expect(await isFreeLaunch()).toBe(true);
    invalidateFreeLaunchCache();
    expect(await isFreeLaunch()).toBe(false);
  });

  it('keeps the paid behaviour when the database fails', async () => {
    findUnique.mockRejectedValue(new Error('db down'));
    expect(await isFreeLaunch()).toBe(false);
  });
});
