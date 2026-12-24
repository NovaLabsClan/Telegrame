import qrcode from 'qrcode';
import { escapeHtml } from '../utils/format.js';

export function registerQR(bot) {
    bot.command('qr', async (ctx) => {
        const text = ctx.match?.trim();
        if (!text) {
            return ctx.reply('Usage : /qr texte_ou_url');
        }

        try {
            const qrDataUrl = await qrcode.toDataURL(text);
            await ctx.replyWithPhoto({
                source: qrDataUrl,
                caption: `📱 QR code pour : ${escapeHtml(text)}`,
                parse_mode: 'HTML'
            });
        } catch (err) {
            console.error('Erreur génération QR code:', err);
            await ctx.reply('❌ Erreur lors de la génération du QR code. Réessaie.');
        }
    });
}