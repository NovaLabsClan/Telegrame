import { escapeHtml } from '../utils/format.js';

export function registerRand(bot) {
    bot.command('rand', async (ctx) => {
        const n = parseInt(ctx.match, 10);
        const max = n ? Math.max(n, 1) : 100;
        const min = parseInt(ctx.match?.split('/')[1] || '1', 10) || 1;
        if (min > max) {
            return ctx.reply('⚠️ Le minimum ne peut pas être supérieur au maximum.');
        }
        const result = Math.floor(Math.random() * (max - min + 1)) + min;
        await ctx.reply(`🎲 Résultat aléatoire entre <b>${min}</b> et <b>${max}</b> : <code>${result}</code>`, { parse_mode: 'HTML' });
    });
}