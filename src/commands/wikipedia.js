import { escapeHtml } from '../utils/format.js';

export function registerWikipedia(bot) {
    bot.command(['wikipedia', 'wiki'], async (ctx) => {
        const sujet = ctx.match?.trim();
        if (!sujet) {
            return ctx.reply('Usage : /wikipedia Intelligence artificielle');
        }
        try {
            // API Wikipedia (resumé en français)
            const res = await fetch(
                `https://fr.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&exintro=&explaintext=&titles=${encodeURIComponent(sujet)}&redirects`
            );
            const data = await res.json();
            const pages = data.query?.pages || {};
            const pageId = Object.keys(pages)[0];
            if (pageId === '-1') {
                return ctx.reply(`❌ Article introuvable : "${escapeHtml(sujet)}"`);
            }
            const page = pages[pageId];
            if (!page.extract) {
                return ctx.reply(`❌ Aucune donnée pour : "${escapeHtml(sujet)}"`);
            }
            await ctx.reply(
                `📚 <b>Wikipedia — ${escapeHtml(sujet)}</b>\n\n` +
                `${escapeHtml(page.extract.substring(0, 1000))}${page.extract.length > 1000 ? '...' : ''}`,
                { parse_mode: 'HTML' }
            );
        } catch (err) {
            console.error('Erreur Wikipedia:', err);
            await ctx.reply('❌ Erreur lors de la recherche Wikipedia.');
        }
    });
}