import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './zodUz';

const firstMessage = (schema: z.ZodTypeAny, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? null : result.error.issues[0]?.message;
};

describe('Uzbek Zod messages', () => {
  it('replaces the English defaults', () => {
    expect(firstMessage(z.object({ name: z.string() }), {})).toBe('Majburiy maydon to‘ldirilmagan.');
    expect(firstMessage(z.string().min(3), 'ab')).toBe('Kamida 3 ta belgi kiriting.');
    expect(firstMessage(z.string().email(), 'x')).toBe('Email manzili noto‘g‘ri.');
    expect(firstMessage(z.enum(['A', 'B']), 'C')).toBe('Tanlangan qiymat noto‘g‘ri.');
  });

  it('keeps a message the schema wrote itself', () => {
    expect(firstMessage(z.string().min(3, 'Login juda qisqa'), 'ab')).toBe('Login juda qisqa');
  });
});
