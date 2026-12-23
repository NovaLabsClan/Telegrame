# General Multi Bot (Telegram)

Bot Telegram polyvalent basé sur [grammY](https://grammy.dev/).

## Fonctionnalités
- Utilitaires: `/calc`, `/de`, `/pileface`, `/uuid`, `/mdp`, `/ping`
- Infos: `/info`, `/id`, `/heure`, `/date`
- Météo: `/meteo Paris`
- Notes: `/note`, `/notes`, `/delnote`
- Rappels: `/rappel 10m texte`, `/rappels`, `/delrappel`
- Admin: `/stats` (si `ADMIN_IDS` configuré)

## Installation

```bash
npm install
cp .env.example .env
# Édite .env et mets ton BOT_TOKEN
npm start
```

## Configuration (`.env`)

```env
BOT_TOKEN=...
BOT_NAME=General Multi Bot
ADMIN_IDS=123456789
```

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
