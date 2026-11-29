import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { SessionUser } from './auth';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Ctx {
  req: VercelRequest;
  res: VercelResponse;
  user: SessionUser;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

export type Auth = 'public' | 'any' | 'owner';

export interface Route {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string; // ex.: /transactions/:id
  auth: Auth;
  handler: (ctx: Ctx) => Promise<unknown>;
}

export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new HttpError(400, firstIssue(result.error));
  return result.data;
}

function firstIssue(err: ZodError): string {
  return err.issues[0]?.message ?? 'Dados inválidos';
}

export function matchRoute(routes: Route[], method: string, pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  let pathMatched = false;
  for (const route of routes) {
    const rp = route.path.split('/').filter(Boolean);
    if (rp.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < rp.length; i++) {
      if (rp[i].startsWith(':')) params[rp[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (rp[i] !== parts[i]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    pathMatched = true;
    if (route.method === method) return { route, params, pathMatched };
  }
  return { route: null, params: {}, pathMatched };
}

/** Converte erros do Postgres em mensagens amigáveis. */
export function mapDbError(err: unknown): HttpError | null {
  // O Drizzle embrulha o erro do driver em `cause`; percorre a cadeia até achar o código do Postgres.
  let code: string | undefined;
  for (let e: unknown = err, i = 0; e && i < 5; i++, e = (e as { cause?: unknown }).cause) {
    const c = (e as { code?: unknown }).code;
    if (typeof c === 'string' && /^[0-9A-Z]{5}$/.test(c)) {
      code = c;
      break;
    }
  }
  if (code === '23505') return new HttpError(409, 'Já existe um registro com esse valor');
  if (code === '23503')
    return new HttpError(409, 'Registro em uso ou referência inválida (categoria, cartão ou usuário)');
  if (code === '22P02') return new HttpError(400, 'Identificador inválido');
  return null;
}
