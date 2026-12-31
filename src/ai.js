/**
 * Module IA - Supporte OpenAI API et Google Gemini si les clés sont fournies,
 * sinon utilise un système basé sur des règles.
 * Pour étendre : ajouter d'autres fournisseurs IA ici.
 */

import { OPENAI_API_KEY, GOOGLE_AI_KEY } from './config.js';

let openaiClient = null;
let geminiClient = null;

// Si une clé OpenAI est configurée, préparer le client
if (OPENAI_API_KEY && OPENAI_API_KEY.trim()) {
    openaiClient = {
        key: OPENAI_API_KEY.trim(),
        endpoint: 'https://api.openai.com/v1/chat/completions'
    };
}

// **NOUVEAU : Si une clé Gemini est configurée, préparer le client**
// Google AI Studio offre une clé gratuite : https://aistudio.google.com/
if (GOOGLE_AI_KEY && GOOGLE_AI_KEY.trim()) {
    geminiClient = {
        key: GOOGLE_AI_KEY.trim(),
        // Utilisation de l'API Google GenAI (nouvelle génération)
        endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent'
    };
}

/**
 * Obtient une réponse de l'IA.
 *essaie OpenAI d'abord, puis Gemini, puis système basé sur des règles.
 * @param {string} question - La question de l'utilisateur
 * @returns {Promise<string|null>} La réponse de l'IA ou null
 */
export async function IA(question) {
    // 1. Essayer OpenAI si configuré
    if (openaiClient) {
        try {
            const reponse = await openAIQuery(question);
            if (reponse && reponse.trim().length > 5) {
                return reponse;
            }
        } catch (err) {
            console.warn('⚠️ Erreur API OpenAI, passage au mode suivant:', err?.message || err);
            // Ne pas désactiver complètement, essayer Gemini ensuite
        }
    }

    // 2. Essayer Google Gemini si configuré (GRATUIT)
    if (geminiClient) {
        try {
            const reponse = await geminiQuery(question);
            if (reponse && reponse.trim().length > 5) {
                return reponse;
            }
        } catch (err) {
            console.warn('⚠️ Erreur API Gemini, passage en mode règles:', err?.message || err);
        }
    }

    // 3. Mode règles (basé sur des patterns - toujours actif)
    return repond(question);
}

/**
 * Effectue un appel à l'API OpenAI ChatCompletion
 */
async function openAIQuery(question) {
    if (!openaiClient) return null;

    const response = await fetch(openaiClient.endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${openaiClient.key}`
        },
        body: JSON.stringify({
            model: 'gpt-3.5-turbo',
            messages: [{ role: 'user', content: question }],
            temperature: 0.7,
            max_tokens: 500
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Erreur API OpenAI ${response.status}: ${errText}`);
    }

    const data = await response.json();
    if (data.choices && data.choices[0] && data.choices[0].message) {
        return data.choices[0].message.content;
    }

    return null;
}

/**
 * **NOUVEAU : Effectue un appel à l'API Google Gemini**
 * Documentation : https://aistudio.google.com/app/apikey
 * Note : Peut nécessiter d'activer l'API Google AI dans Google Cloud
 */
async function geminiQuery(question) {
    if (!geminiClient) return null;

    // Essayer les modèles Gemini disponibles, du plus récent au plus ancien
    const modelsToTry = [
        'gemini-2.5-pro',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-1.5-flash',
        'gemini-1.0-pro',
    ];

    for (const model of modelsToTry) {
        try {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiClient.key}`;

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: question }]
                    }]
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                // Si ce modèle n'existe pas, essayer le suivant
                if (errText.includes('is not found') || errText.includes('not found')) {
                    continue;
                }
                throw new Error(`Erreur API Gemini ${response.status}: ${errText}`);
            }

            const data = await response.json();
            // Parser la réponse Gemini
            if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
                const text = data.candidates[0].content.parts[0].text;
                return text || null;
            }

            // Format alternatif
            if (data.text) {
                return data.text;
            }

            // Modèle accepté mais sans texte
            return null;
        } catch (err) {
            // Si erreur "not found", essayez le modèle suivant
            const errMsg = err.message || err;
            if (errMsg.includes('is not found') || errMsg.includes('NOT_FOUND')) {
                console.log('· Modèle', model, 'non disponible, essai suivant...');
                continue;
            }
            // Autreur other, rethrow
            throw err;
        }
    }

    // Aucun modèle n'a fonctionné
    throw new Error('Aucun modèle Gemini disponible pour cette clé API');
}

/**
 * Base de réponses basées sur des règles (toujours actif)
 * C'est le fallback quand aucune IA n'est configurée ou disponible
 */

const reponses = {
    // Salutations et discussion (adapté de Bot-Telegram-main/Core/auto_reply.py)
    'bonjour': 'Salut 👋 comment tu vas ?',
    'bjr': 'Salut 👋 comment tu vas ?',
    'yo': 'Salut 👋 quoi de neuf ?',
    'ça va': 'Oui ça va très bien merci 🤖 et toi ?',
    'ca va': 'Oui ça va très bien merci 🤖 et toi ?',
    'bien': 'Idem de mon côté 😊',
    'merci': 'Avec plaisir 😎',
    'au revoir': 'À bientôt ! 👋',
    'salut': 'Salut 👋 comment tu vas ?',

    // Identité
    "qui es tu" : "Je suis ton bot multifonctions 🤖 créé par Machine 😎",
    "qui est tu" : "Je suis ton bot multifonctions 🤖 créé par Machine 😎",
    "qui es toi" : "Je suis ton bot multifonctions 🤖 créé par Machine 😎",
    "ton nom" : "Je suis ton bot multifonctions 🤖 créé par Machine 😎",
    "je m'appelle" : "Content de te rencontrer !",

    // Aide et sujet
    "aide" : "Tape /help pour voir toutes mes commandes (maths, jeux, météo, messagerie, médias, IA...).",
    "help" : "Tape /help pour voir toutes mes commandes (maths, jeux, météo, messagerie, médias, IA...).",
    "help" : "Tape /help pour voir toutes mes commandes (maths, jeux, météo, messagerie, médias, IA...).",
    "que peux tu faire" : "Je suis un bot polyvalent : calculs, jeux, météo et heure locale, notes et rappels, messagerie, utilitaires, médias, actualités et IA. Tape /help !",

    // Feeling
    "comment vas tu" : "Je vais bien, merci d'avoir demandé ! Et toi ?",
    "comment ça va" : "Ça va bien !",
    "comment ca va" : "Ça va bien !",
    "comment allez vous" : "Je vais très bien, merci de demander !",

    // Réponses héritées de Bot-Telegram-main
    "imbécile": "Et toi tu es idiot",
    "imbecile": "Et toi tu es idiot",
    "idiot": "Va te faire foutre🖕️",
    "fou": "Va te faire foutre🖕️",
    "tu es bete": "Va te faire foutre🖕️",
    "tu es bête": "Va te faire foutre🖕️",
    "mouf": "Sale Gros con ",
    "con": "Espece de feignant",
    "ta maman": "Ca ne m'atteint pas ",
    "acer": "Que veux tu faire aujourd'hui",
    "asser": "Que veux tu faire aujourd'hui",
    "enfoirés": "Ignorant",
    "enfoires": "Ignorant",
    "ton cu": "Stupide que tu es ",

    // Utilitaires
    "heure" : "Pour l'heure exacte, utilise /heure (serveur) ou /time <ville>.",
    "date" : "Pour la date d'aujourd'hui, utilise /date.",
    "calcul" : "Utilise /calc <expression> pour calculer (ex: /calc 2+3*4).",
    "de rien" : "De rien ! Et bonne journée !",
};

// Normaliser le texte : minuscules, pas de ponctuation en excès
function normalise(texte) {
    const t = String(texte).toLowerCase().trim();
    // Enlever signes de ponctuation multiples
    return t.replace(/[.,;!?]/g, "").replace(/\s+/g, " ");
}

/**
 * Cherche une réponse exacte ou partielle dans la base de règles.
 * Retourne la chaîne de réponse ou null si inconnu.
 */
export function repond(texte) {
    const cle = normalise(texte);
    if (reponses[cle]) {
        return reponses[cle];
    }
    // Recherche partielle : voir si une clé est contenue dans le texte
    for (const [k, v] of Object.entries(reponses)) {
        if (cle.includes(k)) return v;
    }
    return null;
}

/**
 * Point d'entrée : retourne une réponse IA ou null si on ne sait pas.
 * À appeler depuis les commandes ou le gestionnaire de message.
 * Essaie maintenant OpenAI -> Gemini -> Mode règles.
 */
export async function IA_full(question) {
    // Essaie OpenAI
    if (openaiClient) {
        try {
            const reponse = await openAIQuery(question);
            if (reponse) return reponse;
        } catch (err) {
            console.warn('⚠️ Erreur API OpenAI:', err?.message || err);
        }
    }

    // Essaie Gemini (GRATUIT)
    if (geminiClient) {
        try {
            const reponse = await geminiQuery(question);
            if (reponse) return reponse;
        } catch (err) {
            console.warn('⚠️ Erreur API Gemini:', err?.message || err);
        }
    }

    // Mode règles
    const reponse = repond(question);
    if (reponse) return reponse;

    // Patterns de discussion générative
    const lower = question.toLowerCase();

    if (/comment.*(vas|ça.*va)/i.test(lower)) return "Je vais bien, merci d'avoir demandé ! Et toi ?";
    if (/ravi.*de.*te.*voir|content.*de.*te.*voir/i.test(lower)) return "Content aussi ! Comment te puis-je aider ?";
    if (/triste|mal|problème|aide-moi/i.test(lower)) return "Je suis là pour t'aider ! De quoi as-tu besoin ?";
    if (/désolé|excuse|pardon/i.test(lower)) return "Pas de souci, ça arrive à tout le monde ! 😊";

    if (/maths|calcul|combien/i.test(lower)) return "Utilise /calc <expression> pour calculer.";
    if (/meteo|weather|pluie|soleil|température/i.test(lower)) return "Utilise /meteo <ville> pour la météo.";
    if (/note/.test(lower)) return "Utilise /note <texte> pour ajouter une note.";
    if (/rappel/.test(lower)) return "Utilise /rappel <délai> <message> pour créer un rappel.";
    if (/info/i.test(lower)) return "Utilise /info pour tes infos utilisateur.";
    if (/de|hasard|hasarder/i.test(lower)) return "Lance /de <nombre> pour lancer un dé !";
    if (/pile|piece|coin/i.test(lower)) return "Lance /pileface pour pile ou face !";
    if (/uuid/i.test(lower)) return "Génère un UUID avec /uuid !";
    if (/mdp|mot.*de.*passe/i.test(lower)) return "Génère un mot de passe avec /mdp <longueur> !";
    if (/rappels/i.test(lower)) return "Voici tes rappels : utilise /rappels pour les voir.";
    if (/wikipedia/i.test(lower)) return "Recherche Wikipedia : utilise /wikipedia <sujet> !";
    if (/urban|dictionnaire\.slang/i.test(lower)) return "Recherche Urban Dictionary : utilise /urban <mot> !";
    if (/qr|code.*barre/i.test(lower)) return "Génère un QR code : utilise /qr <texte ou URL> !";
    if (/aléatoire|hasard|nombre/i.test(lower)) return "Utilise /rand <min>/<max> pour un nombre aléatoire !";
    if (/trad|translate/i.test(lower)) return "Traduction : utilise /trad <texte> <langue_dest> <langue_src> !";
    if (/define|définition/i.test(lower)) return "Définition de mot : utilise /define <mot> !";

    return null;
}