import axios from 'axios';
import { escapeHtml } from '../utils/format.js';

const CURRENCY_URL = 'https://api.exchangerate.host/latest';

// Unités de base courantes
const UNITS = {
    length: ['mm', 'cm', 'm', 'km', 'inch', 'foot'],
    weight: ['g', 'kg', 'lb', 'oz'],
    temperature: ['c', 'f', 'k']
};

export function registerConvert(bot) {
    bot.command('convert', async (ctx) => {
        const input = ctx.match?.trim();
        if (!input) {
            return ctx.reply('Usage : /convert 100 USD en EUR\nOu : /convert 10 cm en inch');
        }

        // Parser: "100 USD en EUR" ou "10 cm en inch"
        const parts = input.split(/\s+/);
        if (parts.length !== 4 || parts[2].toLowerCase() !== 'en') {
            return ctx.reply('Usage : /convert <quantité> <unité1> en <unité2>\nExemple : /convert 100 USD en EUR');
        }

        const quantity = parseFloat(parts[0]);
        const fromUnit = parts[1].toLowerCase();
        const direction = parts[2].toLowerCase(); // 'en'
        const toUnit = parts[3].toLowerCase();

        if (isNaN(quantity)) {
            return ctx.reply('❌ Quantité invalide.');
        }

        if (direction !== 'en') {
            return ctx.reply('❌ Utilisez le format : /convert <quantité> <unité1> en <unité2>');
        }

        // Conversion de devise
        if (/^[a-z]{3}$/.test(fromUnit) && /^[a-z]{3}$/.test(toUnit)) {
            try {
                const response = await axios.get(CURRENCY_URL, {
                    params: { base: fromUnit, symbols: toUnit }
                });
                const rate = response.data.rates?.[toUnit];
                if (!rate) {
                    return ctx.reply('❌ Taux de change introuvable.');
                }
                const result = quantity * rate;
                await ctx.reply(
                    `💱 <b>${escapeHtml(quantity)} ${escapeHtml(fromUnit)}</b> = <b>${escapeHtml(result.toFixed(2))} ${escapeHtml(toUnit)}</b>`,
                    { parse_mode: 'HTML' }
                );
            } catch (err) {
                console.error('Erreur conversion devises:', err.message);
                await ctx.reply('❌ Erreur lors de la récupération des taux de change.');
            }
            return;
        }

        // Conversion d'unités de longueur
        if (fromUnit.includes('m') || toUnit.includes('m') || fromUnit === 'inch' || toUnit === 'inch') {
            // Convertir en mètres d'abord, puis en cible
            const lengthUnits = {
                mm: 0.001, cm: 0.01, m: 1, km: 1000,
                inch: 0.0254, foot: 0.3048
            };
            if (lengthUnits[fromUnit] && lengthUnits[toUnit]) {
                const result = quantity * (lengthUnits[fromUnit] / lengthUnits[toUnit]);
                await ctx.reply(
                    `📏 <b>${escapeHtml(quantity)} ${escapeHtml(fromUnit)}</b> = <b>${escapeHtml(result.toFixed(4))} ${escapeHtml(toUnit)}</b>`,
                    { parse_mode: 'HTML' }
                );
                return;
            }
        }

        // Conversion de poids
        const weightUnits = {
            g: 1, kg: 1000, lb: 453.592, oz: 28.3495
        };
        if (weightUnits[fromUnit] && weightUnits[toUnit]) {
            const result = quantity * (weightUnits[fromUnit] / weightUnits[toUnit]);
            await ctx.reply(
                `⚖️ <b>${escapeHtml(quantity)} ${escapeHtml(fromUnit)}</b> = <b>${escapeHtml(result.toFixed(2))} ${escapeHtml(toUnit)}</b>`,
                { parse_mode: 'HTML' }
            );
            return;
        }

        // Conversion de température
        if (/^[cfk]$/.test(fromUnit) && /^[cfk]$/.test(toUnit)) {
            let result;
            const f = fromUnit, t = toUnit;
            // Fahrenheit vers Celsius: (F - 32) * 5/9
            // Celsius vers Fahrenheit: C * 9/5 + 32
            // Kelvin vers Celsius: K - 273.15
            // Celsius vers Kelvin: C + 273.15
            
            if (f === 'c' && t === 'f') {
                result = quantity * 9 / 5 + 32;
            } else if (f === 'f' && t === 'c') {
                result = (quantity - 32) * 5 / 9;
            } else if (f === 'c' && t === 'k') {
                result = quantity + 273.15;
            } else if (f === 'k' && t === 'c') {
                result = quantity - 273.15;
            } else if (f === 'f' && t === 'k') {
                result = (quantity + 459.67) * 5 / 9;
            } else if (f === 'k' && t === 'f') {
                result = (quantity - 273.15) * 9 / 5 + 32;
            } else if (f === t) {
                result = quantity;
            } else {
                result = null;
            }
            if (result !== null) {
                const unitNames = { c: '°C', f: '°F', k: 'K' };
                await ctx.reply(
                    `🌡️ <b>${escapeHtml(quantity)} ${unitNames[f]}</b> = <b>${escapeHtml(result.toFixed(2))} ${unitNames[t]}</b>`,
                    { parse_mode: 'HTML' }
                );
            } else {
                await ctx.reply('❌ Conversion de température non supportée.');
            }
            return;
        }

        await ctx.reply(
            '❌ Unités non reconnues.\n' +
            'Devise : /convert 100 USD en EUR\n' +
            'Longueur : /convert 10 cm en inch\n' +
            'Poids : /convert 1 kg en lb\n' +
            'Température : /convert 100 c en f'
        );
    });
}