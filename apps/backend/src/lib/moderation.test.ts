import { describe, expect, it, vi } from 'vitest';

vi.mock('./prisma', () => ({ default: { siteConfiguration: { findUnique: vi.fn().mockResolvedValue({ value: 'yomonso‘z, test word' }) } } }));

import { assertCleanText, hasObjectionableText, moderationTokens } from './moderation';

describe('shared text filter', () => {
  it('splits on separators and drops Uzbek apostrophes', () => {
    expect(moderationTokens('O‘zbek tili, yapon-tili!')).toEqual(['ozbek', 'tili', 'yapon', 'tili']);
  });

  it('catches filtered words and stems in several scripts', () => {
    for (const text of ['what the FUCK', 'fucking', 'ты сука', 'пиздец', 'dalbayob', 'onangni']) {
      expect(hasObjectionableText([text])).toBe(true);
    }
  });

  it('catches letters spaced out to dodge the filter', () => {
    expect(hasObjectionableText(['f u c k'])).toBe(true);
    expect(hasObjectionableText(['f.u.c.k'])).toBe(true);
  });

  it('leaves ordinary learning content alone', () => {
    for (const text of ['class', 'Sikl va siklon', 'skyline', 'Mashina — kuruma', '猫 neko mushuk', 'Dickens romani', 'suhbat', 'Assalomu alaykum']) {
      expect(hasObjectionableText([text])).toBe(false);
    }
  });

  it('uses the admin word list', async () => {
    await expect(assertCleanText(['bu yomonso‘z edi'], 'Nomda')).rejects.toThrow('Nomda nomaqbul so‘z bor');
    await expect(assertCleanText(['oddiy matn'])).resolves.toBeUndefined();
  });
});
