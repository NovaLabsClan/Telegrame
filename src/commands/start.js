import { BOT_NAME } from '../config.js';
import { escapeHtml } from '../utils/format.js';

export function registerStart(bot) {
    bot.command('start', async (ctx) => {
        const nom = escapeHtml(ctx.from?.first_name || 'là');
        await ctx.reply(
            `👋 Salut ${nom} !\n\n` +
            `Je suis <b>${escapeHtml(BOT_NAME)}</b> 🤖\n` +
            `Ton assistant polyvalent sur Telegram.\n\n` +
            `Tape /help pour voir tout ce que je sais faire.`,
            { parse_mode: 'HTML' }
        );
    });

    bot.command('help', async (ctx) => {
        await ctx.reply(
            `📖 <b>Commandes de ${escapeHtml(BOT_NAME)}</b>\n\n` +
            `🧮 /calc 2+3*4 — Calculer\n` +
            `🎲 /de 6 — Lancer un dé\n` +
            `🪙 /pileface — Pile ou face\n` +
            `🆔 /uuid — Générer un UUID\n` +
            `🔐 /mdp 16 — Mot de passe\n` +
            `🌤️ /meteo Paris — Météo\n` +
            `📝 /note texte — Ajouter une note\n` +
            `📋 /notes — Voir ses notes\n` +
            `🗑️ /delnote 3 — Supprimer une note\n` +
            `⏰ /rappel 10m texte — Créer un rappel\n` +
            `📋 /rappels — Voir mes rappels\n` +
            `🗑️ /delrappel 1 — Supprimer un rappel\n` +
            `ℹ️ /info — Infos utilisateur\n` +
            `🕐 /heure — Heure\n` +
            `📅 /date — Date\n` +
            `🏓 /ping — Vérifier que le bot répond`,
            { parse_mode: 'HTML' }
        );
    });
}
