import http from 'node:http';

/**
 * Serveur de santé / keep-alive (équivalent de uptimebot.py).
 * Activé uniquement si PORT est défini dans l'environnement (ex: Render, Railway).
 * KEEP_ALIVE_URL permet en plus de pinguer une URL toutes les 10 minutes.
 */
export function startUptime() {
    const port = Number(process.env.PORT || 0);
    if (port > 0) {
        const server = http.createServer((_req, res) => {
            res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('🤖 Bot Telegram actif 🚀');
        });
        server.listen(port, '0.0.0.0', () => {
            console.log(`💓 Serveur keep-alive actif sur le port ${port}`);
        });
        server.on('error', (err) => console.warn('⚠️ Erreur serveur keep-alive:', err.message));
    }

    const url = process.env.KEEP_ALIVE_URL;
    if (url) {
        const ping = async () => {
            try {
                await fetch(url, { signal: AbortSignal.timeout(10000) });
                console.log('🏓 Ping keep-alive OK');
            } catch (err) {
                console.warn('⚠️ Ping keep-alive échoué:', err?.message || err);
            }
        };
        ping();
        setInterval(ping, 600_000).unref();
    }
}
