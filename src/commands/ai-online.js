import axios from 'axios';
import { escapeHtml } from '../utils/format.js';

/**
 * Module IA en ligne via Hugging Face Inference API.
 * Utilise un modèle gratuit (pas de clé requis pour les modèles publics).
 * Pour changer de modèle, modifie la ligne MODEL_ID ci-dessous.
 */

const MODEL_ID = 'google/flan-t5-small'; // modèle léger, gratuit, anglais/français
const HF_API = 'https://api-inference.huggingface.co/models';

export function registerAIONLINE(bot) {
    bot.command('chat', async (ctx) => {
        const prompt = ctx.match?.trim();
        if (!prompt) {
            return ctx.reply('Usage : /chat Quelle est la capitale de la France ?');
        }

        try {
            // Utilisation de l'API Hugging Face sans clé pour les modèles publics
            // (some models allow unauthenticated access, others may 403)
            const response = await axios.post(
                `${HF_API}/${MODEL_ID}`,
                { inputs: prompt },
                {
                    timeout: 8000,
                    // Certains endpoints publics n'ont pas besoin d'en-tête Authorization
                    // headers: { 'Authorization': `Bearer ${process.env.HF_TOKEN}` }
                }
            );

            // L'API renvoie généralement un tableau de textes générés
            const generated_text = Array.isArray(response.data)
                ? response.data[0]?.generated_text || String(response.data)
                : String(response.data);

            // Hugging Face peut renvoyer le prompt + réponse, on extrait juste la réponse
            const clean = generated_text.startsWith(prompt)
                ? generated_text.substring(prompt.length).trim()
                : generated_text.trim();

            // Limiter la longueur pour Telegram
            const truncated = clean.substring(0, 400) + (clean.length > 400 ? '…' : '');

            await ctx.reply(`💬 ${escapeHtml(truncated)}`, { parse_mode: 'HTML' });

        } catch (err) {
            console.error('Erreur IA HF:', err.message || err);

            // Message d'erreur utile selon le type
            if (err.code === 'ECONNREFUSED' || err.message.includes('connect')) {
                await ctx.reply('❌ Impossible de joindre le service IA. Vérifie ton réseau.');
            } else if (err.response && err.response.status === 403) {
                await ctx.reply(
                    '⚠️ Accès refusé au modèle IA. Cela arrive parfois avec les modèles gratuits.\n' +
                    'Essaie : /chat plus court, ou utilise /ai (règles locales).'
                );
            } else {
                await ctx.reply('❌ Erreur IA. Réessaie dans quelques instants.');
            }
        }
    });
}