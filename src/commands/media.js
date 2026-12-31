import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { BOT_TOKEN } from '../config.js';
import { escapeHtml } from '../utils/format.js';

const execFileAsync = promisify(execFile);
const MAX_STICKER_SIZE = 512;

/** Redimensionne une image JPEG/PNG en PNG <= 512x512 pour en faire un sticker. */
export function toStickerPng(buffer) {
    let src;
    // Détection par signature (les photos Telegram sont en JPEG)
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
        src = jpeg.decode(buffer, { useTArray: true, formatAsRGBA: true });
    } else if (buffer[0] === 0x89 && buffer.toString('ascii', 1, 4) === 'PNG') {
        src = PNG.sync.read(buffer);
    } else {
        throw new Error('Format d\'image non supporté (JPEG ou PNG attendu).');
    }

    const scale = Math.min(1, MAX_STICKER_SIZE / Math.max(src.width, src.height));
    const width = Math.max(1, Math.round(src.width * scale));
    const height = Math.max(1, Math.round(src.height * scale));
    const out = new PNG({ width, height });

    // Échantillonnage au plus proche (simple et sans dépendance native)
    for (let y = 0; y < height; y++) {
        const sy = Math.min(src.height - 1, Math.floor(y / scale));
        for (let x = 0; x < width; x++) {
            const sx = Math.min(src.width - 1, Math.floor(x / scale));
            const si = (sy * src.width + sx) * 4;
            const di = (y * width + x) * 4;
            out.data[di] = src.data[si];
            out.data[di + 1] = src.data[si + 1];
            out.data[di + 2] = src.data[si + 2];
            out.data[di + 3] = src.data[si + 3] ?? 255;
        }
    }
    return PNG.sync.write(out);
}

export function registerMedia(bot) {
    bot.command('pp', async (ctx) => {
        const targetId = ctx.message?.reply_to_message?.from?.id || ctx.from?.id;
        if (!targetId) return;
        try {
            const photos = await ctx.api.getUserProfilePhotos(targetId, { limit: 1 });
            if (!photos.total_count || !photos.photos?.[0]?.length) {
                return ctx.reply('❌ Cet utilisateur n\'a pas de photo de profil.');
            }
            const fileId = photos.photos[0].at(-1).file_id;
            await ctx.replyWithPhoto(fileId, { caption: '📸 Photo de profil récupérée ✅' });
        } catch (err) {
            console.error('Erreur /pp:', err?.description || err?.message || err);
            await ctx.reply('❌ Impossible de récupérer cette photo de profil.');
        }
    });

    bot.command('sticker', async (ctx) => {
        const photo = ctx.message?.reply_to_message?.photo;
        if (!photo?.length) {
            return ctx.reply('❌ Réponds à une photo avec /sticker.');
        }
        try {
            const file = await ctx.api.getFile(photo.at(-1).file_id);
            const url = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Téléchargement HTTP ${res.status}`);
            const png = toStickerPng(Buffer.from(await res.arrayBuffer()));
            await ctx.replyWithSticker({ source: png, filename: 'sticker.png' });
        } catch (err) {
            console.error('Erreur /sticker:', err?.message || err);
            await ctx.reply(`❌ Impossible de créer le sticker : ${escapeHtml(err.message || 'erreur inconnue')}`);
        }
    });

    bot.command('play', async (ctx) => {
        const query = (ctx.match || '').trim();
        if (!query) {
            return ctx.reply('Usage : /play <nom de la musique>');
        }
        try {
            await execFileAsync('yt-dlp', ['--version']);
        } catch {
            return ctx.reply('⚠️ Le téléchargement audio nécessite `yt-dlp` installé sur le serveur.');
        }

        const tmpdir = await fs.mkdtemp(path.join(os.tmpdir(), 'gmb-music-'));
        try {
            await ctx.reply(`🎼 Recherche de « ${escapeHtml(query)} »...`, { parse_mode: 'HTML' });
            await execFileAsync('yt-dlp', [
                '--extract-audio',
                '--audio-format', 'mp3',
                '--audio-quality', '192K',
                '-o', path.join(tmpdir, '%(title).50s.%(ext)s'),
                `ytsearch1:${query}`,
            ], { timeout: 120000 });

            const files = (await fs.readdir(tmpdir)).filter((f) => f.endsWith('.mp3'));
            if (!files.length) {
                return ctx.reply('❌ Aucune musique trouvée.');
            }
            const filepath = path.join(tmpdir, files[0]);
            const audio = await fs.readFile(filepath);
            await ctx.replyWithAudio({ source: audio, filename: files[0] }, { caption: '🎵 Voici ta musique !' });
        } catch (err) {
            console.error('Erreur /play:', err?.message || err);
            await ctx.reply('❌ Impossible de télécharger cette musique.');
        } finally {
            await fs.rm(tmpdir, { recursive: true, force: true }).catch(() => {});
        }
    });
}
