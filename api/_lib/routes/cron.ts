import crypto from 'node:crypto';
import { getDb } from '../db';
import { HttpError, parse, type Route } from '../http';
import { generateRecurring } from '../generate';
import { monthSchema } from '../../../shared/schemas';
import { currentMonth } from '../../../shared/months';

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

export const cronRoutes: Route[] = [
  {
    // Vercel Cron chama com GET e "Authorization: Bearer <CRON_SECRET>".
    method: 'GET',
    path: '/cron/recurring',
    auth: 'public',
    async handler({ req, query }) {
      const secret = process.env.CRON_SECRET;
      if (!secret) throw new HttpError(500, 'CRON_SECRET não configurado');
      const header = req.headers.authorization ?? '';
      if (!safeEqual(header, `Bearer ${secret}`)) throw new HttpError(401, 'Não autorizado');
      const month = parse(monthSchema, query.get('month') ?? currentMonth());
      const created = await generateRecurring(getDb(), month);
      return { month, created };
    },
  },
];
