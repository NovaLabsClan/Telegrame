import db from '../db.js';
import { escapeHtml } from '../utils/format.js';
import { isAdmin } from '../utils/admin.js';

const upsert = db.prepare(`
    INSERT INTO users (user_id, first_name, last_name, full_name, username)
    VALUES (@user_id, @first_name, @last_name, @full_name, @username)
    ON CONFLICT(user_id) DO UPDATE SET
        first_name = excluded.first_name,
        last_name = excluded.last_name,
        full_name = excluded.full_name,
        username = excluded.username,
        updated_at = CURRENT_TIMESTAMP
`);

/** Enregistre/met à jour l'utilisateur dans la base (appelé par un middleware). */
export function trackUser(ctx) {
    const u = ctx.from;
    if (!u || u.is_bot) return;
    const first = u.first_name || '';
    const last = u.last_name || '';
    upsert.run({
        user_id: u.id,
        first_name: first,
        last_name: last,
        full_name: [first, last].filter(Boolean).join(' '),
        username: u.username || '',
    });
}

/** Diffusion de "🤖 Le bot est en ligne ✅" à tous les utilisateurs (send_online de Python).
 *  Limitée à une fois par 24 h pour éviter le spam à chaque redémarrage.
 */
export async function sendOnline(bot, { force = false } = {}) {
    const key = 'online_broadcast_at';
    const last = db.prepare('SELECT value FROM bot_meta WHERE key = ?').get(key);
    const now = Date.now();
    if (!force && last && now - Number(last.value) < 24 * 3600 * 1000) {
        return;
    }
    const ids = db.prepare('SELECT user_id FROM users').all().map((r) => r.user_id);
    let sent = 0;
    let failed = 0;
    for (const id of ids) {
        try {
            await bot.api.sendMessage(id, '🤖 Le bot est en ligne ✅');
            sent++;
        } catch {
            failed++;
        }
        await new Promise((r) => setTimeout(r, 35));
    }
    db.prepare(
        'INSERT INTO bot_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, String(now));
    console.log(`📢 Diffusion « en ligne » : ${sent} envoyé(s), ${failed} échec(s).`);
}

function findUser(query) {
    const q = String(query).trim().replace(/^@/, '').toLowerCase();
    if (!q) return null;
    const rows = db.prepare('SELECT * FROM users').all();
    return rows.find((u) => {
        const fields = [u.username, u.first_name, u.last_name, u.full_name, String(u.user_id)]
            .filter(Boolean)
            .map((v) => v.toLowerCase());
        return fields.includes(q);
    }) || null;
}

export function registerMessaging(bot) {
    bot.command('getid', async (ctx) => {
        await ctx.reply(`🆔 Ton chat_id est : <code>${ctx.chat?.id ?? 'N/A'}</code>`, { parse_mode: 'HTML' });
    });

    bot.command('listusers', async (ctx) => {
        const rows = db.prepare('SELECT * FROM users ORDER BY updated_at DESC LIMIT 50').all();
        if (!rows.length) {
            return ctx.reply('❌ Aucun utilisateur enregistré.');
        }
        let text = `📋 Utilisateurs enregistrés (${rows.length}) :\n\n`;
        for (const u of rows) {
            const uname = u.username ? `@${escapeHtml(u.username)}` : '❌ (pas de username)';
            text += `👤 ${escapeHtml(u.full_name || u.first_name || 'Inconnu')} | ID : <code>${u.user_id}</code> | ${uname}\n`;
        }
        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    bot.command('send', async (ctx) => {
        const input = (ctx.match || '').trim();
        const parts = input.split(/\s+/);
        if (parts.length < 2) {
            return ctx.reply('❌ Utilisation : /send <Nom|@username|ID> <message>');
        }
        const target = findUser(parts[0]);
        if (!target) {
            return ctx.reply(`❌ Utilisateur « ${escapeHtml(parts[0])} » introuvable.`);
        }
        const texte = parts.slice(1).join(' ');
        const sender = ctx.from?.first_name || 'Quelqu\'un';
        try {
            await bot.api.sendMessage(target.user_id, `📩 Message de ${sender} :\n\n${texte}`);
            await ctx.reply(`✅ Message envoyé à ${escapeHtml(target.full_name || parts[0])}.`);
        } catch (err) {
            console.error('Erreur /send:', err?.description || err?.message || err);
            await ctx.reply('⚠️ Impossible d\'envoyer le message (utilisateur bloqué ou introuvable).');
        }
    });

    bot.command('msg', async (ctx) => {
        const parts = (ctx.match || '').trim().split(/\s+/);
        const chatId = Number(parts[0]);
        if (!Number.isInteger(chatId) || parts.length < 2) {
            return ctx.reply('❌ Utilisation : /msg <chat_id> <texte>');
        }
        const texte = parts.slice(1).join(' ');
        const sender = ctx.from?.first_name || 'Quelqu\'un';
        try {
            await bot.api.sendMessage(chatId, `📩 Message de ${sender} :\n\n${texte}`);
            await ctx.reply('✅ Message envoyé avec succès !');
        } catch (err) {
            console.error('Erreur /msg:', err?.description || err?.message || err);
            await ctx.reply('❌ Impossible d\'envoyer à ce chat_id.');
        }
    });

    const sendAllHandler = async (ctx) => {
        if (!isAdmin(ctx.from?.id)) {
            return ctx.reply('⛔ Commande réservée aux admins.');
        }
        const message = (ctx.match || '').trim();
        if (!message) {
            return ctx.reply('Usage : /sendall <message>');
        }
        const ids = db.prepare('SELECT user_id FROM users').all().map((r) => r.user_id);
        let sent = 0;
        let failed = 0;
        await ctx.reply(`📢 Diffusion en cours vers ${ids.length} utilisateur(s)...`);
        for (const id of ids) {
            try {
                await bot.api.sendMessage(id, message);
                sent++;
            } catch {
                failed++;
            }
            // petit délai pour éviter les limites Telegram
            await new Promise((r) => setTimeout(r, 35));
        }
        await ctx.reply(`📢 Diffusion terminée : ${sent} envoyé(s), ${failed} échec(s).`);
    };
    bot.command(['sendall', 'broadcast'], sendAllHandler);

    bot.command('clear', async (ctx) => {
        if (ctx.chat?.type === 'private') {
            const emptyBlock = '\u200E\n\n'.repeat(100);
            return ctx.reply('🧹 Nettoyage de ta messagerie en cours...\n\n' + emptyBlock + '\n\n✅ Messagerie nettoyée');
        }
        if (!isAdmin(ctx.from?.id)) {
            return ctx.reply('⛔ Permission refusée : commande réservée aux admins en groupe.');
        }
        const n = Math.min(Math.max(parseInt(ctx.match, 10) || 10, 1), 50);
        const lastId = ctx.message?.message_id;
        let deleted = 0;
        for (let id = lastId - 1; id >= lastId - n; id--) {
            try {
                await bot.api.deleteMessage(ctx.chat.id, id);
                deleted++;
            } catch {
                // message absent, trop ancien ou bot sans permission
            }
        }
        if (deleted === 0) {
            return ctx.reply('❌ Impossible de supprimer (le bot doit être admin avec droit de suppression).');
        }
        const msg = await ctx.reply(`✅ ${deleted} message(s) supprimé(s).`);
        // Autodestruction du message de confirmation après 5s
        setTimeout(() => {
            bot.api.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {});
        }, 5000);
    });
}
