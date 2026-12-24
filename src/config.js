import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const BOT_TOKEN = process.env.BOT_TOKEN;
export const BOT_NAME = process.env.BOT_NAME || 'General Multi Bot';

// Clé API OpenAI (optionnelle - obtenir sur https://platform.openai.com/api-keys)
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// **NOUVEAU : Clé API Google Gemini (GRATUITE - obtenir sur https://aistudio.google.com/)**
export const GOOGLE_AI_KEY = process.env.GOOGLE_AI_KEY;

// IDs Telegram autorisés pour les commandes admin (séparés par des virgules)
export const ADMIN_IDS = (process.env.ADMIN_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => Number(s))
  .filter((n) => Number.isFinite(n));

if (!BOT_TOKEN) {
    throw new Error('❌ BOT_TOKEN manquant dans .env (variable BOT_TOKEN=...)');
}