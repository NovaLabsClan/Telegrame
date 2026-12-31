import { BOT_NAME } from '../config.js';
import { escapeHtml } from '../utils/format.js';

export function getHelpText(botName = BOT_NAME) {
    const name = escapeHtml(botName);
    return (
        `📖 <b>Aide — ${name}</b>\n\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🧮 <b>Mathématiques</b>\n` +
        `/calc 2+3*4 · /add 5 7 · /sub 10 4 · /mul 3 6 · /div 12 4 · /mod 10 3\n\n` +
        `🎮 <b>Jeux</b>\n` +
        `/dice (ou /de 6) · /piece (ou /pileface) · /shifumi pierre|feuille|ciseau\n` +
        `/squidgame · /quit · /rand 1/100\n\n` +
        `💬 <b>Messagerie & utilisateurs</b>\n` +
        `/msg chat_id texte · /send Nom message · /sendall|/broadcast message (admin)\n` +
        `/listusers · /getid (ou /id/whoami) · /info · /clear [N] (admin) · /backup (admin)\n\n` +
        `⚙️ <b>Autres fonctions</b>\n` +
        `/gen_phrase mots… · /pin · /google · /time Paris · /meteo Paris\n` +
        `/play titre · /video recherche · /news sports · /football ligue 1\n` +
        `/pp · /sticker · /ask question · /about\n\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🗂️ <b>Utilitaires</b>\n` +
        `/note · /notes · /delnote · /rappel 10m texte · /rappels · /delrappel\n` +
        `/uuid · /mdp 16 · /qr · /trad · /define · /wikipedia · /urban · /search · /convert\n` +
        `/ai question · /chat question · /help · /ping · /date · /heure · /uptime · /version · /stats (admin)\n\n` +
        `💡 <i>En privé, parle-moi librement. En groupe, mentionne-moi (@NomDuBot) ou réponds à l'un de mes messages pour discuter avec l'IA.</i>`
    );
}

export function registerStart(bot) {
    bot.command('start', async (ctx) => {
        const nom = escapeHtml(ctx.from?.first_name || 'là');
        await ctx.reply(
            `👋 Salut ${nom}, tu es maintenant enregistré ✅\n\n` +
            `Je suis <b>${escapeHtml(BOT_NAME)}</b> 🤖\n` +
            `Ton assistant polyvalent sur Telegram.\n\n` +
            `Tape /help pour voir tout ce que je sais faire,\n` +
            `ou mentionne-moi dans un groupe pour discuter avec moi.`,
            {
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [
                        [{ text: '📖 Voir l\'aide', callback_data: 'help' }],
                        [{ text: '🌐 Google', url: 'https://www.google.com' }],
                    ],
                },
            }
        );
    });

    bot.command(['help', 'aide'], async (ctx) => {
        await ctx.reply(getHelpText(BOT_NAME), { parse_mode: 'HTML' });
    });

    // Boutons inline de /start et /about (équivalent des callback_data du bot Python)
    bot.on('callback_query:data', async (ctx, next) => {
        const data = ctx.callbackQuery?.data;
        if (data === 'help' || data === 'help_command') {
            await ctx.answerCallbackQuery().catch(() => {});
            await ctx.reply(getHelpText(BOT_NAME), { parse_mode: 'HTML' });
            return;
        }
        return next();
    });
}
