import 'dotenv/config';
import prisma from '../lib/prisma';
import { initializeN5 } from './service';

const ownerId = process.argv[2];
if (!ownerId) {
  console.error('Foydalanish: pnpm exec tsx src/course/initialize.ts <mavjud-admin-user-id>');
  process.exitCode = 1;
} else {
  initializeN5(ownerId).then(result => console.log(JSON.stringify(result))).catch(error => {
    console.error(error instanceof Error ? error.message : 'Kursni yaratib bo‘lmadi.');
    process.exitCode = 1;
  }).finally(() => prisma.$disconnect());
}
