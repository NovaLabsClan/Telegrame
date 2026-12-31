import axios from 'axios';
import crypto from 'node:crypto';
import { BOT_NAME } from '../config.js';
import { escapeHtml } from '../utils/format.js';

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

/** Retourne l'heure locale d'une ville (Open-Meteo, sans clé API). */
export async function getLocalTime(ville) {
    const geo = await axios.get(GEO_URL, {
        params: { name: ville, count: 1, language: 'fr' },
        timeout: 10000,
    });
    const lieu = geo.data.results?.[0];
    if (!lieu) return null;
    const res = await axios.get(FORECAST_URL, {
        params: {
            latitude: lieu.latitude,
            longitude: lieu.longitude,
            current: 'is_day',
            timezone: 'auto',
        },
        timeout: 10000,
    });
    const local = res.data.current?.time?.replace('T', ' à ') || 'inconnue';
    const nom = `${lieu.name}${lieu.country ? ', ' + lieu.country : ''}`;
    return {
        text: `⏰ Il est actuellement <b>${escapeHtml(local)}</b> à <b>${escapeHtml(nom)}</b>` +
            (lieu.timezone ? ` (${escapeHtml(lieu.timezone)})` : ''),
    };
}

export function registerMisc(bot) {
    bot.command('pin', async (ctx) => {
        const code = crypto.randomInt(0, 10000).toString().padStart(4, '0');
        await ctx.reply(`🔑 Ton code PIN : <code>${code}</code>`, { parse_mode: 'HTML' });
    });

    bot.command('gen_phrase', async (ctx) => {
        const mots = (ctx.match || '').trim().split(/\s+/).filter(Boolean);
        if (mots.length < 2) {
            return ctx.reply('Usage : /gen_phrase mot1 mot2 mot3 ...');
        }
        for (let i = mots.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [mots[i], mots[j]] = [mots[j], mots[i]];
        }
        const phrase = mots.join(' ').replace(/^./, (c) => c.toUpperCase()) + '.';
        await ctx.reply(`📝 Voici une phrase :\n${escapeHtml(phrase)}`, { parse_mode: 'HTML' });
    });

    bot.command('google', async (ctx) => {
        await ctx.reply('Clique sur le bouton pour ouvrir Google 🌐 :', {
            reply_markup: {
                inline_keyboard: [[{ text: 'Ouvrir Google 🌐', url: 'https://www.google.com' }]],
            },
        });
    });

    bot.command('time', async (ctx) => {
        const ville = (ctx.match || '').trim();
        if (!ville) {
            return ctx.reply('Usage : /time Paris');
        }
        try {
            const result = await getLocalTime(ville);
            if (!result) {
                return ctx.reply(`❌ Ville introuvable : ${escapeHtml(ville)}`);
            }
            await ctx.reply(result.text, { parse_mode: 'HTML' });
        } catch (err) {
            console.error('Erreur /time:', err?.message || err);
            await ctx.reply('❌ Impossible de récupérer l\'heure de cette ville.');
        }
    });

    bot.command('about', async (ctx) => {
        await ctx.reply(
            `🤖 <b>${escapeHtml(BOT_NAME)}</b>\n\n` +
            `✨ Bot Telegram polyvalent écrit en <b>Node.js</b> avec <b>grammY</b>.\n` +
            `🧠 IA : OpenAI / Gemini (optionnel) + mode règles local\n` +
            `🌦️ Météo & heure locale : Open-Meteo (sans clé)\n` +
            `📰 News / Football / YouTube / Musique\n` +
            `💾 Données : SQLite\n\n` +
            `👨‍💻 <b>Créateur / source originale</b> : Machine (Machine_11bot)\n` +
            `📱 Contact : <a href="https://wa.me/237620834784">WhatsApp</a>\n` +
            `🔗 Bot original : <a href="https://t.me/Machine_11bot">@Machine_11bot</a>\n\n` +
            `Tape /help pour découvrir toutes les commandes.`,
            { parse_mode: 'HTML', disable_web_page_preview: true }
        );
    });
}
