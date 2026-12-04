import TelegramBot from 'node-telegram-bot-api';
import prisma from '../lib/prisma';
import { pickAutoUsername } from './auto-username.service';

/**
 * The sign-in bot. The app opens it with `?start=<token>`; the learner shares
 * their phone contact, which proves they own the number. A known number is
 * signed in; a new number gets an account, named from the Telegram @username.
 * No password is asked: the shared contact is the proof. The session then
 * turns VERIFIED and the app, which polls it, signs in.
 */

let bot: TelegramBot | null = null;
const token = process.env.TELEGRAM_BOT_TOKEN;

/** chat id → session token waiting for the contact. */
const pendingAuthCache = new Map<number, string>();

const SITE_NAME = process.env.SITE_NAME || 'KitsuGO';
const html = { parse_mode: 'HTML' as const };
const done = { ...html, reply_markup: { remove_keyboard: true as const } };

// Only one PM2 instance may poll Telegram, or the bot gets a 409 conflict.
const isPrimaryInstance = process.env.NODE_APP_INSTANCE === '0' || !process.env.NODE_APP_INSTANCE;

const digits = (value: string) => value.replace(/\D/g, '');

/** A session token that is still waiting, or null after telling the user why not. */
async function pendingSession(chatId: number, sessionToken: string) {
  const session = await prisma.authSession.findUnique({ where: { token: sessionToken } });
  if (!session || session.status !== 'PENDING') {
    await bot!.sendMessage(chatId, '⌛ Havola eskirgan. Ilovada qaytadan boshlang.');
    return null;
  }
  if (new Date() > session.expiresAt) {
    await prisma.authSession.update({ where: { id: session.id }, data: { status: 'EXPIRED' } });
    await bot!.sendMessage(chatId, '⌛ Havola vaqti tugagan. Ilovada qaytadan boshlang.');
    return null;
  }
  return session;
}

/** Ends the conversation without creating or changing anything. */
async function stop(chatId: number, sessionToken: string, text: string) {
  await prisma.authSession.update({ where: { token: sessionToken }, data: { status: 'EXPIRED' } }).catch(() => {});
  pendingAuthCache.delete(chatId);
  await bot!.sendMessage(chatId, text, done);
}

/** Marks the session signed in for this account and tells the learner to go back. */
async function finish(chatId: number, sessionToken: string, telegramId: string, userId: string, text: string) {
  await prisma.authSession.update({ where: { token: sessionToken }, data: { status: 'VERIFIED', telegramId, userId } });
  pendingAuthCache.delete(chatId);
  await bot!.sendMessage(chatId, text, done);
}

if (token && isPrimaryInstance) {
  bot = new TelegramBot(token, { polling: true });
  console.log('Telegram bot started on instance', process.env.NODE_APP_INSTANCE || 'single');

  // 1. /start, with or without a session token
  bot.onText(/^\/start(?: (.+))?/, async (msg, match) => {
    const chatId = msg.chat.id;
    const sessionToken = match?.[1] ?? null;

    if (!sessionToken) {
      bot!.sendMessage(chatId, `👋 <b>${SITE_NAME}</b> kirish boti.\n\nIlovada telefon raqamingizni kiriting — keyin shu yerga qaytasiz.`, html);
      return;
    }

    const session = await pendingSession(chatId, sessionToken);
    if (!session) return;

    pendingAuthCache.set(chatId, sessionToken);
    bot!.sendMessage(chatId, `👋 <b>${SITE_NAME}</b>\n\n👇 Pastdagi <b>«📱 Raqamni yuborish»</b> tugmasini bosing.`, {
      ...html,
      reply_markup: {
        keyboard: [[{ text: '📱 Raqamni yuborish', request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    });
  });

  // 2. The contact proves the number belongs to this Telegram account
  bot.on('contact', async (msg) => {
    const chatId = msg.chat.id;
    const contact = msg.contact;
    if (!contact) return;

    const sessionToken = pendingAuthCache.get(chatId);
    if (!sessionToken) {
      bot!.sendMessage(chatId, '⌛ Havola eskirgan. Ilovada qaytadan boshlang.');
      return;
    }
    if (contact.user_id !== msg.from?.id) {
      bot!.sendMessage(chatId, "❌ Faqat o'zingizning raqamingizni yuboring — pastdagi tugma orqali.");
      return;
    }

    const session = await pendingSession(chatId, sessionToken);
    if (!session) return;

    const contactPhone = digits(contact.phone_number);
    if (contactPhone !== digits(session.phone)) {
      bot!.sendMessage(
        chatId,
        `❌ Raqamlar mos kelmadi.\n\nIlovaga kiritilgan raqam: <code>${session.phone}</code>\nTelegram'ingiz shu raqamda bo'lishi kerak.`,
        html,
      );
      return;
    }

    const phone = `+${contactPhone}`;
    const telegramId = String(msg.from?.id);

    try {
      const existingUser = await prisma.user.findUnique({ where: { phone } });

      // ── Known number: sign in ──────────────────────────────────────────────
      if (existingUser) {
        // The Telegram account that opened the account is the one that may sign in.
        if (existingUser.telegramId && existingUser.telegramId !== telegramId) {
          await stop(chatId, sessionToken, "❌ Bu hisob boshqa Telegram akkauntiga bog'langan. O'sha akkauntdan tasdiqlang.");
          return;
        }
        if (!existingUser.telegramId) {
          const telegramOwner = await prisma.user.findUnique({ where: { telegramId } });
          if (telegramOwner && telegramOwner.id !== existingUser.id) {
            await stop(chatId, sessionToken, `❌ Bu Telegram akkaunti <code>${telegramOwner.username}</code> hisobiga bog'langan.`);
            return;
          }
          await prisma.user.update({ where: { id: existingUser.id }, data: { telegramId } });
        }
        await finish(chatId, sessionToken, telegramId, existingUser.id, "✅ <b>Kirish tasdiqlandi!</b>\n\nEndi ilovaga qayting — o'zi kiradi.");
        return;
      }

      // ── New number: open the account ───────────────────────────────────────
      // One Telegram account cannot hold two site accounts (the column is unique).
      const telegramOwner = await prisma.user.findUnique({ where: { telegramId } });
      if (telegramOwner) {
        await stop(chatId, sessionToken, `ℹ️ Bu Telegram akkaunti <code>${telegramOwner.username}</code> hisobiga bog'langan. O'sha hisob bilan kiring.`);
        return;
      }
      const user = await prisma.user.create({
        data: {
          username: await pickAutoUsername(msg.from?.username),
          phone,
          telegramId,
          profile: { create: { streak: 0, lastLoginDate: new Date() } },
        },
      });
      await finish(chatId, sessionToken, telegramId, user.id, "🎉 <b>Tayyor! Hisob ochildi.</b>\n\nEndi ilovaga qayting — o'zi kiradi.");
    } catch (err) {
      console.error('Telegram bot sign-in failed:', err);
      pendingAuthCache.delete(chatId);
      bot!.sendMessage(chatId, '❌ Xatolik yuz berdi. Ilovada qaytadan boshlang.', done);
    }
  });
} else if (!token) {
  console.warn('TELEGRAM_BOT_TOKEN is not set. Auth bot is disabled.');
}

export default bot;
