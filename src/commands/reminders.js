import db from '../db.js';
import { escapeHtml } from '../utils/format.js';

const timers = new Map();

function parseDelay(input) {
    // formats: 10m, 2h, 30s, 1h30m, or just "10" (minutes)
    const trimmed = input.trim().toLowerCase();
    if (/^\d+$/.test(trimmed)) {
        const min = parseInt(trimmed, 10);
        return min > 0 ? min * 60 * 1000 : null;
    }
    const regex = /^(?:(\d+)\s*h)?(?:(\d+)\s*m)?(?:(\d+)\s*s)?$/i;
    const m = trimmed.match(regex);
    if (!m) return null;
    const h = parseInt(m[1] || '0', 10);
    const min = parseInt(m[2] || '0', 10);
    const s = parseInt(m[3] || '0', 10);
    const totalMs = ((h * 3600) + (min * 60) + s) * 1000;
    if (totalMs <= 0) return null;
    return totalMs;
}

function formatDelay(ms) {
    const totalSec = Math.round(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const parts = [];
    if (h) parts.push(`${h}h`);
    if (m) parts.push(`${m}m`);
    if (s || parts.length === 0) parts.push(`${s}s`);
    return parts.join('');
}

async function fireReminder(bot, row) {
    try {
        await bot.api.sendMessage(row.chat_id, `⏰ <b>Rappel :</b> ${escapeHtml(row.message)}`, { parse_mode: 'HTML' });
    } catch (err) {
        console.error('Erreur envoi rappel:', err?.description || err?.message || err);
    } finally {
        db.prepare('DELETE FROM reminders WHERE id = ?').run(row.id);
        timers.delete(row.id);
    }
}

export function scheduleReminder(bot, row) {
    const delay = new Date(row.remind_at).getTime() - Date.now();
    if (delay <= 0) {
        fireReminder(bot, row);
        return;
    }
    // setTimeout max is ~24.8 days; clamp
    const safeDelay = Math.min(delay, 2_147_483_647);
    const timer = setTimeout(() => fireReminder(bot, row), safeDelay);
    timers.set(row.id, timer);
}

export function loadPendingReminders(bot) {
    const rows = db.prepare('SELECT id, user_id, chat_id, message, remind_at FROM reminders ORDER BY remind_at ASC').all();
    for (const row of rows) {
        scheduleReminder(bot, row);
    }
    if (rows.length > 0) {
        console.log(`⏰ ${rows.length} rappel(s) en attente chargés.`);
    }
}

export function registerReminders(bot) {
    bot.command('rappel', async (ctx) => {
        const input = ctx.match?.trim();
        if (!input) {
            return ctx.reply('Usage : /rappel 10m acheter du pain\nFormats: 30s, 10m, 2h, 1h30m');
        }

        const parts = input.split(/\s+/);
        const timeToken = parts[0];
        const message = parts.slice(1).join(' ').trim();
        const delay = parseDelay(timeToken);

        if (!delay || !message) {
            return ctx.reply('❌ Format invalide.\nExemple : /rappel 10m appeler maman\nFormats: 30s, 10m, 2h, 1h30m');
        }
        if (delay < 5000) {
            return ctx.reply('⚠️ Le délai minimum est de 5 secondes.');
        }
        if (delay > 7 * 24 * 3600 * 1000) {
            return ctx.reply('⚠️ Le délai maximum est de 7 jours.');
        }

        const remindAt = new Date(Date.now() + delay).toISOString();
        const info = db.prepare(
            'INSERT INTO reminders (user_id, chat_id, message, remind_at) VALUES (?, ?, ?, ?)'
        ).run(ctx.from.id, ctx.chat.id, message, remindAt);

        const row = {
            id: info.lastInsertRowid,
            user_id: ctx.from.id,
            chat_id: ctx.chat.id,
            message,
            remind_at: remindAt,
        };
        scheduleReminder(bot, row);

        await ctx.reply(`✅ Rappel programmé dans <b>${formatDelay(delay)}</b>.\n📝 ${escapeHtml(message)}`, { parse_mode: 'HTML' });
    });

    bot.command('rappels', async (ctx) => {
        const rows = db.prepare(
            'SELECT id, message, remind_at FROM reminders WHERE user_id = ? ORDER BY remind_at ASC LIMIT 20'
        ).all(ctx.from.id);

        if (rows.length === 0) return ctx.reply('📭 Aucun rappel en attente.');

        let text = '⏰ <b>Tes rappels :</b>\n\n';
        for (const row of rows) {
            const when = new Date(row.remind_at).toLocaleString('fr-FR');
            text += `<code>#${row.id}</code> — ${when}\n${escapeHtml(row.message)}\n\n`;
        }
        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    bot.command('delrappel', async (ctx) => {
        const id = parseInt(ctx.match, 10);
        if (!id) return ctx.reply('Usage : /delrappel 3');
        const result = db.prepare('DELETE FROM reminders WHERE id = ? AND user_id = ?').run(id, ctx.from.id);
        if (result.changes > 0) {
            const timer = timers.get(id);
            if (timer) clearTimeout(timer);
            timers.delete(id);
            await ctx.reply(`🗑️ Rappel #${id} supprimé.`);
        } else {
            await ctx.reply('❌ Rappel introuvable.');
        }
    });
}
