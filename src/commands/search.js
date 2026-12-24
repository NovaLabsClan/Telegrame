import axios from 'axios';
import { escapeHtml } from '../utils/format.js';

const DUCKDUCKGO_API = 'https://api.duckduckgo.com/';

export function registerSearch(bot) {
    bot.command('search', async (ctx) => {
        const query = ctx.match?.trim();
        if (!query) {
            return ctx.reply('Usage : /search <sujet>');
        }

        try {
            const response = await axios.get(DUCKDUCKGO_API, {
                params: {
                    q: query,
                    format: 'json',
                    no_redirect: 1,
                    no_html: 1,
                },
                timeout: 8000,
            });

            const data = response.data;

            // Vérifier s'il y a une réponse directe (answer)
            let text = '';
            if (data.Abstract) {
                text = `🔍 <b>Sujet :</b> ${escapeHtml(query)}\n\n`;
                text += `${escapeHtml(data.Abstract)}\n`;
            } else if (data.Redirect) {
                text = `🔍 <b>Redirection :</b> ${escapeHtml(data.Redirect)}\n\n`;
                text += `❓ Aucun résultat direct. Essaye une autre recherche.`;
            } else if (data.RelatedTopics && data.RelatedTopics.length > 0) {
                // Afficher le premier sujet lié
                const topic = data.RelatedTopics[0];
                if (topic.url) {
                    text = `🔍 <b>Sujet :</b> ${escapeHtml(query)}\n\n`;
                    text += `🔗 <a href="${escapeHtml(topic.url)}">Voir plus sur ${escapeHtml(topic.title || 'sujet')}</a>\n`;
                }
            } else {
                text = `❌ Aucun résultat trouvé pour : "${escapeHtml(query)}"`;
            }

            // Ajouter le lien source si disponible
            if (data.AbstractURL) {
                text += `\n🔗 <a href="${escapeHtml(data.AbstractURL)}">Lire la suite sur DuckDuckGo</a>`;
            }

            await ctx.reply(text, {
                parse_mode: 'HTML',
                disable_web_page_preview: false
            });

        } catch (err) {
            console.error('Erreur search:', err.message || err);
            await ctx.reply('❌ Erreur lors de la recherche. Réessaie plus tard.');
        }
    });
}