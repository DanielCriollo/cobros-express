import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DbModule } from './db/db.module.js';
import { AuthController } from './auth/auth.controller.js';
import { SaludController } from './salud/salud.controller.js';
import { TareasController } from './tareas/tareas.controller.js';
import { GeneradorTareas } from './tareas/generador.service.js';
import { VisitasController } from './visitas/visitas.controller.js';
import { YoController } from './yo/yo.controller.js';
import { CierresController, PagosController } from './cierres/cierres.controller.js';
import { PosicionesController } from './posiciones/posiciones.controller.js';
import { TableroController } from './tablero/tablero.controller.js';
import { CuentasController } from './cuentas/cuentas.controller.js';
import { CobradoresController } from './cobradores/cobradores.controller.js';

@Module({
  imports: [
    DbModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'solo-desarrollo',
      signOptions: { expiresIn: '12h' },
    }),
  ],
  controllers: [SaludController, AuthController, YoController, TareasController, VisitasController,
    PosicionesController, CierresController, PagosController, TableroController, CuentasController,
    CobradoresController],
  providers: [GeneradorTareas],
})
export class AppModule {}
