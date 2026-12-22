import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DbService } from '../db/db.service.js';

export interface Sesion {
  sub: string;          // id del usuario
  empresaId: string;
  rol: 'admin' | 'supervisor' | 'cobrador';
  nombre: string;
}

// Usuarios confirmados hace poco: evita una consulta por cada petición (se revisa de nuevo al minuto)
const vigentes = new Map<string, number>();
const VIGENCIA_MS = 60_000;

/**
 * Exige un token válido de un usuario que todavía existe y está activo, y deja la sesión en request.sesion.
 * Así, desactivar a un cobrador le corta el acceso en menos de un minuto, y un token de datos que ya no
 * existen (por ejemplo, tras recargar los datos de prueba) responde 401 y la app pide entrar de nuevo.
 */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly db: DbService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException();
    let sesion: Sesion;
    try {
      sesion = await this.jwt.verifyAsync<Sesion>(token);
    } catch {
      throw new UnauthorizedException();
    }
    const clave = `${sesion.empresaId}:${sesion.sub}`;
    if ((vigentes.get(clave) ?? 0) < Date.now()) {
      const existe = await this.db.conEmpresa(sesion.empresaId, async (db) =>
        (await db.query('SELECT 1 FROM usuario WHERE id = $1 AND activo', [sesion.sub])).rowCount);
      if (!existe) {
        vigentes.delete(clave);
        throw new UnauthorizedException('La sesión ya no es válida, vuelve a entrar');
      }
      vigentes.set(clave, Date.now() + VIGENCIA_MS);
    }
    req.sesion = sesion;
    return true;
  }
}

export const SesionActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Sesion => ctx.switchToHttp().getRequest().sesion,
);

/** Solo admin o supervisor pueden usar el panel de oficina. */
export function exigirOficina(s: Sesion) {
  if (s.rol !== 'admin' && s.rol !== 'supervisor') throw new ForbiddenException('Solo para la oficina');
}
