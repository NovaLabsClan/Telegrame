function parseArgs(match) {
    const parts = (match || '').trim().split(/\s+/);
    if (parts.length !== 2) return null;
    const a = Number(parts[0].replace(',', '.'));
    const b = Number(parts[1].replace(',', '.'));
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    return [a, b];
}

export function registerMath(bot) {
    const binary = (name, symbol, usage, compute) => {
        bot.command(name, async (ctx) => {
            const parsed = parseArgs(ctx.match);
            if (!parsed) {
                return ctx.reply(`Usage : /${name} ${usage}`);
            }
            const [a, b] = parsed;
            const result = compute(a, b);
            if (result && result.error) {
                return ctx.reply(result.error);
            }
            await ctx.reply(`🧮 Résultat : ${a} ${symbol} ${b} = <b>${result}</b>`, { parse_mode: 'HTML' });
        });
    };

    const zeroError = { error: '❌ Division par zéro impossible.' };
    binary('add', '+', 'nombre1 nombre2', (a, b) => a + b);
    binary('app', '+', 'nombre1 nombre2', (a, b) => a + b); // alias (compat Bot-Telegram-main)
    binary('sub', '-', 'nombre1 nombre2', (a, b) => a - b);
    binary('mul', '×', 'nombre1 nombre2', (a, b) => a * b);
    binary('div', '÷', 'nombre1 nombre2', (a, b) => (b === 0 ? zeroError : a / b));
    binary('mod', 'mod', 'entier1 entier2', (a, b) => {
        if (b === 0) return zeroError;
        if (!Number.isInteger(a) || !Number.isInteger(b)) {
            return { error: '❌ Le modulo nécessite deux entiers.' };
        }
        return a % b;
    });
}
