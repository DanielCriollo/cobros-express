import {
  BadRequestException, Body, ConflictException, Controller, NotFoundException, Param, ParseUUIDPipe, Post,
  UnprocessableEntityException, UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service.js';
import { Sesion, SesionActual, SesionGuard } from '../auth/sesion.js';
import { aplicarPago, PagoInvalido } from './aplicar-pago.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPLOADS_DIR = process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads');

interface PagoDto {
  id: string;
  valor: number;
  numero_recibo: string;
  recibido_en: string;
}

interface VisitaDto {
  id: string;                 // UUID generado en el teléfono
  tarea_id: string;
  registrada_en: string;      // ISO, hora del teléfono
  lat?: number | null;
  lon?: number | null;
  resultado: string;          // catálogo de la empresa (empresa.config.resultados_visita)
  nota?: string | null;
  promesa_fecha?: string | null;
  promesa_valor?: number | null;
  pago?: PagoDto | null;
}

export interface RespuestaVisita {
  visita_id: string;
  tarea_estado: string;
  pago: null | {
    id: string;
    numero_recibo: string;
    valor: number;
    saldo: number;
    cuotas: Array<{ numero: number; valor: number }>;
  };
}

@Controller('visitas')
@UseGuards(SesionGuard)
export class VisitasController {
  constructor(private readonly db: DbService) {}

  /**
   * POST /api/visitas
   * Registra una visita y, si hubo, el pago. Es idempotente: si el teléfono reenvía
   * la misma visita (mismo id) por mala señal, devuelve el resultado original sin duplicar.
   */
  @Post()
  async registrar(@SesionActual() s: Sesion, @Body() dto: VisitaDto): Promise<RespuestaVisita> {
    validar(dto);
    try {
      return await this.db.conEmpresa(s.empresaId, async (db) => {
        const previa = await leerVisita(db, dto.id);
        if (previa) return previa;

        const { rows: [tarea] } = await db.query(
          `SELECT t.id, t.cliente_id, t.cuenta_id, t.cobrador_id, t.valor_esperado, t.fecha::text,
                  (now() AT TIME ZONE 'America/Bogota')::date::text AS hoy
           FROM tarea_cobro t WHERE t.id = $1 FOR UPDATE`,
          [dto.tarea_id],
        );
        if (!tarea) throw new NotFoundException('La tarea no existe');

        const punto = dto.lat != null && dto.lon != null
          ? `SRID=4326;POINT(${Number(dto.lon)} ${Number(dto.lat)})` : null;

        await db.query(
          `INSERT INTO visita (id, empresa_id, tarea_id, cobrador_id, registrada_en, ubicacion, resultado, nota,
             promesa_fecha, promesa_valor)
           VALUES ($1, $2, $3, $4, $5, $6::geography, $7, $8, $9, $10)`,
          [dto.id, s.empresaId, tarea.id, s.sub, dto.registrada_en, punto, dto.resultado, dto.nota ?? null,
           dto.promesa_fecha ?? null, dto.promesa_valor ?? null],
        );

        // Si la tarea se había reasignado mientras el cobrador estaba sin señal, el pago se acepta
        // igual (el dinero manda) y queda en la auditoría para que el admin lo revise.
        if (s.rol === 'cobrador' && tarea.cobrador_id && tarea.cobrador_id !== s.sub) {
          await db.query(
            `INSERT INTO auditoria (empresa_id, usuario_id, accion, entidad, entidad_id, despues)
             VALUES ($1, $2, 'visita_en_tarea_de_otro_cobrador', 'tarea_cobro', $3, $4)`,
            [s.empresaId, s.sub, tarea.id, { visita_id: dto.id, cobrador_asignado: tarea.cobrador_id }],
          );
        }

        let estado: string;
        if (dto.pago) {
          if (!tarea.cuenta_id) throw new UnprocessableEntityException('La tarea no tiene una cuenta para aplicar el pago');
          await db.query(
            `INSERT INTO pago (id, empresa_id, cuenta_id, visita_id, cobrador_id, valor, numero_recibo, recibido_en, ubicacion)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::geography)`,
            [dto.pago.id, s.empresaId, tarea.cuenta_id, dto.id, s.sub, dto.pago.valor, dto.pago.numero_recibo,
             dto.pago.recibido_en, punto],
          );
          await aplicarPago(db, s.empresaId, dto.pago.id, tarea.cuenta_id, dto.pago.valor, tarea.hoy);
          const esperado = Number(tarea.valor_esperado ?? 0);
          estado = dto.pago.valor >= esperado ? 'cobrado' : 'abono';
        } else if (dto.promesa_fecha) {
          estado = 'promesa';
          // La promesa genera una tarea para ese día, al mismo cobrador
          await db.query(
            `INSERT INTO tarea_cobro (empresa_id, fecha, tipo, cliente_id, cuenta_id, cobrador_id, prioridad,
               valor_esperado, nota, creado_por)
             VALUES ($1, $2, 'promesa', $3, $4, $5, 1, $6, 'Promesa de pago', $7)`,
            [s.empresaId, dto.promesa_fecha, tarea.cliente_id, tarea.cuenta_id, tarea.cobrador_id ?? s.sub,
             dto.promesa_valor ?? tarea.valor_esperado, s.sub],
          );
        } else {
          estado = 'no_pago';
        }
        await db.query('UPDATE tarea_cobro SET estado = $1, actualizado_en = now() WHERE id = $2', [estado, tarea.id]);
        return (await leerVisita(db, dto.id))!;
      });
    } catch (e) {
      if (e instanceof PagoInvalido) throw new UnprocessableEntityException(e.message);
      const pgErr = e as { code?: string; constraint?: string };
      if (pgErr.code === '23505' && pgErr.constraint === 'pago_empresa_id_numero_recibo_key') {
        throw new ConflictException('Ese número de recibo ya existe');
      }
      if (pgErr.code === '23505') {
        // Dos envíos simultáneos de la misma visita: devolver la que quedó guardada
        const previa = await this.db.conEmpresa(s.empresaId, (db) => leerVisita(db, dto.id));
        if (previa) return previa;
      }
      throw e;
    }
  }

  /** POST /api/visitas/:id/evidencia  (multipart, campo "foto", JPG o PNG hasta 5 MB) */
  @Post(':id/evidencia')
  @UseInterceptors(FileInterceptor('foto', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async evidencia(
    @SesionActual() s: Sesion,
    @Param('id', new ParseUUIDPipe()) id: string,
    @UploadedFile() foto?: { buffer: Buffer; mimetype: string },
  ) {
    if (!foto) throw new BadRequestException('Falta la foto');
    const ext = foto.mimetype === 'image/png' ? 'png' : foto.mimetype === 'image/jpeg' ? 'jpg' : null;
    if (!ext) throw new BadRequestException('La foto debe ser JPG o PNG');
    return this.db.conEmpresa(s.empresaId, async (db) => {
      const { rowCount } = await db.query('SELECT 1 FROM visita WHERE id = $1', [id]);
      if (!rowCount) throw new NotFoundException('La visita no existe');
      const dir = join(UPLOADS_DIR, s.empresaId);
      await mkdir(dir, { recursive: true });
      const nombre = `${id}.${ext}`;
      await writeFile(join(dir, nombre), foto.buffer);
      const ruta = `${s.empresaId}/${nombre}`;
      await db.query('UPDATE visita SET foto_url = $1 WHERE id = $2', [ruta, id]);
      await db.query('UPDATE pago SET evidencia_url = $1 WHERE visita_id = $2', [ruta, id]);
      return { ok: true };
    });
  }
}

function validar(d: VisitaDto) {
  if (!d || !UUID.test(d.id ?? '') || !UUID.test(d.tarea_id ?? '')) throw new BadRequestException('id y tarea_id deben ser UUID');
  if (!d.resultado || typeof d.resultado !== 'string') throw new BadRequestException('Falta el resultado de la visita');
  if (Number.isNaN(Date.parse(d.registrada_en))) throw new BadRequestException('registrada_en no es una fecha válida');
  if (d.pago) {
    const p = d.pago;
    if (!UUID.test(p.id ?? '')) throw new BadRequestException('pago.id debe ser UUID');
    if (!Number.isInteger(p.valor) || p.valor <= 0) throw new BadRequestException('El valor del pago debe ser un entero mayor que 0');
    if (!p.numero_recibo) throw new BadRequestException('Falta el número de recibo');
    if (Number.isNaN(Date.parse(p.recibido_en))) throw new BadRequestException('recibido_en no es una fecha válida');
  }
  if (d.promesa_fecha && !/^\d{4}-\d{2}-\d{2}$/.test(d.promesa_fecha)) throw new BadRequestException('promesa_fecha debe ser AAAA-MM-DD');
}

async function leerVisita(db: PoolClient, id: string): Promise<RespuestaVisita | null> {
  const { rows: [v] } = await db.query(
    `SELECT v.id, t.estado AS tarea_estado, p.id AS pago_id, p.numero_recibo, p.valor::int AS valor, p.cuenta_id
     FROM visita v JOIN tarea_cobro t ON t.id = v.tarea_id
     LEFT JOIN pago p ON p.visita_id = v.id AND p.estado = 'valido'
     WHERE v.id = $1`,
    [id],
  );
  if (!v) return null;
  if (!v.pago_id) return { visita_id: v.id, tarea_estado: v.tarea_estado, pago: null };
  const { rows: cuotas } = await db.query(
    `SELECT q.numero, a.valor::int AS valor FROM pago_aplicacion a JOIN cuota q ON q.id = a.cuota_id
     WHERE a.pago_id = $1 ORDER BY q.numero`,
    [v.pago_id],
  );
  const { rows: [s] } = await db.query(
    'SELECT coalesce(sum(valor - valor_pagado), 0)::int AS saldo FROM cuota WHERE cuenta_id = $1',
    [v.cuenta_id],
  );
  return {
    visita_id: v.id,
    tarea_estado: v.tarea_estado,
    pago: { id: v.pago_id, numero_recibo: v.numero_recibo, valor: v.valor, saldo: s.saldo, cuotas },
  };
}
