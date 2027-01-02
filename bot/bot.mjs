// Telegram /start бот без зависимостей (Node 18+).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(DIR, '.env');
const BUTTONS_FILE = path.join(DIR, 'buttons.json');
const PLACEHOLDER = 'PASTE_YOUR_BOT_TOKEN_HERE';

function readEnvToken() {
  if (!fs.existsSync(ENV_FILE)) return '';
  for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*BOT_TOKEN\s*=\s*(.*)\s*$/);
    if (m) return m[1].replace(/^["']|["']$/g, '').trim();
  }
  return '';
}

const TOKEN = (process.env.BOT_TOKEN || readEnvToken()).trim();
if (!TOKEN || TOKEN === PLACEHOLDER) {
  console.error('Токен бота не указан.');
  console.error('Открой файл bot\\.env и замени PASTE_YOUR_BOT_TOKEN_HERE на API Token из @BotFather.');
  console.error('Пример: BOT_TOKEN=123456789:AAH...');
  process.exit(1);
}

const API = `https://api.telegram.org/bot${TOKEN}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, body = {}) {
  const res = await fetch(API + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.error_code} ${data.description}`);
  return data.result;
}

function loadButtons() {
  return JSON.parse(fs.readFileSync(BUTTONS_FILE, 'utf8'));
}

async function handleCallback(q) {
  let cfg;
  try { cfg = loadButtons(); } catch (e) { console.error('buttons.json:', e.message); return; }
  const reply = (cfg.callbacks || {})[q.data];
  try { await call('answerCallbackQuery', { callback_query_id: q.id }); } catch (e) {}
  if (!reply || !q.message) return;
  await call('sendMessage', { chat_id: q.message.chat.id, text: reply });
}

async function handle(msg) {
  const text = msg?.text || '';
  if (!/^\/start(@\w+)?(\s|$)/.test(text)) return;
  let cfg;
  try {
    cfg = loadButtons();
  } catch (e) {
    console.error('Ошибка в bot\\buttons.json:', e.message);
    return;
  }
  try {
    const src = (text.split(/\s+/)[1] || 'direct').slice(0, 64);
    fs.appendFileSync(path.join(DIR, 'starts.log'), new Date().toISOString() + '\t' + src + '\t' + (msg.from?.id || msg.chat.id) + '\n');
  } catch (e) { console.error('starts.log:', e.message); }
  const sent = await call('sendMessage', {
    chat_id: msg.chat.id,
    text: cfg.welcomeText,
    reply_markup: { inline_keyboard: cfg.rows },
  });
  if (cfg.pinWelcome && sent?.message_id) {
    try { await call('pinChatMessage', { chat_id: msg.chat.id, message_id: sent.message_id, disable_notification: true }); }
    catch (e) { console.error('pinChatMessage:', e.message); }
  }
  console.log(`/start от ${msg.from?.username || msg.chat.id} — кнопки отправлены`);
}

async function main() {
  for (;;) {
    try {
      const me = await call('getMe');
      console.log(`Бот @${me.username} запущен. Жду команду /start...`);
      break;
    } catch (e) {
      console.error('Не удалось подключиться к Telegram:', e.message);
      if (/401|404/.test(e.message)) {
        console.error('Похоже, токен неверный. Проверь bot\\.env');
        process.exit(1);
      }
      await sleep(5000);
    }
  }
  let offset = 0;
  for (;;) {
    try {
      const updates = await call('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
      for (const u of updates) {
        offset = u.update_id + 1;
        try { if (u.callback_query) await handleCallback(u.callback_query); else await handle(u.message); } catch (e) { console.error('Ошибка обработки:', e.message); }
      }
    } catch (e) {
      console.error('Ошибка getUpdates:', e.message);
      await sleep(3000);
    }
  }
}

main();
