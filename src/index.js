import { Bot } from 'grammy';
import dns from 'node:dns';
import net from 'node:net';
import { BOT_TOKEN, BOT_NAME } from './config.js';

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
import { registerNotes } from './commands/notes.js';
import { registerReminders, loadPendingReminders } from './commands/reminders.js';

console.log(`🚀 Démarrage de ${BOT_NAME}...`);

const bot = new Bot(BOT_TOKEN);

// Anti-spam simple (cooldown par utilisateur)
const lastSeen = new Map();
bot.use(async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) return next();
    const now = Date.now();
    const prev = lastSeen.get(userId) || 0;
    if (now - prev < 700) return; // ignore les messages trop rapprochés
    lastSeen.set(userId, now);
    // nettoyage occasionnel
    if (lastSeen.size > 5000) {
        for (const [id, ts] of lastSeen) {
            if (now - ts > 60000) lastSeen.delete(id);
        }
    }
    return next();
});

registerStart(bot);
registerInfo(bot);
registerUtils(bot);
registerWeather(bot);
registerNotes(bot);
registerReminders(bot);

// Réponse par défaut quand l'utilisateur envoie un texte qui n'est pas une commande
bot.on('message:text', async (ctx) => {
    const text = ctx.message.text || '';
    if (text.startsWith('/')) {
        return ctx.reply("❓ Commande inconnue. Tape /help pour voir la liste des commandes.");
    }
    // Évite de spammer les groupes : répond seulement en privé
    if (ctx.chat?.type !== 'private') return;
    return ctx.reply(
        "👋 Je t'ai bien lu !\n" +
        "Je fonctionne avec des commandes. Tape /help pour voir ce que je peux faire."
    );
});

bot.catch((err) => {
    const ctx = err.ctx;
    console.error('❌ Erreur bot pendant la mise à jour:', ctx?.update?.update_id);
    console.error(err.error?.description || err.error || err.message || err);
});

async function main() {
    // Vérifie le token et la connexion avant de lancer le polling
    const me = await bot.api.getMe();
    console.log(`✅ Connecté en tant que @${me.username} (${me.id})`);

    // Charge les rappels persistés
    loadPendingReminders(bot);

    // Affiche le menu de commandes dans Telegram
    await bot.api.setMyCommands([
        { command: 'start', description: 'Démarrer le bot' },
        { command: 'help', description: 'Voir les commandes' },
        { command: 'calc', description: 'Calculer une expression' },
        { command: 'meteo', description: 'Météo d\'une ville' },
        { command: 'note', description: 'Ajouter une note' },
        { command: 'notes', description: 'Voir mes notes' },
        { command: 'delnote', description: 'Supprimer une note' },
        { command: 'rappel', description: 'Créer un rappel (ex: 10m)' },
        { command: 'rappels', description: 'Voir mes rappels' },
        { command: 'delrappel', description: 'Supprimer un rappel' },
        { command: 'uuid', description: 'Générer un UUID' },
        { command: 'mdp', description: 'Générer un mot de passe' },
        { command: 'de', description: 'Lancer un dé' },
        { command: 'pileface', description: 'Pile ou face' },
        { command: 'info', description: 'Mes infos' },
        { command: 'ping', description: 'Tester le bot' },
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

main().catch((err) => {
    console.error('❌ Échec du démarrage du bot.');
    console.error(err?.description || err?.message || err);
    console.error('Vérifie que BOT_TOKEN est valide dans .env et que le serveur a accès à Internet.');
    process.exit(1);
});
