import { Body, Controller, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DbService } from '../db/db.service.js';
import { verificarClave } from './clave.js';
import { Sesion } from './sesion.js';

interface LoginDto { empresa: string; email: string; clave: string }

@Controller('auth')
export class AuthController {
  constructor(private readonly db: DbService, private readonly jwt: JwtService) {}

  /** POST /api/auth/login  { empresa: "demo", email, clave } */
  @Post('login')
  async login(@Body() dto: LoginDto) {
    const { rows } = await this.db.pool.query(
      'SELECT id, empresa_id, nombre, rol, clave_hash FROM buscar_usuario_login($1, $2)',
      [dto?.empresa ?? '', dto?.email ?? ''],
    );
    const u = rows[0];
    if (!u?.clave_hash || !verificarClave(dto.clave ?? '', u.clave_hash)) {
      throw new UnauthorizedException('Empresa, correo o clave incorrectos');
    }
    const sesion: Sesion = { sub: u.id, empresaId: u.empresa_id, rol: u.rol, nombre: u.nombre };
    return { token: await this.jwt.signAsync(sesion), usuario: sesion };
  }
}
