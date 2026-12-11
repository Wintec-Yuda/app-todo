import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { readAccessToken } from './session-transport.js';
import { TokenService, unauthorized } from './token.service.js';

export interface AuthUser {
  id: string;
}

type AuthedRequest = Request & { user?: AuthUser };

/**
 * Untuk endpoint "Perlu token: Ya". Token tidak ada, salah, atau habis -> 401 UNAUTHORIZED,
 * lalu client memanggil /auth/refresh sekali dan mengulang request.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly tokens: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = readAccessToken(req);
    const payload = token ? await this.tokens.verifyAccessToken(token) : null;
    if (!payload) throw unauthorized();
    req.user = { id: payload.sub };
    return true;
  }
}

/** User dari access token. Hanya dipakai bersama AccessTokenGuard. */
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): AuthUser => {
  const user = context.switchToHttp().getRequest<AuthedRequest>().user;
  if (!user) throw unauthorized();
  return user;
});
