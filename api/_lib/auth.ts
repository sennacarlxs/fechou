import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { and, eq, isNotNull } from 'drizzle-orm';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './db';
import { users } from './schema';
import type { Role } from '../../shared/types';

export interface SessionUser {
  id: string;
  name: string;
  email: string | null;
  role: Role;
}

const COOKIE = 'fechou_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET ausente ou com menos de 32 caracteres');
  return s;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifySessionToken(token: string): string | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof uid !== 'string' || typeof exp !== 'number' || exp < Date.now() / 1000) return null;
    return uid;
  } catch {
    return null;
  }
}

function readCookie(req: VercelRequest, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function cookieFlags(): string {
  // Em `vercel dev` (http://localhost) o Secure é dispensado; em deploys é sempre ligado.
  const secure = process.env.VERCEL_ENV !== 'development' && process.env.NODE_ENV !== 'development';
  return `Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function setSessionCookie(res: VercelResponse, userId: string) {
  res.setHeader('Set-Cookie', `${COOKIE}=${createSessionToken(userId)}; Max-Age=${MAX_AGE}; ${cookieFlags()}`);
}

export function clearSessionCookie(res: VercelResponse) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; ${cookieFlags()}`);
}

/** Lê o cookie e carrega o usuário do banco (o papel vem sempre do banco, nunca do cookie). */
export async function getSessionUser(req: VercelRequest): Promise<SessionUser | null> {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const uid = verifySessionToken(token);
  if (!uid) return null;
  const rows = await getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(and(eq(users.id, uid), isNotNull(users.passwordHash)))
    .limit(1);
  return rows[0] ?? null;
}

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const checkPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

