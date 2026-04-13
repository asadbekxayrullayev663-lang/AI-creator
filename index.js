/**
 * Telegram AI Image Bot (Pollinations)
 * Node.js 18+
 */

require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const https = require("https");

// ====== ENV CHECK ======
if (!process.env.BOT_TOKEN) {
  console.error("❌ BOT_TOKEN topilmadi .env faylda");
  process.exit(1);
}

// ====== IPV4 AGENT (MUHIM) ======
const agent = new https.Agent({
  keepAlive: true,
  family: 4, // IPv4 majburlash (ETIMEDOUT fix)
});

// ====== BOT INIT ======
const bot = new TelegramBot(process.env.BOT_TOKEN, {
  polling: {
    interval: 1000,
    autoStart: true,
    params: {
      timeout: 10,
    },
  },
  request: {
    agent: agent, // 👈 MUHIM
  },
});

// ====== GLOBAL HANDLERS ======
process.on("unhandledRejection", (err) => {
  console.error("❌ unhandledRejection:", err);
});

process.on("uncaughtException", (err) => {
  console.error("❌ uncaughtException:", err);
});

// ====== LOGGING ======
bot.on("polling_error", (err) => {
  console.error("❌ Polling error:", err.message);
});

// ====== UTIL FUNCS ======
const cooldownMap = new Map();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildImageUrl(prompt) {
  const seed = Math.floor(Math.random() * 1000000);

  const encodedPrompt = encodeURIComponent(prompt);

  return `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&seed=${seed}&nologo=true&enhance=true`;
}

function checkCooldown(userId) {
  const now = Date.now();
  const last = cooldownMap.get(userId);

  const COOLDOWN = 15000; // 15 sekund

  if (last && now - last < COOLDOWN) {
    return false;
  }

  cooldownMap.set(userId, now);
  return true;
}

async function generateImageBuffer(prompt, retries = 3) {
  const url = buildImageUrl(prompt);

  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        method: "GET",
        agent: agent, // IPv4 fetch uchun
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const arrayBuffer = await res.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err) {
      console.error(`⚠️ Retry ${i + 1}:`, err.message);

      if (i === retries - 1) {
        throw err;
      }

      await sleep(2000 * (i + 1));
    }
  }
}

async function handlePrompt(msg, prompt) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  if (!checkCooldown(userId)) {
    return bot.sendMessage(chatId, "⏳ Biroz kuting, keyin yana urinib ko‘ring.");
  }

  try {
    await bot.sendMessage(chatId, "🎨 Rasm yaratilmoqda...");

    const buffer = await generateImageBuffer(prompt, 3);

    await bot.sendPhoto(chatId, buffer, {
      caption: `🖼️ Prompt: ${prompt}`,
    });
  } catch (err) {
    console.error("❌ Image error:", err);

    await bot.sendMessage(
      chatId,
      "❌ Rasm yaratishda xatolik yuz berdi. Keyinroq urinib ko‘ring."
    );
  }
}

// ====== COMMANDS ======
bot.onText(/^\/start$/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    `👋 Salom!

Men AI rasm generator botman 🎨

Buyruqlar:
/img <prompt> - rasm yaratish
/help - yordam

Yoki oddiy matn yuboring 👍`
  );
});

bot.onText(/^\/help$/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    `ℹ️ Yordam:

/img mushuk kosmosda
/img cyberpunk shahar

Oddiy matn ham ishlaydi 👍

⏱ Har 15 sekundda 1 ta rasm`
  );
});

bot.onText(/^\/img (.+)/, async (msg, match) => {
  const prompt = match[1];
  await handlePrompt(msg, prompt);
});

// ====== DEFAULT TEXT ======
bot.on("message", async (msg) => {
  const text = msg.text;

  if (!text) return;

  if (text.startsWith("/")) return;

  await handlePrompt(msg, text);
});

console.log("🚀 Bot ishga tushdi...");