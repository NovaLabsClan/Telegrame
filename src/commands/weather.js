import axios from 'axios';
import { escapeHtml } from '../utils/format.js';

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const METEO_URL = 'https://api.open-meteo.com/v1/forecast';

const WEATHER_CODES = {
    0: ['☀️', 'Ciel dégagé'], 1: ['🌤️', 'Peu nuageux'],
    2: ['⛅', 'Partiellement nuageux'], 3: ['☁️', 'Couvert'],
    45: ['🌫️', 'Brouillard'], 48: ['🌫️', 'Brouillard givrant'],
    51: ['🌦️', 'Bruine légère'], 53: ['🌦️', 'Bruine'],
    55: ['🌧️', 'Bruine forte'], 61: ['🌧️', 'Pluie faible'],
    63: ['🌧️', 'Pluie'], 65: ['🌧️', 'Pluie forte'],
    71: ['🌨️', 'Neige faible'], 73: ['🌨️', 'Neige'],
    75: ['❄️', 'Neige forte'], 80: ['🌦️', 'Averses'],
    81: ['🌧️', 'Averses fortes'], 95: ['⛈️', 'Orage'],
    96: ['⛈️', 'Orage avec grêle'], 99: ['⛈️', 'Orage violent'],
};

export function registerWeather(bot) {
    bot.command('meteo', async (ctx) => {
        const ville = ctx.match?.trim();
        if (!ville) {
            return ctx.reply('Usage : /meteo Paris');
        }

        try {
            const geo = await axios.get(GEO_URL, {
                params: { name: ville, count: 1, language: 'fr' },
                timeout: 10000,
            });
            const lieu = geo.data.results?.[0];
            if (!lieu) {
                return ctx.reply(`❌ Ville introuvable : ${ville}`);
            }

            const meteo = await axios.get(METEO_URL, {
                params: {
                    latitude: lieu.latitude,
                    longitude: lieu.longitude,
                    current: 'temperature_2m,weather_code,wind_speed_10m',
                    timezone: 'auto',
                },
                timeout: 10000,
            });
            const m = meteo.data.current;
            const [emoji, desc] = WEATHER_CODES[m.weather_code] || ['🌡️', 'Inconnu'];
            const nom = `${lieu.name}${lieu.country ? ', ' + lieu.country : ''}`;

            await ctx.reply(
                `📍 <b>${escapeHtml(nom)}</b>\n` +
                `${emoji} ${desc}\n` +
                `🌡️ Température : ${m.temperature_2m}°C\n` +
                `💨 Vent : ${m.wind_speed_10m} km/h`,
                { parse_mode: 'HTML' }
            );
        } catch (err) {
            console.error('Erreur météo:', err?.message || err);
            await ctx.reply('❌ Erreur lors de la récupération de la météo. Réessaie plus tard.');
        }
    });
}
