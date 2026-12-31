# General Multi Bot (Telegram)

Bot Telegram polyvalent basé sur [grammY](https://grammy.dev/) (Node.js), enrichi des fonctionnalités de `Bot-Telegram-main` (Machine_11Bot) réécrites en JavaScript.

## Fonctionnalités

- **Maths** : `/calc`, `/add`, `/sub`, `/mul`, `/div`, `/mod`
- **Jeux** : `/de`, `/dice`, `/pileface`, `/piece`, `/shifumi`, `/squidgame`, `/quit`, `/rand`
- **Météo & heure** : `/meteo Paris`, `/time Paris` (Open-Meteo, sans clé), `/heure`, `/date`
- **Notes & rappels** : `/note`, `/notes`, `/delnote`, `/rappel 10m texte`, `/rappels`, `/delrappel`
- **Messagerie & utilisateurs** : `/getid`, `/id`, `/info`, `/listusers`, `/send Nom message`, `/msg chat_id texte`, `/sendall` (admin), `/clear` (admin en groupe)
- **Utilitaires** : `/uuid`, `/mdp`, `/pin`, `/gen_phrase`, `/google`, `/qr`, `/trad`, `/define`, `/wikipedia`, `/urban`, `/search`, `/convert`
- **Médias & web** : `/pp` (photo de profil), `/sticker` (répondre à une photo), `/play titre` (`yt-dlp`), `/video recherche`, `/news sports`, `/football ligue 1`
- **IA & conversation** : `/ask`, `/ai`, `/chat`, réponses automatiques en privé ou quand le bot est mentionné (`@NomDuBot`) dans un groupe
- **Admin** : `/stats`, `/sendall`, `/clear` (si `ADMIN_IDS` ou `OWNER_IDS` configuré)

## Installation

```bash
npm install
cp .env.example .env
# Édite .env et mets ton BOT_TOKEN
npm start
```

Pour `/play`, installer `yt-dlp` (et `ffmpeg`) sur le serveur ; déjà inclus dans le Dockerfile.

## Configuration (`.env`)

```env
BOT_TOKEN=...
BOT_NAME=General Multi Bot
ADMIN_IDS=123456789
OWNER_IDS=
# Optionnelles :
OPENAI_API_KEY=
GOOGLE_AI_KEY=
YOUTUBE_API_KEY=
FOOTBALL_API_KEY=
```

- `OPENAI_API_KEY` / `GOOGLE_AI_KEY` : activent les réponses IA génératives (`/ask`, `/ai`, messages) ; sans clé, un mode règles local répond aux salutations et questions courantes.
- `YOUTUBE_API_KEY` (Google Cloud, YouTube Data API v3) : active les résultats détaillés de `/video` ; sinon un bouton de recherche YouTube est proposé.
- `FOOTBALL_API_KEY` (football-data.org) : active `/football`.
- `OPENWEATHER_API_KEY` / `TIMEZONEDB_API_KEY` : si configurées, `/meteo` et `/time` utilisent OpenWeather + TimeZoneDB (comme le bot Python) ; sinon Open-Meteo gratuit.
- `PORT` / `KEEP_ALIVE_URL` (optionnels) : active le serveur de santé `/` et le ping périodique (équivalent de `uptimebot.py`).
- `BROADCAST_ONLINE` (activé par défaut, `=0` pour désactiver) : envoie « 🤖 Le bot est en ligne ✅ » aux utilisateurs enregistrés au démarrage, au maximum une fois par 24 h (`BROADCAST_ON_START=1` force l'envoi à chaque démarrage).
- `GROUP_FREE_CHAT=1` : permet de discuter librement dans un groupe sans `@NomDuBot` ni réponse à un message du bot (par défaut, le bot répond en privé, aux mentions et aux réponses à ses messages).
- Les clés du dépôt Python `Bot-Telegram-main/Config/config.py` **ne sont pas réutilisées** (secrets codés en dur) : configure les tiennes via `.env`.

## Sécurité
- Ne commite jamais `.env` (déjà dans `.gitignore`).
- Ne partage jamais le token. Si fuite: régénère via BotFather (`/revoke`).
- Limite l'accès au serveur/fichier `.env` (`chmod 600 .env`).

## Sauvegarde
```bash
npm run backup
```
Les sauvegardes SQLite sont créées dans `backups/` (rotation automatique).

## Déploiement (optionnel)

### PM2
```bash
npm i -g pm2
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

### systemd
Adapter les chemins dans `general-multi-bot.service`, puis:
```bash
sudo cp general-multi-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now general-multi-bot
sudo systemctl status general-multi-bot
```

### Docker
```bash
docker build -t general-multi-bot .
docker run -d --name general-multi-bot --restart unless-stopped --env-file .env -v $(pwd)/bot.db:/app/bot.db general-multi-bot
```

## Dépannage
- Le bot ne répond pas: vérifier que le process tourne, token valide, une seule instance.
- En groupe: désactiver Privacy Mode via BotFather ou mettre le bot admin.
- Erreurs: regarder les logs (`npm start` / `pm2 logs` / `journalctl -u general-multi-bot`).
- Vérification de syntaxe : `npm run check`.
