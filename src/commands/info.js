import { BOT_NAME } from '../config.js';
import { escapeHtml } from '../utils/format.js';
import db from '../db.js';
import { isAdmin } from '../utils/admin.js';

export function registerInfo(bot) {
    bot.command('info', async (ctx) => {
        const u = ctx.from;
        const nom = escapeHtml(u?.first_name || 'Inconnu');
        const username = u?.username ? `@${escapeHtml(u.username)}` : 'aucun';
        await ctx.reply(
            `👤 <b>${nom}</b>\n` +
            `🔹 Username : ${username}\n` +
            `🆔 User ID : <code>${u?.id ?? 'N/A'}</code>\n` +
            `💬 Chat ID : <code>${ctx.chat?.id ?? 'N/A'}</code>\n` +
            `🌍 Langue : ${escapeHtml(u?.language_code || 'inconnue')}\n` +
            `🤖 Bot : ${escapeHtml(BOT_NAME)}`,
            { parse_mode: 'HTML' }
        );
    });

    bot.command('heure', async (ctx) => {
        const now = new Date();
        await ctx.reply(`🕐 ${now.toLocaleTimeString('fr-FR')}`);
    });

    bot.command('date', async (ctx) => {
        const now = new Date();
        await ctx.reply(`📅 ${now.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`);
    });

    bot.command('id', async (ctx) => {
        await ctx.reply(`🆔 Ton ID : <code>${ctx.from?.id ?? 'N/A'}</code>\n💬 Chat ID : <code>${ctx.chat?.id ?? 'N/A'}</code>`, { parse_mode: 'HTML' });
    });

    bot.command('stats', async (ctx) => {
        if (!isAdmin(ctx.from?.id)) {
            return ctx.reply('⛔ Commande réservée aux admins.');
        }
        const notes = db.prepare('SELECT COUNT(*) as c FROM notes').get().c;
        const reminders = db.prepare('SELECT COUNT(*) as c FROM reminders').get().c;
        const uptimeSec = Math.floor(process.uptime());
        const h = Math.floor(uptimeSec / 3600);
        const m = Math.floor((uptimeSec % 3600) / 60);
        const s = uptimeSec % 60;
        await ctx.reply(
            `📊 <b>Stats bot</b>\n` +
            `⏱️ Uptime : ${h}h ${m}m ${s}s\n` +
            `📝 Notes : ${notes}\n` +
            `⏰ Rappels en attente : ${reminders}`,
            { parse_mode: 'HTML' }
        );
    });
}
