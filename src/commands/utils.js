import crypto from 'crypto';
import { escapeHtml } from '../utils/format.js';

// Calcul sécurisé (regex stricte)
function safeEval(expr) {
    if (!/^[\d+\-*/().\s]+$/.test(expr)) {
        throw new Error('Expression invalide');
    }
    // eslint-disable-next-line no-new-func
    return Function('"use strict"; return (' + expr + ')')();
}

export function registerUtils(bot) {
    bot.command('calc', async (ctx) => {
        const expr = ctx.match?.trim().replace(',', '.');
        if (!expr) {
            return ctx.reply('Usage : /calc 2+3*4');
        }
        try {
            const result = safeEval(expr);
            if (!Number.isFinite(result)) {
                return ctx.reply('❌ Résultat invalide (division par zéro ?).');
            }
            await ctx.reply(`🧮 <code>${escapeHtml(expr)}</code> = <b>${result}</b>`, { parse_mode: 'HTML' });
        } catch {
            await ctx.reply('❌ Expression invalide. Exemple : /calc 2+3*4');
        }
    });

    bot.command('de', async (ctx) => {
        const n = parseInt(ctx.match, 10) || 6;
        if (n < 2 || n > 1000) {
            return ctx.reply('⚠️ Choisis un dé entre 2 et 1000 faces.');
        }
        const result = Math.floor(Math.random() * n) + 1;
        await ctx.reply(`🎲 Résultat (1-${n}) : <b>${result}</b>`, { parse_mode: 'HTML' });
    });

    bot.command('pileface', async (ctx) => {
        await ctx.reply(Math.random() < 0.5 ? '🪙 Pile' : '🪙 Face');
    });

    bot.command('uuid', async (ctx) => {
        await ctx.reply(`🆔 <code>${crypto.randomUUID()}</code>`, { parse_mode: 'HTML' });
    });

    bot.command('mdp', async (ctx) => {
        const len = parseInt(ctx.match, 10) || 16;
        if (len < 6 || len > 64) {
            return ctx.reply('⚠️ Longueur entre 6 et 64.');
        }
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*';
        let pwd = '';
        for (let i = 0; i < len; i++) {
            pwd += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        await ctx.reply(`🔐 Mot de passe :\n<code>${escapeHtml(pwd)}</code>`, { parse_mode: 'HTML' });
    });

    bot.command('ping', async (ctx) => {
        const start = Date.now();
        const msg = await ctx.reply('🏓 Pong...');
        const ms = Date.now() - start;
        try {
            await ctx.api.editMessageText(msg.chat.id, msg.message_id, `🏓 Pong ! Je suis en ligne ✅ (${ms} ms)`);
        } catch {
            // ignore edit errors
        }
    });
}
