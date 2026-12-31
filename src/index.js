import { Bot } from 'grammy';
import dns from 'node:dns';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOT_TOKEN, BOT_NAME, BROADCAST_ONLINE, GROUP_FREE_CHAT } from './config.js';
import { IA } from './ai.js';

// Workaround for environments where IPv6 is broken/unreachable and Node's
// autoSelectFamily causes Telegram API connections to time out.
if (typeof net.setDefaultAutoSelectFamily === 'function') {
    net.setDefaultAutoSelectFamily(false);
}
if (typeof dns.setDefaultResultOrder === 'function') {
    dns.setDefaultResultOrder('ipv4first');
}
import { registerStart } from './commands/start.js';
import { registerInfo } from './commands/info.js';
import { registerUtils } from './commands/utils.js';
import { registerWeather } from './commands/weather.js';
import { registerSearch } from './commands/search.js';
import { registerAIONLINE } from './commands/ai-online.js';
import { registerNotes } from './commands/notes.js';
import { registerReminders, loadPendingReminders } from './commands/reminders.js';
import { registerQR } from './commands/qr.js';
import { registerRand } from './commands/rand.js';
import { registerDefine } from './commands/define.js';
import { registerTrad } from './commands/trad.js';
import { registerWikipedia } from './commands/wikipedia.js';
import { registerUrban } from './commands/urban.js';
import { registerConvert } from './commands/convert.js';
import { registerMath } from './commands/math.js';
import { registerMessaging, trackUser, sendOnline } from './commands/messaging.js';
import { registerGames } from './commands/games.js';
import { registerMisc, getLocalTime } from './commands/misc.js';
import { registerMedia } from './commands/media.js';
import { registerContent } from './commands/content.js';
import { getHelpText } from './commands/start.js';
import { startUptime } from './uptime.js';

console.log(`🚀 Démarrage de ${BOT_NAME}...`);

export const bot = new Bot(BOT_TOKEN);
export function setBotUsername(username) { botUsername = username || ''; }
let botUsername = '';

// Anti-spam simple (cooldown par utilisateur)
const lastSeen = new Map();
bot.use(async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) return next();
    const now = Date.now();
    const prev = lastSeen.get(userId) || 0;
    if (now - prev < 300) return; // ignore les messages trop rapprochés
    lastSeen.set(userId, now);
    // nettoyage occasionnel
    if (lastSeen.size > 5000) {
        for (const [id, ts] of lastSeen) {
            if (now - ts > 60000) lastSeen.delete(id);
        }
    }
    trackUser(ctx);
    return next();
});

registerStart(bot);
registerInfo(bot);
registerUtils(bot);
registerWeather(bot);
registerSearch(bot);
registerNotes(bot);
registerReminders(bot);
registerAIONLINE(bot);
registerQR(bot);
registerRand(bot);
registerDefine(bot);
registerTrad(bot);
registerWikipedia(bot);
registerUrban(bot);
registerConvert(bot);
registerMath(bot);
registerMessaging(bot);
registerGames(bot);
registerMisc(bot);
registerMedia(bot);
registerContent(bot);

function registerAI(bot) {
    const handler = async (ctx) => {
        const question = ctx.match?.trim();
        if (!question) {
            return ctx.reply('Usage : /ask <ta question>');
        }
        await ctx.api.sendChatAction(ctx.chat.id, 'typing').catch(() => {});
        const reponse = await IA(question);
        if (reponse) {
            return ctx.reply(`🤖 ${reponse}`.slice(0, 4000));
        }
        return ctx.reply('❓ Je ne sais pas répondre à ça pour l\'instant. Essaie /help pour voir mes commandes.');
    };
    bot.command('ai', handler);
    bot.command('ask', handler);
}
registerAI(bot);

// Réponse par défaut : d'abord essayer l'IA, puis message classique
bot.on('message:text', async (ctx) => {
    const raw = ctx.message.text || '';
    if (raw.startsWith('/')) return; // laissés aux commandes

    const mention = botUsername ? `@${botUsername}` : '';
    const isMentioned = mention && raw.toLowerCase().includes(mention.toLowerCase());
    const isReplyToBot = ctx.message?.reply_to_message?.from?.id === bot.botInfo?.id;
    const isPrivate = ctx.chat?.type === 'private';

    // En groupe : répond si on mentionne le bot, si on répond à un de ses messages,
    // ou si GROUP_FREE_CHAT=1 (discussion libre). Évite le spam dans les groupes.
    if (!isPrivate && !isMentioned && !isReplyToBot && !GROUP_FREE_CHAT) return;

    const text = isMentioned ? raw.replace(new RegExp(mention, 'gi'), '').trim() : raw;
    if (!text) return;

    // "quelle heure à Paris ?" / "heure en Douala" (équivalent de auto_reply.py)
    const timeMatch = text.match(/\bheure\s+(?:à|a|en|au)\s+(.+?)[?!.]*$/i);
    if (timeMatch) {
        const ville = timeMatch[1].trim();
        try {
            const result = await getLocalTime(ville);
            if (result) return ctx.reply(result.text, { parse_mode: 'HTML' });
        } catch {
            // ville introuvable : on laisse l'IA répondre
        }
    } else if (/\bheure\b/i.test(text)) {
        // Comportement hérité: "heure" sans ville -> heure serveur (comme Bot-Telegram-main)
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        const ss = String(now.getSeconds()).padStart(2, '0');
        return ctx.reply(`⏰ Il est actuellement ${hh}:${mm}:${ss}`);
    }

    if (isMentioned && /\b(aide|help)\b/i.test(text)) {
        return ctx.reply(getHelpText(BOT_NAME), { parse_mode: 'HTML' });
    }

    await ctx.api.sendChatAction(ctx.chat.id, 'typing').catch(() => {});
    try {
        const iaResponse = await IA(text);
        if (iaResponse) {
            return ctx.reply(`💡 ${iaResponse}`.slice(0, 4000));
        }
    } catch (err) {
        console.error('Erreur IA:', err?.message || err);
    }

    // Fallback : réponse par défaut si IA ne comprend pas
    return ctx.reply(
        "👋 Je t'ai bien lu !\n" +
        "Pose-moi une question ou essaie /help pour voir mes commandes."
    );
});

// Journalisation des messages de canal (équivalent de handle_channel_message)
bot.on('channel_post', async (ctx) => {
    console.log(`📢 Message reçu du canal ${ctx.channelPost?.chat?.id}`);
});

bot.catch((err) => {
    const ctx = err.ctx;
    console.error('❌ Erreur bot pendant la mise à jour:', ctx?.update?.update_id);
    console.error(err.error?.description || err.error || err.message || err);
});

async function main() {
    startUptime();

    // Vérifie le token et la connexion avant de lancer le polling
    const me = await bot.api.getMe();
    setBotUsername(me.username);
    console.log(`✅ Connecté en tant que @${me.username} (${me.id})`);

    // Charge les rappels persistés
    loadPendingReminders(bot);

    // Diffusion "Le bot est en ligne" (send_online, max 1 fois / 24 h ; BROADCAST_ON_START=1 force)
    if (BROADCAST_ONLINE || process.env.BROADCAST_ON_START === '1') {
        await sendOnline(bot, { force: process.env.BROADCAST_ON_START === '1' })
            .catch((err) => console.warn('⚠️ Diffusion en ligne échouée:', err?.message || err));
    }

    // Affiche le menu de commandes dans Telegram
    await bot.api.setMyCommands([
        { command: 'start', description: 'Démarrer le bot' },
        { command: 'help', description: 'Voir les commandes' },
        { command: 'aide', description: 'Voir les commandes (alias)' },
        { command: 'about', description: 'Infos sur le bot' },
        { command: 'calc', description: 'Calculer une expression' },
        { command: 'convert', description: 'Convertir devises et unités' },
        { command: 'add', description: 'Additionner deux nombres' },
        { command: 'app', description: 'Additionner deux nombres (alias)' },
        { command: 'sub', description: 'Soustraire deux nombres' },
        { command: 'mul', description: 'Multiplier deux nombres' },
        { command: 'div', description: 'Diviser deux nombres' },
        { command: 'mod', description: 'Modulo de deux entiers' },
        { command: 'meteo', description: 'Météo d\'une ville' },
        { command: 'weather', description: 'Météo d\'une ville (alias)' },
        { command: 'time', description: 'Heure locale d\'une ville' },
        { command: 'note', description: 'Ajouter une note' },
        { command: 'notes', description: 'Voir mes notes' },
        { command: 'delnote', description: 'Supprimer une note' },
        { command: 'rappel', description: 'Créer un rappel (ex: 10m)' },
        { command: 'rappels', description: 'Voir mes rappels' },
        { command: 'delrappel', description: 'Supprimer un rappel' },
        { command: 'uuid', description: 'Générer un UUID' },
        { command: 'mdp', description: 'Générer un mot de passe' },
        { command: 'pin', description: 'Générer un code PIN' },
        { command: 'de', description: 'Lancer un dé' },
        { command: 'dice', description: 'Lancer un dé (SquidGame)' },
        { command: 'piece', description: 'Pile ou face' },
        { command: 'pileface', description: 'Pile ou face' },
        { command: 'shifumi', description: 'Pierre / feuille / ciseau' },
        { command: 'squidgame', description: 'Rejoindre SquidGame' },
        { command: 'quit', description: 'Quitter SquidGame' },
        { command: 'gen_phrase', description: 'Générer une phrase aléatoire' },
        { command: 'google', description: 'Bouton vers Google' },
        { command: 'getid', description: 'Voir ton chat ID' },
        { command: 'listusers', description: 'Lister les utilisateurs' },
        { command: 'send', description: 'Envoyer un message à un utilisateur' },
        { command: 'msg', description: 'Envoyer un message à un chat ID' },
        { command: 'sendall', description: 'Diffuser un message (admin)' },
        { command: 'broadcast', description: 'Diffuser un message (alias)' },
        { command: 'broadcast', description: 'Diffuser un message (admin, alias)' },
        { command: 'clear', description: 'Nettoyer des messages (admin)' },
        { command: 'pp', description: 'Photo de profil' },
        { command: 'sticker', description: 'Créer un sticker à partir d\'une photo' },
        { command: 'play', description: 'Télécharger une musique (yt-dlp)' },
        { command: 'news', description: 'Actualités par catégorie ou mot-clé' },
        { command: 'video', description: 'Rechercher une vidéo YouTube' },
        { command: 'football', description: 'Matchs d\'un championnat' },
        { command: 'ask', description: 'Poser une question à l\'IA' },
        { command: 'ai', description: 'Poser une question à l\'IA' },
        { command: 'chat', description: 'IA en ligne (Hugging Face)' },
        { command: 'info', description: 'Mes infos' },
        { command: 'ping', description: 'Tester le bot' },
        { command: 'rand', description: 'Nombre aléatoire' },
        { command: 'define', description: 'Définition d\'un mot' },
        { command: 'qr', description: 'Générer un QR code' },
        { command: 'trad', description: 'Traduire un texte' },
        { command: 'wikipedia', description: 'Recherche Wikipedia' },
        { command: 'wiki', description: 'Recherche Wikipedia (alias)' },
        { command: 'urban', description: 'Urban Dictionary' },
        { command: 'search', description: 'Recherche DuckDuckGo' },
        { command: 'heure', description: 'Heure du serveur' },
        { command: 'date', description: 'Date du jour' },
        { command: 'id', description: 'Voir ton ID' },
        { command: 'uptime', description: 'Temps de fonctionnement du bot' },
        { command: 'version', description: 'Version du bot' },
        { command: 'backup', description: 'Sauvegarder la base (admin)' },
        { command: 'stats', description: 'Statistiques (admin)' },
    ]).catch((e) => console.warn('⚠️ Impossible de définir les commandes:', e.message));

    // Arrêt propre
    const stop = (signal) => {
        console.log(`\n🛑 Arrêt (${signal})...`);
        bot.stop();
    };
    process.once('SIGINT', () => stop('SIGINT'));
    process.once('SIGTERM', () => stop('SIGTERM'));

    console.log(`✅ ${BOT_NAME} est en ligne !`);
    await bot.start({
        drop_pending_updates: true,
        onStart: () => console.log('📡 Polling Telegram démarré.'),
    });
}

// Permet d'importer ce module pour les tests sans lancer le polling
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    main().catch((err) => {
        console.error('❌ Échec du démarrage du bot.');
        console.error(err?.description || err?.message || err);
        console.error('Vérifie que BOT_TOKEN est valide dans .env et que le serveur a accès à Internet.');
        process.exit(1);
    });
}
