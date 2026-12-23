import db from '../db.js';
import { escapeHtml } from '../utils/format.js';

export function registerNotes(bot) {
    bot.command('note', async (ctx) => {
        const contenu = ctx.match?.trim();
        if (!contenu) {
            return ctx.reply('Usage : /note acheter du pain');
        }
        db.prepare('INSERT INTO notes (user_id, contenu) VALUES (?, ?)').run(
            ctx.from.id,
            contenu
        );
        await ctx.reply('✅ Note enregistrée !');
    });

    bot.command('notes', async (ctx) => {
        const rows = db
            .prepare('SELECT id, contenu FROM notes WHERE user_id = ? ORDER BY id DESC LIMIT 50')
            .all(ctx.from.id);

        if (rows.length === 0) {
            return ctx.reply('📭 Aucune note.');
        }

        let texte = '📝 <b>Tes notes :</b>\n\n';
        for (const row of rows) {
            texte += `<code>#${row.id}</code> — ${escapeHtml(row.contenu)}\n`;
        }
        await ctx.reply(texte, { parse_mode: 'HTML' });
    });

    bot.command('delnote', async (ctx) => {
        const id = parseInt(ctx.match, 10);
        if (!id) {
            return ctx.reply('Usage : /delnote 3');
        }
        const result = db
            .prepare('DELETE FROM notes WHERE id = ? AND user_id = ?')
            .run(id, ctx.from.id);

        if (result.changes > 0) {
            await ctx.reply(`🗑️ Note #${id} supprimée.`);
        } else {
            await ctx.reply('❌ Note introuvable.');
        }
    });
}
