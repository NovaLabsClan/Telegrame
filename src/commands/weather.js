import axios from 'axios';
import db from '../db.js';
import { OPENWEATHER_API_KEY, TIMEZONEDB_API_KEY } from '../config.js';
import { escapeHtml } from '../utils/format.js';

const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const OPENWEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
const TIMEZONEDB_URL = 'https://api.timezonedb.com/v2.1/get-time-zone';

async function openWeather(city) {
    return (await axios.get(OPENWEATHER_URL, {
        params: { q: city, appid: OPENWEATHER_API_KEY, units: 'metric', lang: 'fr' },
        timeout: 10000,
    })).data;
}

/** Retourne l'heure locale d'une ville (TimeZoneDB si configuré, sinon Open-Meteo). */
export async function getLocalTime(ville) {
    if (OPENWEATHER_API_KEY && TIMEZONEDB_API_KEY) {
        const ow = await openWeather(ville);
        const tz = await axios.get(TIMEZONEDB_URL, {
            params: {
                key: TIMEZONEDB_API_KEY,
                format: 'json',
                by: 'position',
                lat: ow.coord?.lat,
                lng: ow.coord?.lon,
            },
            timeout: 10000,
        });
        if (tz.data?.formatted) {
            return {
                text: `⏰ Il est actuellement <b>${escapeHtml(tz.data.formatted)}</b> à <b>${escapeHtml(ow.name)}</b>` +
                    (tz.data.zoneName ? ` (${escapeHtml(tz.data.zoneName)})` : ''),
            };
        }
    }

    const geo = await axios.get(GEO_URL, {
        params: { name: ville, count: 1, language: 'fr' },
        timeout: 10000,
    });
    const lieu = geo.data.results?.[0];
    if (!lieu) return null;
    const res = await axios.get(METEO_URL, {
        params: {
            latitude: lieu.latitude,
            longitude: lieu.longitude,
            current: 'is_day',
            timezone: 'auto',
        },
        timeout: 10000,
    });
    const local = res.data.current?.time?.replace('T', ' à ') || 'inconnue';
    const nom = `${lieu.name}${lieu.country ? ', ' + lieu.country : ''}`;
    return {
        text: `⏰ Il est actuellement <b>${escapeHtml(local)}</b> à <b>${escapeHtml(nom)}</b>` +
            (lieu.timezone ? ` (${escapeHtml(lieu.timezone)})` : ''),
    };
}

export function formatMeteo(nom, temperature, humidite, description, vent, userId) {
    db.prepare(
        'INSERT INTO meteo_history (user_id, ville, temperature, humidite, description) VALUES (?, ?, ?, ?, ?)'
    ).run(userId || 0, nom, temperature, humidite ?? null, description);
    return (
        `📍 <b>${escapeHtml(nom)}</b>\n` +
        `${description}\n` +
        `🌡️ Température : ${temperature}°C\n` +
        `💧 Humidité : ${humidite ?? '?'}%\n` +
        `💨 Vent : ${vent ?? '?'} km/h`
    );
}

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
    bot.command(['meteo', 'weather'], async (ctx) => {
        const ville = ctx.match?.trim();
        if (!ville) {
            return ctx.reply('Usage : /meteo Paris');
        }

        try {
            let text;
            if (OPENWEATHER_API_KEY) {
                const d = await openWeather(ville);
                const desc = d.weather?.[0]?.description || 'Inconnu';
                text = formatMeteo(
                    d.name,
                    d.main?.temp,
                    d.main?.humidity,
                    desc.charAt(0).toUpperCase() + desc.slice(1),
                    d.wind?.speed,
                    ctx.from?.id
                );
            } else {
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
                        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
                        timezone: 'auto',
                    },
                    timeout: 10000,
                });
                const m = meteo.data.current;
                const [emoji, desc] = WEATHER_CODES[m.weather_code] || ['🌡️', 'Inconnu'];
                const nom = `${lieu.name}${lieu.country ? ', ' + lieu.country : ''}`;
                // Historique des consultations (équivalent de Data/meteo.json du bot Python)
                text = formatMeteo(nom, m.temperature_2m, m.relative_humidity_2m, `${emoji} ${desc}`, m.wind_speed_10m, ctx.from?.id);
            }

            await ctx.reply(text, { parse_mode: 'HTML' });
        } catch (err) {
            console.error('Erreur météo:', err?.message || err);
            await ctx.reply('❌ Erreur lors de la récupération de la météo. Réessaie plus tard.');
        }
    });
}
