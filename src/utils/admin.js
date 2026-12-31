import { ADMIN_IDS, OWNER_IDS } from '../config.js';

export function isAdmin(userId) {
  const all = [...ADMIN_IDS, ...OWNER_IDS];
  if (!all.length) return false;
  return all.includes(Number(userId));
}

export function adminOnly() {
  return async (ctx, next) => {
    if (!isAdmin(ctx.from?.id)) {
      return ctx.reply('⛔ Commande réservée aux admins.');
    }
    return next();
  };
}
