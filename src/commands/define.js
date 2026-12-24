import { escapeHtml } from '../utils/format.js';

export function registerDefine(bot) {
    bot.command('define', async (ctx) => {
        const mot = ctx.match?.trim();
        if (!mot) {
            return ctx.reply('Usage : /define ordinateur');
        }
        try {
            // Utilisation de l'API gratuite d'assemblage de mots
            const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(mot)}`);
            const data = await res.json();
            if (res.ok && data?.length) {
                const entry = data[0];
                const meanings = entry.meanings.map(m => {
                    const partOfSpeech = m.partOfSpeech;
                    const defs = m.definitions.map(d => d.definition).join(', ');
                    return `<i>${partOfSpeech}</i>: ${defs}`;
                });
                await ctx.reply(
                    `📖 <b>Définition de "${escapeHtml(mot)}"</b>\n\n` +
                    meanings.join('\n'),
                    { parse_mode: 'HTML' }
                );
            } else {
                await ctx.reply(`❌ Mot introuvable : "${escapeHtml(mot)}".`.concat('\n\nUsage : /define mot'));
            }
        } catch (err) {
            console.error('Erreur define:', err);
            await ctx.reply('❌ Erreur lors de la recherche de la définition.');
        }
    });
}