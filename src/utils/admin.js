import { ADMIN_IDS } from '../config.js';

export function isAdmin(userId) {
  if (!ADMIN_IDS.length) return false;
  return ADMIN_IDS.includes(Number(userId));
}

export function adminOnly() {
  return async (ctx, next) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Commande réservée aux admins.');
    }
    return next();
  };
}
