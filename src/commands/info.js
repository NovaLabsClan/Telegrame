import { BOT_NAME } from '../config.js';
import { escapeHtml } from '../utils/format.js';
import db from '../db.js';
import { isAdmin } from '../utils/admin.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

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

    bot.command(['id', 'whoami'], async (ctx) => {
        const u = ctx.from;
        const chat = ctx.chat;
        await ctx.reply(
            `🆔 <b>Identité</b>\n` +
            `👤 User ID : <code>${u?.id ?? 'N/A'}</code>\n` +
            `💬 Chat ID : <code>${chat?.id ?? 'N/A'}</code>\n` +
            `📌 Type de chat : <code>${escapeHtml(chat?.type || 'N/A')}</code>\n` +
            `👑 Admin bot : <b>${isAdmin(u?.id) ? 'oui' : 'non'}</b>`,
            { parse_mode: 'HTML' }
        );
    });

    bot.command('uptime', async (ctx) => {
        const uptimeSec = Math.floor(process.uptime());
        const d = Math.floor(uptimeSec / 86400);
        const h = Math.floor((uptimeSec % 86400) / 3600);
        const m = Math.floor((uptimeSec % 3600) / 60);
        const s = uptimeSec % 60;
        const parts = [];
        if (d) parts.push(`${d}j`);
        parts.push(`${h}h`, `${m}m`, `${s}s`);
        await ctx.reply(`⏱️ Uptime : <b>${parts.join(' ')}</b>`, { parse_mode: 'HTML' });
    });

    bot.command('version', async (ctx) => {
        await ctx.reply(
            `🤖 <b>${escapeHtml(BOT_NAME)}</b>\n` +
            `📦 Version : <code>2.0.0</code>\n` +
            `🟢 Node.js : <code>${process.version}</code>`,
            { parse_mode: 'HTML' }
        );
    });

    bot.command('stats', async (ctx) => {
        if (!isAdmin(ctx.from?.id)) {
            return ctx.reply('⛔ Commande réservée aux admins.');
        }
        const notes = db.prepare('SELECT COUNT(*) as c FROM notes').get().c;
        const reminders = db.prepare('SELECT COUNT(*) as c FROM reminders').get().c;
        const users = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
        const meteo = db.prepare('SELECT COUNT(*) as c FROM meteo_history').get().c;
        const uptimeSec = Math.floor(process.uptime());
        const h = Math.floor(uptimeSec / 3600);
        const m = Math.floor((uptimeSec % 3600) / 60);
        const s = uptimeSec % 60;
        const mem = Math.round(process.memoryUsage().rss / 1024 / 1024);
        await ctx.reply(
            `📊 <b>Stats bot</b>\n` +
            `⏱️ Uptime : ${h}h ${m}m ${s}s\n` +
            `💾 RAM : ${mem} MB\n` +
            `👥 Utilisateurs : ${users}\n` +
            `📝 Notes : ${notes}\n` +
            `⏰ Rappels en attente : ${reminders}\n` +
            `🌦️ Consultations météo : ${meteo}`,
            { parse_mode: 'HTML' }
        );
    });

    bot.command('backup', async (ctx) => {
        if (!isAdmin(ctx.from?.id)) {
            return ctx.reply('⛔ Commande réservée aux admins.');
        }
        try {
            const { stdout } = await execFileAsync('bash', ['scripts/backup-db.sh'], {
                cwd: process.cwd(),
                timeout: 30000,
            });
            const out = (stdout || '').trim().slice(-1000) || 'Sauvegarde terminée.';
            await ctx.reply(`✅ <b>Backup</b>\n<pre>${escapeHtml(out)}</pre>`, { parse_mode: 'HTML' });
        } catch (err) {
            await ctx.reply(`❌ Backup échoué : ${escapeHtml(err?.message || String(err)).slice(0, 500)}`);
        }
    });
}
