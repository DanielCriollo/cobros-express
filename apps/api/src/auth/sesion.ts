import {
  CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export interface Sesion {
  sub: string;          // id del usuario
  empresaId: string;
  rol: 'admin' | 'supervisor' | 'cobrador';
  nombre: string;
}

/** Exige un token válido y deja la sesión en request.sesion */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      req.sesion = await this.jwt.verifyAsync<Sesion>(token);
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

export const SesionActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Sesion => ctx.switchToHttp().getRequest().sesion,
);
