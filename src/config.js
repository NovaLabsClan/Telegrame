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
const parseIds = (value) => (value || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => Number(s))
  .filter((n) => Number.isFinite(n));

export const ADMIN_IDS = parseIds(process.env.ADMIN_IDS);
export const OWNER_IDS = parseIds(process.env.OWNER_IDS);

// Clés API optionnelles (portées depuis Bot-Telegram-main)
export const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
export const FOOTBALL_API_KEY = process.env.FOOTBALL_API_KEY;
// Optionnelles : si fournies, /meteo et /time utilisent OpenWeather + TimeZoneDB
// (sinon Open-Meteo gratuit est utilisé)
export const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY;
export const TIMEZONEDB_API_KEY = process.env.TIMEZONEDB_API_KEY;

// Diffusion "Le bot est en ligne" au démarrage (désactivable avec BROADCAST_ONLINE=0)
export const BROADCAST_ONLINE = process.env.BROADCAST_ONLINE !== '0';
// Répondre à tous les messages texte des groupes sans @mention (désactivé par défaut)
export const GROUP_FREE_CHAT = process.env.GROUP_FREE_CHAT === '1';

if (!BOT_TOKEN) {
    throw new Error('❌ BOT_TOKEN manquant dans .env (variable BOT_TOKEN=...)');
}