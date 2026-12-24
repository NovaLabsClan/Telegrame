import { escapeHtml } from '../utils/format.js';

export function registerTrad(bot) {
    bot.command('trad', async (ctx) => {
        const input = ctx.match?.trim();
        if (!input) {
            return ctx.reply('Usage : /trad Bonjour monde fr en');
        }
        // Format: /trad texte langue_dest lang_source
        const parts = input.split(' ');
        const texte = parts.slice(0, -2).join(' ');
        const langDest = parts[parts.length - 1];
        const langSrc = parts[parts.length - 2];

        if (!texte || !langDest) {
            return ctx.reply('Usage : /trad Bonjour monde fr en\n' +
                'Texte, langue destination, langue source (optionnel).');
        }

        try {
            // Utilisation de l'API LibreTranslate gratuite
            const res = await fetch('https://libretranslate.de/api/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    q: texte,
                    source: langSrc || 'auto',
                    target: langDest
                })
            });
            const data = await res.json();
            if (data && data.translatedText) {
                await ctx.reply(
                    `🌐 <b>Traduction</b>\n` +
                    `➡️ <b>${langDest}</b> (de <b>${langSrc || 'auto'}</b>)\n\n` +
                    `<code>${escapeHtml(data.translatedText)}</code>`,
                    { parse_mode: 'HTML' }
                );
            } else {
                await ctx.reply('❌ Erreur de traduction. Réessaie plus tard.');
            }
        } catch (err) {
            console.error('Erreur trad:', err);
            await ctx.reply('❌ Erreur lors de la traduction.');
        }
    });
}