import { escapeHtml } from '../utils/format.js';

// Parties SquidGame en mémoire : userId -> { number, score }
const players = new Map();

const CHOICES = {
    pierre: 'pierre',
    feuille: 'feuille', papier: 'feuille',
    ciseau: 'ciseau', ciseaux: 'ciseau',
};
const BEATS = { pierre: 'ciseau', feuille: 'pierre', ciseau: 'feuille' };
const EMOJI = { pierre: '✊', feuille: '✋', ciseau: '✌️' };

function menuText(player) {
    return (
        `🎮 <b>SquidGame</b> — Joueur N°${player.number} (score : ${player.score} FCFA)\n\n` +
        `🎲 /dice — Lancer un dé (6 = +100 FCFA)\n` +
        `🪙 /piece — Pile ou face\n` +
        `✊ /shifumi pierre|feuille|ciseau\n` +
        `🚪 /quit — Quitter la partie`
    );
}

export function registerGames(bot) {
    bot.command('squidgame', async (ctx) => {
        const id = ctx.from.id;
        let player = players.get(id);
        if (!player) {
            player = { number: Math.floor(Math.random() * 456) + 1, score: 0 };
            players.set(id, player);
            await ctx.reply(`🎮 Bienvenue dans SquidGame ! Tu es le <b>Joueur N°${player.number}</b> ✅`, { parse_mode: 'HTML' });
        } else {
            await ctx.reply(`🎮 Tu es déjà dans la partie, <b>Joueur N°${player.number}</b>.`, { parse_mode: 'HTML' });
        }
        await ctx.reply(menuText(player), { parse_mode: 'HTML' });
    });

    bot.command('quit', async (ctx) => {
        const player = players.get(ctx.from.id);
        if (!player) {
            return ctx.reply('❌ Tu n\'es pas encore dans une partie.');
        }
        players.delete(ctx.from.id);
        await ctx.reply(`🚪 Tu as quitté la partie, Joueur N°${player.number} (score final : ${player.score} FCFA).`);
    });

    bot.command('dice', async (ctx) => {
        const result = Math.floor(Math.random() * 6) + 1;
        let text = `🎲 Le dé a roulé : <b>${result}</b>`;
        const player = players.get(ctx.from.id);
        if (player) {
            if (result === 6) {
                player.score += 100;
                text += `\n🎉 Jackpot ! +100 FCFA → score : <b>${player.score} FCFA</b>`;
            } else {
                text += `\n💰 Score : ${player.score} FCFA`;
            }
        }
        await ctx.reply(text, { parse_mode: 'HTML' });
    });

    bot.command('piece', async (ctx) => {
        const result = Math.random() < 0.5 ? 'pile' : 'face';
        await ctx.reply(`🪙 Tu as obtenu : <b>${result}</b>`, { parse_mode: 'HTML' });
    });

    bot.command('shifumi', async (ctx) => {
        const raw = (ctx.match || '').trim().toLowerCase().replace(/[.!?]/g, '');
        const player = CHOICES[raw];
        if (!player) {
            return ctx.reply('⚠️ Usage : /shifumi pierre | feuille | ciseau');
        }
        const botChoice = ['pierre', 'feuille', 'ciseau'][Math.floor(Math.random() * 3)];
        let outcome;
        if (botChoice === player) {
            outcome = '😌 Partie nulle';
        } else if (BEATS[player] === botChoice) {
            outcome = '✅ Tu as gagné !';
            const p = players.get(ctx.from.id);
            if (p) p.score += 50;
        } else {
            outcome = '❌ Tu as perdu';
        }
        const score = players.get(ctx.from.id)?.score;
        await ctx.reply(
            `✊ Pierres... ✋ Feuilles... ✌️ Ciseaux !\n\n` +
            `Moi : ${EMOJI[botChoice]} <b>${botChoice}</b> | Toi : ${EMOJI[player]} <b>${escapeHtml(player)}</b>\n` +
            outcome + (score !== undefined ? `\n💰 Score : ${score} FCFA` : ''),
            { parse_mode: 'HTML' }
        );
    });
}
