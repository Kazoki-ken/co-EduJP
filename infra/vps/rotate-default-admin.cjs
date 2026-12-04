const crypto = require('node:crypto');
const fs = require('node:fs');

const appRoot = '/var/www/vocabjp/current/apps/backend';
const modules = '/var/www/vocabjp/current/node_modules';
require(`${modules}/dotenv`).config({ path: '/var/www/vocabjp/shared/.env' });
const { PrismaClient } = require(`${modules}/@prisma/client`);
const bcrypt = require(`${modules}/bcryptjs`);

const credentialPath = '/root/vocabjp-admin-initial-password';
const prisma = new PrismaClient();

async function main() {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true, email: true, passwordHash: true },
  });
  if (admins.length !== 1) throw new Error(`Expected one admin, found ${admins.length}`);
  const admin = admins[0];
  if (!admin.passwordHash || !bcrypt.compareSync('Admin@123456', admin.passwordHash)) {
    console.log('Default admin password is not active; no change made.');
    return;
  }

  const password = crypto.randomBytes(24).toString('base64url');
  const passwordHash = await bcrypt.hash(password, 12);
  fs.writeFileSync(credentialPath, `email=${admin.email}\npassword=${password}\n`, {
    encoding: 'utf8', mode: 0o600, flag: 'wx',
  });
  try {
    await prisma.user.update({
      where: { id: admin.id },
      data: { passwordHash },
    });
  } catch (error) {
    fs.unlinkSync(credentialPath);
    throw error;
  }
  console.log(`Admin password rotated. Retrieve it from ${credentialPath}.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
