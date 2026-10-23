import TelegramBot from 'node-telegram-bot-api';
import prisma from '../lib/prisma';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { revokeAllUserTokens } from './auth.service';

/**
 * The sign-in bot. The app opens it with `?start=<token>`; the learner shares
 * their phone contact, which proves they own the number. Then:
 *   - LOGIN session, new number  → pick a password here; the username is chosen
 *     in the app afterwards, on the same screen Google and Apple sign-ups use.
 *   - LOGIN session, known number → signed in right away; the shared contact
 *     already proves the number, so no password is asked.
 *   - RESET session              → type a new password here.
 * On success the session turns VERIFIED and the app, which polls it, signs in.
 */

let bot: TelegramBot | null = null;
const token = process.env.TELEGRAM_BOT_TOKEN;

/** chat id → session token waiting for the contact. */
const pendingAuthCache = new Map<number, string>();

interface RegState {
  token: string;
  phone: string;
  step: 'WAITING_PASSWORD' | 'WAITING_NEW_PASSWORD';
  /** Set for a password reset: whose password is being replaced. */
  userId?: string;
  /** For the sweep below. */
  startedAt: number;
}
const regCache = new Map<number, RegState>();

/** How long a half-finished conversation stays in memory. */
const REG_TTL_MS = 20 * 60 * 1000;

setInterval(() => {
  const cutoff = Date.now() - REG_TTL_MS;
  for (const [chatId, state] of regCache) {
    if (state.startedAt < cutoff) {
      regCache.delete(chatId);
      pendingAuthCache.delete(chatId);
    }
  }
}, 5 * 60 * 1000).unref();

const SITE_NAME = process.env.SITE_NAME || 'KitsuGO';
const SITE_URL = process.env.SITE_URL || 'https://edujp.uz';
const html = { parse_mode: 'HTML' as const };
const backToApp = {
  parse_mode: 'HTML' as const,
  reply_markup: { inline_keyboard: [[{ text: '⬅️ Ilovaga qaytish', url: SITE_URL }]] },
};

/*
 * Learners used to confirm the number, read "Raqam tasdiqlandi" and go back
 * to the app without seeing the next message. So every step is now a single
 * short message that says which step it is and, until the last one, that the
 * app is not ready yet.
 */
const WAIT = '⚠️ <b>Ilovaga hali qaytmang!</b>';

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
  regCache.delete(chatId);
  await bot!.sendMessage(chatId, text, { ...html, reply_markup: { remove_keyboard: true } });
}

if (token && isPrimaryInstance) {
  bot = new TelegramBot(token, { polling: true });
  console.log('Telegram bot started on instance', process.env.NODE_APP_INSTANCE || 'single');

  // 1. /start, with or without a session token
  bot.onText(/^\/start(?: (.+))?/, async (msg, match) => {
    const chatId = msg.chat.id;
    const sessionToken = match?.[1] ?? null;

    if (!sessionToken) {
      bot!.sendMessage(
        chatId,
        `👋 <b>${SITE_NAME}</b> kirish boti.\n\nIlovada telefon raqamingizni kiriting — keyin shu yerga qaytasiz.`,
        backToApp,
      );
      return;
    }

    const session = await pendingSession(chatId, sessionToken);
    if (!session) return;

    pendingAuthCache.set(chatId, sessionToken);
    const intro = session.purpose === 'RESET'
      ? '🔑 <b>Parolni tiklash</b>\n\n<b>1-qadam / 2</b>\n👇 Pastdagi <b>«📱 Raqamni yuborish»</b> tugmasini bosing.'
      : `👋 <b>${SITE_NAME}</b>\n\n<b>1-qadam / 2</b>\n👇 Pastdagi <b>«📱 Raqamni yuborish»</b> tugmasini bosing.`;
    bot!.sendMessage(chatId, intro, {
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
    const sessionPhone = digits(session.phone);
    if (contactPhone !== sessionPhone) {
      bot!.sendMessage(
        chatId,
        `❌ Raqamlar mos kelmadi.\n\nIlovaga kiritilgan raqam: <code>${session.phone}</code>\nTelegram'ingiz shu raqamda bo'lishi kerak.`,
        html,
      );
      return;
    }

    const phone = `+${contactPhone}`;
    const telegramId = String(msg.from?.id);
    const existingUser = await prisma.user.findUnique({ where: { phone } });

    // ── Password reset ─────────────────────────────────────────────────────
    if (session.purpose === 'RESET') {
      if (!existingUser) {
        await stop(chatId, sessionToken, "❌ Bu raqamga hisob topilmadi. Ilovada ro'yxatdan o'ting.");
        return;
      }
      // The Telegram account that opened the account is the one that may reset it.
      if (existingUser.telegramId && existingUser.telegramId !== telegramId) {
        await stop(chatId, sessionToken, "❌ Bu hisob boshqa Telegram akkauntiga bog'langan. Parolni o'sha akkauntdan tiklang.");
        return;
      }
      await prisma.authSession.update({
        where: { token: sessionToken },
        data: { expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
      });
      regCache.set(chatId, { token: sessionToken, phone, step: 'WAITING_NEW_PASSWORD', userId: existingUser.id, startedAt: Date.now() });
      await bot!.sendMessage(
        chatId,
        `✅ Raqam tasdiqlandi.\n\n${WAIT}\n\n<b>2-qadam / 2</b>\n🔑 <b>Yangi parol</b> yozing 👇\n<i>Kamida 8 ta belgi</i>`,
        { ...html, reply_markup: { remove_keyboard: true } },
      );
      return;
    }

    // ── Sign in / sign up ──────────────────────────────────────────────────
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
      }
      await prisma.$transaction([
        prisma.user.update({ where: { id: existingUser.id }, data: { telegramId } }),
        prisma.authSession.update({ where: { token: sessionToken }, data: { status: 'VERIFIED', telegramId, userId: existingUser.id } }),
      ]);
      pendingAuthCache.delete(chatId);
      await bot!.sendMessage(chatId, "✅ <b>Kirish tasdiqlandi!</b>\n\nEndi ilovaga qayting — o'zi kiradi.", { ...html, reply_markup: { remove_keyboard: true } });
      return;
    }

    // One Telegram account cannot hold two site accounts (the column is unique).
    const telegramOwner = await prisma.user.findUnique({ where: { telegramId } });
    if (telegramOwner) {
      await stop(chatId, sessionToken, `ℹ️ Bu Telegram akkaunti <code>${telegramOwner.username}</code> hisobiga bog'langan. O'sha hisob bilan kiring.`);
      return;
    }

    // Thinking of a password can take longer than the app's 5 minutes.
    await prisma.authSession.update({
      where: { token: sessionToken },
      data: { expiresAt: new Date(Date.now() + 15 * 60 * 1000) },
    });
    regCache.set(chatId, { token: sessionToken, phone, step: 'WAITING_PASSWORD', startedAt: Date.now() });
    await bot!.sendMessage(
      chatId,
      `✅ Raqam tasdiqlandi.\n\n${WAIT}\n\n<b>2-qadam / 2</b>\n🔑 <b>Parol</b> o'ylab yozing 👇\n<i>Kamida 8 ta belgi. Uni eslab qoling!</i>`,
      { ...html, reply_markup: { remove_keyboard: true } },
    );
  });

  // 3. Typed answers: password, new password
  bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text?.trim();
    if (!text || text.startsWith('/')) return;

    const state = regCache.get(chatId);
    if (!state) return;

    if (state.step !== 'WAITING_PASSWORD' && state.step !== 'WAITING_NEW_PASSWORD') return;

    if (text.length < 8) {
      bot!.sendMessage(chatId, '❌ Parol juda qisqa — kamida 8 ta belgi. Qaytadan yozing 👇');
      return;
    }
    // The password should not stay in the chat history.
    try { await bot!.deleteMessage(chatId, msg.message_id); } catch { /* older than 48h */ }

    try {
      // The app stops polling once the session lapses; finishing after that
      // would leave it waiting for an account that silently exists.
      const session = await prisma.authSession.findUnique({ where: { token: state.token } });
      if (!session || session.status !== 'PENDING' || new Date() > session.expiresAt) {
        regCache.delete(chatId);
        pendingAuthCache.delete(chatId);
        bot!.sendMessage(chatId, '⌛ Havola vaqti tugagan, hech narsa saqlanmadi. Ilovada qaytadan boshlang.', backToApp);
        return;
      }

      const passwordHash = await bcrypt.hash(text, 12);
      const telegramId = String(msg.from?.id);
      let userId: string;

      if (state.step === 'WAITING_NEW_PASSWORD') {
        const user = await prisma.user.update({
          where: { id: state.userId! },
          // Link the Telegram account if the number was registered without one.
          data: { passwordHash, telegramId },
        });
        // Every device signed in with the old password is signed out.
        await revokeAllUserTokens(user.id);
        userId = user.id;
      } else {
        // A placeholder name until the learner picks one in the app; the
        // pending flag keeps them on the "choose a name" screen until then.
        const user = await prisma.user.create({
          data: {
            username: 'user_' + crypto.randomBytes(10).toString('hex'),
            googleProfilePending: true,
            phone: state.phone,
            telegramId,
            passwordHash,
            profile: { create: { streak: 0, lastLoginDate: new Date() } },
          },
        });
        userId = user.id;
      }

      await prisma.authSession.update({
        where: { token: state.token },
        data: { status: 'VERIFIED', telegramId, userId },
      });
      regCache.delete(chatId);
      pendingAuthCache.delete(chatId);

      bot!.sendMessage(
        chatId,
        state.step === 'WAITING_NEW_PASSWORD'
          ? "🎉 <b>Parol yangilandi!</b>\n\nEndi ilovaga qayting — o'zi kiradi."
          : "🎉 <b>Tayyor! Hisob ochildi.</b>\n\nEndi ilovaga qayting — u yerda o'zingizga nom tanlaysiz.",
        backToApp,
      );
    } catch (err) {
      console.error('Telegram bot sign-in failed:', err);
      regCache.delete(chatId);
      bot!.sendMessage(chatId, '❌ Xatolik yuz berdi. Ilovada qaytadan boshlang.');
    }
  });
} else if (!token) {
  console.warn('TELEGRAM_BOT_TOKEN is not set. Auth bot is disabled.');
}

export default bot;
