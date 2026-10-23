import { PrismaClient, BadgeType, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // ─── Admin User ────────────────────────────────────────────────────────────
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@vocabjp.com';
  const adminUsername = process.env.ADMIN_USERNAME ?? 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin@123456';

  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const admin = await prisma.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        role: Role.ADMIN,
        profile: {
          create: {
            streak: 0,
            coins: 9999,
            xp: 0,
          },
        },
      },
    });
    console.log(`✅ Admin user created: ${admin.email}`);
  } else {
    console.log(`ℹ️  Admin user already exists: ${adminEmail}`);
  }

  // ─── Default Badges ────────────────────────────────────────────────────────
  const badges = [
    // Streak badges
    {
      name: 'Birinchi olov',
      description: '3 kun ketma-ket o‘qing',
      icon: '🔥',
      color: '#f97316',
      badgeType: BadgeType.STREAK,
      threshold: 3,
    },
    {
      name: 'Hafta qahramoni',
      description: '7 kun ketma-ket o‘qing',
      icon: '🔥',
      color: '#ef4444',
      badgeType: BadgeType.STREAK,
      threshold: 7,
    },
    {
      name: 'To‘xtovsiz',
      description: '30 kun ketma-ket o‘qing',
      icon: '🔥',
      color: '#dc2626',
      badgeType: BadgeType.STREAK,
      threshold: 30,
    },
    {
      name: 'Afsona',
      description: '100 kun ketma-ket o‘qing',
      icon: '👑',
      color: '#fbbf24',
      badgeType: BadgeType.STREAK,
      threshold: 100,
    },

    // Words saved badges
    {
      name: 'So‘z yig‘uvchi',
      description: 'Lug‘atingizga 10 ta so‘z saqlang',
      icon: '📖',
      color: '#8b5cf6',
      badgeType: BadgeType.WORDS_SAVED,
      threshold: 10,
    },
    {
      name: 'Lug‘at quruvchi',
      description: 'Lug‘atingizga 50 ta so‘z saqlang',
      icon: '📚',
      color: '#7c3aed',
      badgeType: BadgeType.WORDS_SAVED,
      threshold: 50,
    },
    {
      name: 'So‘z ustasi',
      description: 'Lug‘atingizga 200 ta so‘z saqlang',
      icon: '🏛️',
      color: '#6d28d9',
      badgeType: BadgeType.WORDS_SAVED,
      threshold: 200,
    },

    // Games played badges
    {
      name: 'Birinchi o‘yin',
      description: 'Birinchi o‘yiningizni tugating',
      icon: '🎮',
      color: '#10b981',
      badgeType: BadgeType.GAMES_PLAYED,
      threshold: 1,
    },
    {
      name: 'O‘yinchi',
      description: '25 ta o‘yinni tugating',
      icon: '🕹️',
      color: '#059669',
      badgeType: BadgeType.GAMES_PLAYED,
      threshold: 25,
    },
    {
      name: 'Tirishqoq talaba',
      description: '100 ta o‘yinni tugating',
      icon: '🎓',
      color: '#047857',
      badgeType: BadgeType.GAMES_PLAYED,
      threshold: 100,
    },

    // Perfect game badges
    {
      name: 'Bexato',
      description: 'O‘yinni 100% to‘g‘ri tugating',
      icon: '⭐',
      color: '#fbbf24',
      badgeType: BadgeType.PERFECT_GAME,
      threshold: 1,
    },
    {
      name: 'Mukammallikka intiluvchi',
      description: '10 marta 100% natija ko‘rsating',
      icon: '💎',
      color: '#06b6d4',
      badgeType: BadgeType.PERFECT_GAME,
      threshold: 10,
    },

    // Master words badges
    {
      name: 'Ilk o‘zlashtirilgan so‘z',
      description: 'Birinchi so‘zni to‘liq o‘zlashtiring (5-daraja)',
      icon: '🥋',
      color: '#f59e0b',
      badgeType: BadgeType.MASTER_WORDS,
      threshold: 1,
    },
    {
      name: 'Takrorlash chempioni',
      description: '25 ta so‘zni to‘liq o‘zlashtiring (5-daraja)',
      icon: '🏆',
      color: '#d97706',
      badgeType: BadgeType.MASTER_WORDS,
      threshold: 25,
    },
    {
      name: 'Lug‘at donishmandi',
      description: '100 ta so‘zni to‘liq o‘zlashtiring (5-daraja)',
      icon: '🧘',
      color: '#b45309',
      badgeType: BadgeType.MASTER_WORDS,
      threshold: 100,
    },

    // Coins earned badges
    {
      name: 'Ilk tangalar',
      description: 'Birinchi 100 tangani yig‘ing',
      icon: '🪙',
      color: '#fbbf24',
      badgeType: BadgeType.COINS_EARNED,
      threshold: 100,
    },
    {
      name: 'Boy talaba',
      description: '1 000 tanga to‘plang',
      icon: '💰',
      color: '#f59e0b',
      badgeType: BadgeType.COINS_EARNED,
      threshold: 1000,
    },
  ];

  // Matched by kind and threshold, not by name: renaming a badge (they were
  // English until 2026-10) updates the existing row instead of adding another.
  for (const badge of badges) {
    const existing = await prisma.badge.findFirst({
      where: { badgeType: badge.badgeType, threshold: badge.threshold },
      select: { id: true },
    });
    if (existing) await prisma.badge.update({ where: { id: existing.id }, data: badge });
    else await prisma.badge.create({ data: badge });
  }
  console.log(`✅ ${badges.length} badges seeded`);

  // ─── Default Site Configuration ────────────────────────────────────────────
  const configs = [
    { key: 'gemini_api_key', value: '' },
    { key: 'site_name', value: 'KitsuGO' },
    { key: 'max_daily_games', value: '50' },
  ];

  for (const config of configs) {
    await prisma.siteConfiguration.upsert({
      where: { key: config.key },
      update: { value: config.value },
      create: config,
    });
  }
  console.log(`✅ Site configuration seeded`);

  console.log('🎉 Seed complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
