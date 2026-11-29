// Uma única função serverless atende toda a API (/api/*), com roteamento próprio.
// O vercel.json reescreve /api/* para esta função; req.url mantém o caminho original.
// Isso evita o limite de funções do plano Hobby e centraliza autenticação e permissões.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { config as loadEnv } from 'dotenv';
import { getSessionUser } from './_lib/auth';
import { HttpError, mapDbError, matchRoute, type Route } from './_lib/http';
import { authRoutes } from './_lib/routes/auth';
import { monthRoutes } from './_lib/routes/month';
import { transactionRoutes } from './_lib/routes/transactions';
import { planRoutes } from './_lib/routes/plans';
import { recurringRoutes } from './_lib/routes/recurring';
import { projectionRoutes } from './_lib/routes/projection';
import { adminRoutes } from './_lib/routes/admin';
import { moneyRoutes } from './_lib/routes/money';
import { cronRoutes } from './_lib/routes/cron';

// Só no desenvolvimento local (vercel dev): garante que a API enxergue o .env.local.
// Em produção/preview as variáveis vêm da Vercel e este trecho não roda.
if (process.env.VERCEL_ENV !== 'production' && process.env.VERCEL_ENV !== 'preview') {
  loadEnv({ path: '.env.local', override: true, quiet: true });
}

const routes: Route[] = [
  ...authRoutes,
  ...monthRoutes,
  ...transactionRoutes,
  ...planRoutes,
  ...recurringRoutes,
  ...projectionRoutes,
  ...adminRoutes,
  ...moneyRoutes,
  ...cronRoutes,
];

function sameOrigin(req: VercelRequest): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // chamadas sem Origin (ex.: scripts) não carregam cookie de navegador
  const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathname = url.pathname.replace(/^\/api/, '') || '/';
    const method = (req.method ?? 'GET').toUpperCase();

    if (method !== 'GET' && !sameOrigin(req)) throw new HttpError(403, 'Origem não permitida');

    const { route, params, pathMatched } = matchRoute(routes, method, pathname);
    if (!route) throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Método não permitido' : 'Rota não encontrada');

    let user = null;
    if (route.auth !== 'public') {
      user = await getSessionUser(req);
      if (!user) throw new HttpError(401, 'Sessão expirada. Entre novamente.');
      if (route.auth === 'owner' && user.role !== 'owner') throw new HttpError(403, 'Acesso restrito ao dono');
    }

    const result = await route.handler({
      req,
      res,
      // rotas públicas não usam `user`; as protegidas sempre o recebem
      user: user as NonNullable<typeof user>,
      params,
      query: url.searchParams,
      body: req.body,
    });
    res.status(200).json(result ?? { ok: true });
  } catch (err) {
    const http = err instanceof HttpError ? err : mapDbError(err);
    if (http) {
      res.status(http.status).json({ error: http.message });
      return;
    }
    console.error('[api] erro inesperado:', err);
    res.status(500).json({ error: 'Erro interno. Tente novamente.' });
  }
}
