import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DbModule } from './db/db.module.js';
import { AuthController } from './auth/auth.controller.js';
import { SaludController } from './salud/salud.controller.js';
import { TareasController } from './tareas/tareas.controller.js';
import { VisitasController } from './visitas/visitas.controller.js';
import { YoController } from './yo/yo.controller.js';

@Module({
  imports: [
    DbModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'solo-desarrollo',
      signOptions: { expiresIn: '12h' },
    }),
  ],
  controllers: [SaludController, AuthController, YoController, TareasController, VisitasController],
})
export class AppModule {}
