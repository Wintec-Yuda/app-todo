import type { CookieOptions, Request, Response } from 'express';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS, type TokenPair } from './token.service.js';

/**
 * Cara token dikirim ke client (docs/api.md):
 * - web: cookie httpOnly, SameSite=Lax; body tanpa token.
 * - mobile (header `X-Client: mobile`): token di body; mobile mengirim access token di
 *   header `Authorization: Bearer` dan refresh token di body.
 */
export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
/** Refresh token hanya dikirim browser ke /v1/auth (refresh dan logout), tidak ke setiap request. */
export const REFRESH_COOKIE_PATH = '/v1/auth';

export function isMobile(req: Request): boolean {
  return req.get('x-client')?.trim().toLowerCase() === 'mobile';
}

function baseCookie(secure: boolean): CookieOptions {
  // Secure hanya kalau web dibuka lewat https; di http lokal cookie Secure tidak akan terkirim.
  return { httpOnly: true, sameSite: 'lax', secure };
}

export function setSessionCookies(res: Response, tokens: TokenPair, secure: boolean): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseCookie(secure),
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseCookie(secure),
    path: REFRESH_COOKIE_PATH,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearSessionCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseCookie(secure), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseCookie(secure), path: REFRESH_COOKIE_PATH });
}

function cookie(req: Request, name: string): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** Access token dari header Bearer (mobile) atau cookie (web). */
export function readAccessToken(req: Request): string | undefined {
  const header = req.get('authorization');
  if (header) {
    const [scheme, token] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
  }
  return cookie(req, ACCESS_COOKIE);
}

/** Refresh token dari body (mobile) atau cookie (web). */
export function readRefreshToken(req: Request, bodyToken: string | undefined): string | undefined {
  return isMobile(req) ? bodyToken : cookie(req, REFRESH_COOKIE);
}
