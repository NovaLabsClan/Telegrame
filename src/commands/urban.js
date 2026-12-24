import { escapeHtml } from '../utils/format.js';

export function registerUrban(bot) {
    bot.command('urban', async (ctx) => {
        const mot = ctx.match?.trim();
        if (!mot) {
            return ctx.reply('Usage : /urban cringe');
        }
        try {
            const res = await fetch(`https://urbanapi.com/api/v4/define?term=${encodeURIComponent(mot)}`);
            const data = await res.json();
            if (!data.list || data.list.length === 0) {
                return ctx.reply(`❌ Aucun résultat pour : "${escapeHtml(mot)}"`);
            }
            const entry = data.list[0];
            const definition = escapeHtml(entry.definition.replace(/\[.*?\]\([^)]+\)/g, '').trim()).substring(0, 500);
            const example = escapeHtml(entry.example || '').substring(0, 300);
            await ctx.reply(
                `🏙️ <b>Urban Dictionary — ${escapeHtml(mot)}</b>\n\n` +
                `📝 Définition : ${definition}\n\n` +
                example ? `💡 Exemple : ${example}` : '',
                { parse_mode: 'HTML' }
            );
        } catch (err) {
            console.error('Erreur urban:', err);
            await ctx.reply('❌ Erreur lors de la recherche Urban Dictionary.');
        }
    });
}