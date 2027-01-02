// Telegram /start бот без зависимостей (Node 18+).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ENV_FILE = path.join(DIR, '.env');
const BUTTONS_FILE = path.join(DIR, 'buttons.json');
const PHOTO_CACHE_FILE = path.join(DIR, 'welcome-photo-cache.local');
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

function photoSettings(cfg) {
  const p = cfg.welcomePhoto;
  if (!p) return null;
  if (typeof p === 'string') return { path: p };
  return p;
}

function buildWelcome(cfg, chatId) {
  const photo = photoSettings(cfg);
  if (photo) {
    return {
      method: 'sendPhoto',
      body: { chat_id: chatId, caption: cfg.welcomeText, reply_markup: { inline_keyboard: cfg.rows } },
    };
  }
  return {
    method: 'sendMessage',
    body: { chat_id: chatId, text: cfg.welcomeText, reply_markup: { inline_keyboard: cfg.rows } },
  };
}

async function sendWelcome(cfg, chatId) {
  const { method, body } = buildWelcome(cfg, chatId);
  const p = photoSettings(cfg);
  if (!p) return call(method, body);
  if (!p.path) {
    const photo = p.file_id || p.url;
    if (!photo) throw new Error('welcomePhoto: path, file_id or url is required');
    return call(method, { ...body, photo });
  }

  const file = path.resolve(DIR, p.path);
  const data = fs.readFileSync(file);
  const key = TOKEN.split(':')[0] + ':' + crypto.createHash('sha256').update(data).digest('hex');
  let cached = null;
  try {
    const cache = JSON.parse(fs.readFileSync(PHOTO_CACHE_FILE, 'utf8'));
    if (cache.key === key && cache.file_id) cached = cache.file_id;
  } catch (e) {}

  if (cached) {
    try {
      return await call(method, { ...body, photo: cached });
    } catch (e) {
      if (!/wrong file identifier|wrong remote file|file_id|file identifier|failed to get http url|wrong file/i.test(e.message)) throw e;
      try { fs.unlinkSync(PHOTO_CACHE_FILE); } catch (_) {}
    }
  }

  const ext = path.extname(file).toLowerCase();
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const form = new FormData();
  for (const [k, v] of Object.entries(body)) {
    form.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  form.append('photo', new Blob([data], { type }), path.basename(file));
  const res = await fetch(API + method, { method: 'POST', body: form });
  const result = await res.json();
  if (!result.ok) throw new Error(`${method}: ${result.error_code} ${result.description}`);
  const photos = result.result?.photo;
  if (photos?.length) {
    try {
      fs.writeFileSync(PHOTO_CACHE_FILE, JSON.stringify({ key, file_id: photos[photos.length - 1].file_id }));
    } catch (e) { console.error('welcome photo cache:', e.message); }
  }
  return result.result;
}

async function handleCallback(q) {
  let cfg;
  try { cfg = loadButtons(); } catch (e) { console.error('buttons.json:', e.message); return; }
  const reply = (cfg.callbacks || {})[q.data];
  if (reply && typeof reply === 'object' && typeof reply.alert === 'string') {
    try {
      await call('answerCallbackQuery', { callback_query_id: q.id, text: reply.alert, show_alert: true });
    } catch (e) { console.error('answerCallbackQuery:', e.message); }
    return;
  }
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
  const sent = await sendWelcome(cfg, msg.chat.id);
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

if (process.argv.includes('--dry-run')) {
  const cfg = loadButtons();
  const payload = buildWelcome(cfg, 0);
  const p = photoSettings(cfg);
  let photo = null;
  if (p?.path) {
    const file = path.resolve(DIR, p.path);
    photo = { path: p.path, exists: fs.existsSync(file), bytes: fs.statSync(file).size };
  } else if (p) {
    photo = p;
  }
  console.log(JSON.stringify({ ...payload, photo, captionLength: cfg.welcomeText.length, pinWelcome: cfg.pinWelcome, alerts: Object.fromEntries(Object.entries(cfg.callbacks || {}).filter(([, v]) => v && typeof v === 'object')) }, null, 2));
} else {
  main();
}
