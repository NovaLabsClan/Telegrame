import axios from 'axios';
import { FOOTBALL_API_KEY, GOOGLE_AI_KEY, OPENAI_API_KEY, YOUTUBE_API_KEY } from '../config.js';
import { IA } from '../ai.js';
import { escapeHtml } from '../utils/format.js';

const hasGenerativeAI = Boolean(GOOGLE_AI_KEY || OPENAI_API_KEY);

const NEWS_CATEGORIES = {
    general: 'À la une',
    business: 'Économie',
    entertainment: 'Divertissement',
    health: 'Santé',
    science: 'Science',
    sports: 'Sports',
    technology: 'Technologie',
};

const LEAGUES = {
    'premier league': 'PL',
    'la liga': 'PD',
    'serie a': 'SA',
    'bundesliga': 'BL1',
    'ligue 1': 'FL1',
    'champions league': 'CL',
    'europa league': 'EL',
    'world cup': 'WC',
    can: 'AFRICA_CUP_OF_NATIONS',
    'nations league': 'NATIONS_LEAGUE',
};

function decodeEntities(text) {
    return String(text || '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'");
}

function chunkText(text, limit = 3900) {
    const lines = text.split('\n');
    const chunks = [];
    let current = '';
    for (const line of lines) {
        if (current.length + line.length + 1 > limit) {
            if (current) chunks.push(current);
            current = line;
        } else {
            current += (current ? '\n' : '') + line;
        }
    }
    if (current) chunks.push(current);
    return chunks;
}

function predictMatch(homeRank, awayRank, homePts, awayPts, homeGoals, awayGoals) {
    let score = 0;
    if (homeRank && awayRank) score += (awayRank - homeRank) * 0.4;
    score += ((homePts || 0) - (awayPts || 0)) * 0.3;
    score += ((homeGoals || 0) - (awayGoals || 0)) * 0.3;
    if (score > 0.5) return 'Victoire probable de l\'équipe à domicile 🏠';
    if (score < -0.5) return 'Victoire probable de l\'équipe à l\'extérieur ✈️';
    return 'Match serré — nul probable 🤝';
}

export function registerContent(bot) {
    bot.command('news', async (ctx) => {
        const query = (ctx.match || '').trim();
        if (!query) {
            return ctx.reply(
                'Usage : /news <catégorie|mot-clé>\n\n' +
                'Catégories : ' + Object.keys(NEWS_CATEGORIES).join(', ') + '\n' +
                'Exemples : /news sports  |  /news Messi'
            );
        }
        const topic = NEWS_CATEGORIES[query.toLowerCase()];
        const search = topic || query;
        try {
            const res = await axios.get('https://news.google.com/rss/search', {
                params: { q: search, hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
                responseType: 'text',
                timeout: 10000,
            });
            const items = [...String(res.data).matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 5);
            if (!items.length) {
                return ctx.reply('❌ Aucune actualité trouvée.');
            }
            for (const [, item] of items) {
                const title = decodeEntities(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || 'Sans titre');
                const link = decodeEntities(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
                const date = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '';
                const text =
                    `📰 <b>${escapeHtml(title)}</b>\n` +
                    (date ? `🗓️ ${escapeHtml(date)}\n` : '') +
                    (link ? `🔗 <a href="${escapeHtml(link)}">Lire l'article</a>` : '');
                await ctx.reply(text, { parse_mode: 'HTML', disable_web_page_preview: true });
            }
        } catch (err) {
            console.error('Erreur /news:', err?.message || err);
            await ctx.reply('❌ Impossible de récupérer les actualités.');
        }
    });

    bot.command('video', async (ctx) => {
        const query = (ctx.match || '').trim();
        if (!query) {
            return ctx.reply('Usage : /video <nom de la vidéo>');
        }
        if (!YOUTUBE_API_KEY) {
            return ctx.reply('Recherche YouTube :', {
                reply_markup: {
                    inline_keyboard: [[{
                        text: '▶️ Rechercher sur YouTube',
                        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
                    }]],
                },
            });
        }
        const yt = 'https://www.googleapis.com/youtube/v3';
        try {
            const search = await axios.get(`${yt}/search`, {
                params: { part: 'snippet', type: 'video', maxResults: 1, q: query, key: YOUTUBE_API_KEY },
                timeout: 10000,
            });
            const item = search.data.items?.[0];
            if (!item) {
                return ctx.reply('❌ Aucune vidéo trouvée.');
            }
            const videoId = item.id.videoId;
            const title = decodeEntities(item.snippet.title);
            const stats = await axios.get(`${yt}/videos`, {
                params: { part: 'statistics', id: videoId, key: YOUTUBE_API_KEY },
                timeout: 10000,
            });
            const s = stats.data.items?.[0]?.statistics || {};

            let text =
                `▶️ <b>${escapeHtml(title)}</b> ✅\n` +
                `🔗 https://www.youtube.com/watch?v=${videoId}\n` +
                `👍 Likes : ${escapeHtml(s.likeCount || 'N/A')} | 👁️ Vues : ${escapeHtml(s.viewCount || 'N/A')}\n\n`;

            // Commentaires (équivalent de Commands/youtube.py: commentaries + analyse_comments)
            try {
                const commentsRes = await axios.get(`${yt}/commentThreads`, {
                    params: { part: 'snippet', videoId, textFormat: 'plainText', maxResults: 10, key: YOUTUBE_API_KEY },
                    timeout: 10000,
                });
                const comments = (commentsRes.data.items || []).map((c) => {
                    const snip = c.snippet?.topLevelComment?.snippet || {};
                    return { text: decodeEntities(snip.textDisplay || ''), likes: Number(snip.likeCount || 0) };
                });
                comments.sort((a, b) => b.likes - a.likes);
                if (comments.length) {
                    text += `💬 <b>Meilleur commentaire :</b> ${escapeHtml(comments[0].text)}\n`;
                    text += `(${comments.length} commentaires récupérés)\n\n`;
                    if (hasGenerativeAI && comments.length) {
                        const top = comments.slice(0, 5).map((c) => `- ${c.text} (${c.likes} likes)`).join('\n');
                        const analyse = await IA(
                            `Voici des commentaires YouTube :\n${top}\n` +
                            `En français : 1) la vidéo est-elle pertinente ? 2) pour quel public ? 3) note /10 ? 4) la recommandes-tu et pourquoi ?`
                        );
                        if (analyse) text += `🔮 <b>Analyse des commentaires :</b>\n${escapeHtml(analyse)}\n\n`;
                    }
                }
            } catch (err) {
                if (err.response?.status !== 403) console.warn('Commentaires YouTube indisponibles:', err?.message || err);
            }

            // Playlist associée (équivalent de search_video / info_playlist / analyse_playlist)
            try {
                const plRes = await axios.get(`${yt}/search`, {
                    params: { part: 'snippet', type: 'playlist', maxResults: 1, q: query, key: YOUTUBE_API_KEY },
                    timeout: 10000,
                });
                const pl = plRes.data.items?.[0];
                if (pl) {
                    const plId = pl.id.playlistId;
                    const plTitle = decodeEntities(pl.snippet.title);
                    text += `📂 <b>Playlist : ${escapeHtml(plTitle)}</b>\n`;
                    text += `🔗 https://www.youtube.com/playlist?list=${plId}\n`;
                    const itemsRes = await axios.get(`${yt}/playlistItems`, {
                        params: { part: 'snippet', playlistId: plId, maxResults: 20, key: YOUTUBE_API_KEY },
                        timeout: 10000,
                    });
                    const videos = (itemsRes.data.items || []).map((i) => decodeEntities(i.snippet?.title || ''));
                    text += `📺 ${itemsRes.data.pageInfo?.totalResults ?? videos.length} vidéos\n`;
                    if (hasGenerativeAI && videos.length) {
                        const analyse = await IA(
                            `Voici les titres des vidéos de la playlist "${plTitle}" :\n` +
                            videos.map((t) => `- ${t}`).join('\n') +
                            `\nEn français : résume le contenu, le public visé, donne une note /10 et dis si tu la recommandes.`
                        );
                        if (analyse) text += `🔮 <b>Analyse de la playlist :</b>\n${escapeHtml(analyse)}\n`;
                    }
                }
            } catch (err) {
                console.warn('Playlist YouTube indisponible:', err?.message || err);
            }

            for (const chunk of chunkText(text)) {
                await ctx.reply(chunk, { parse_mode: 'HTML', disable_web_page_preview: true });
            }
        } catch (err) {
            console.error('Erreur /video:', err?.response?.data?.error?.message || err?.message || err);
            await ctx.reply('❌ Erreur lors de la recherche YouTube.');
        }
    });

    bot.command('football', async (ctx) => {
        if (!FOOTBALL_API_KEY) {
            const ligues = Object.keys(LEAGUES).map((l) => `- ${l}`).join('\n');
            return ctx.reply(
                '⚽ Championnats disponibles :\n' + ligues + '\n\n' +
                '⚠️ La commande /football nécessite une clé <code>FOOTBALL_API_KEY</code> (football-data.org) dans .env.',
                { parse_mode: 'HTML' }
            );
        }
        const input = (ctx.match || '').trim();
        if (!input) {
            return ctx.reply('Usage : /football <championnat>\nExemple : /football premier league');
        }
        const leagueName = input.toLowerCase();
        const leagueId = LEAGUES[leagueName];
        if (!leagueId) {
            return ctx.reply('❌ Championnat inconnu. Tape /football sans argument pour voir la liste.');
        }
        const base = 'https://api.football-data.org/v4';
        const headers = { 'X-Auth-Token': FOOTBALL_API_KEY };
        const today = new Date().toISOString().slice(0, 10);
        const end = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
        try {
            const matches = await axios.get(`${base}/competitions/${leagueId}/matches`, {
                headers,
                params: { dateFrom: today, dateTo: end, status: 'LIVE,FINISHED,SCHEDULED' },
                timeout: 12000,
            });
            const list = matches.data.matches || [];
            if (!list.length) {
                return ctx.reply('Aucun match prévu ou joué pour cette période.');
            }
            let table = [];
            try {
                const standings = await axios.get(`${base}/competitions/${leagueId}/standings`, { headers, timeout: 12000 });
                table = standings.data.standings?.[0]?.table || [];
            } catch {
                // Classement optionnel pour les prédictions
            }
            let message = `📅 <b>Matchs — ${escapeHtml(leagueName)}</b>\n\n`;
            for (const m of list) {
                const home = m.homeTeam?.name || '?';
                const away = m.awayTeam?.name || '?';
                const date = (m.utcDate || '').slice(0, 10);
                const hs = m.score?.fullTime?.home;
                const as = m.score?.fullTime?.away;
                if (m.status === 'FINISHED' || m.status === 'AWARDED') {
                    message += `🏁 ${escapeHtml(home)} ${hs ?? '-'} - ${as ?? '-'} ${escapeHtml(away)} (${date})\n`;
                } else if (m.status === 'LIVE') {
                    message += `🔥 En direct : ${escapeHtml(home)} ${hs ?? 0} - ${as ?? 0} ${escapeHtml(away)}\n`;
                } else {
                    const ht = table.find((t) => t.team?.name === home);
                    const at = table.find((t) => t.team?.name === away);
                    const pred = predictMatch(ht?.position, at?.position, ht?.points, at?.points, ht?.goalsFor, at?.goalsFor);
                    message += `⚽ ${escapeHtml(home)} vs ${escapeHtml(away)} (${date})\n🔮 ${escapeHtml(pred)}\n`;
                }
                message += '\n';
            }
            for (const chunk of chunkText(message)) {
                await ctx.reply(chunk, { parse_mode: 'HTML' });
            }
        } catch (err) {
            console.error('Erreur /football:', err?.message || err);
            await ctx.reply('❌ Impossible de récupérer les matchs (vérifie FOOTBALL_API_KEY).');
        }
    });
}
