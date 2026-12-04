import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prisma: {
    siteConfiguration: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), delete: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ default: mocks.prisma }));
vi.mock('../middleware/maintenance.middleware', () => ({ invalidateMaintenanceCache: vi.fn() }));

import { deleteConfig, getAllConfig, upsertConfig } from './admin.service';

describe('generic site configuration editor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.siteConfiguration.findMany.mockResolvedValue([{ key: 'site_name', value: 'KitsuGO' }]);
  });

  it('never lists the AI key or the AI settings blob', async () => {
    await getAllConfig();
    expect(mocks.prisma.siteConfiguration.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { key: { notIn: ['gemini_api_key', 'azure_speech_key', 'openai_api_key', 'elevenlabs_api_key', 'sensei_ai_v2'] } },
    }));
  });

  it('refuses to write or delete them', async () => {
    await expect(upsertConfig({ gemini_api_key: 'AIza-leaked' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(upsertConfig({ site_name: 'KitsuGO', sensei_ai_v2: '{broken' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(deleteConfig('sensei_ai_v2')).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
    expect(mocks.prisma.siteConfiguration.delete).not.toHaveBeenCalled();
  });
});
