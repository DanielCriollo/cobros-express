# Cobros Express

SaaS multiempresa de cobranza en campo: rutas diarias para cobradores, app Android para registrar visitas y pagos (funciona sin internet), y panel de seguimiento para el administrador.

Plan completo (stack, arquitectura, roadmap): https://claude.ai/artifact/UtCf15qHt6XpkA5QcCw9ci

## Estructura

| Carpeta | Qué es |
| --- | --- |
| `apps/api` | API NestJS (TypeScript). REST en `/api`, luego Socket.IO |
| `apps/web` | Panel admin Next.js |
| `apps/mobile` | App del cobrador, React Native con Expo (Android y navegador en `/app`) |
| `packages/db` | Migraciones SQL, script de migración y datos de prueba |
| `deploy` | Docker Compose, nginx y script de despliegue para el VPS |

## Desarrollo local

Requisitos: Node 22, pnpm 10 (`corepack enable`), Docker.

```bash
pnpm install
pnpm dev:db          # PostgreSQL + PostGIS (puerto 5433) y Redis (6380)
pnpm db:migrate      # crea tablas, RLS y el rol cobros_app
pnpm db:seed         # empresa "demo": 60 días de operación simulada en Pasto, 900 clientes, 12 cobradores
pnpm dev:api         # http://localhost:3000/api/salud
pnpm dev:web         # http://localhost:3001  (reenvía /api a la API)
pnpm dev:mobile      # Expo; copiar apps/mobile/.env.example a .env con la IP de tu PC
```

Acceso de prueba: empresa `demo`, `admin@demo.co` / `demo1234` (también `supervisor@demo.co`). Cobradores: `cobrador1@demo.co` a `cobrador12@demo.co`, misma clave.

El seed simula la operación día a día: ventas a crédito con cuotas semanales, quincenales y mensuales; clientes puntuales,
irregulares y morosos; visitas con su resultado, pagos con recibo consecutivo por cobrador, algunas anulaciones, cierres de
caja con faltantes ocasionales, ausencias con reasignación, el recorrido GPS de hoy y la agenda de los próximos días.
Cada vez que corre, borra y recrea solo la empresa `demo`. El volumen se ajusta con variables de entorno:

```bash
SEED_CLIENTES=900 SEED_COBRADORES=12 SEED_DIAS_HISTORIA=60 SEED_DIAS_FUTURO=14 pnpm db:seed
```

## Multiempresa

Todas las tablas llevan `empresa_id` y tienen Row Level Security. La API se conecta con el rol `cobros_app` (no es dueño de las tablas), y toda consulta de negocio pasa por `DbService.conEmpresa(empresaId, fn)`, que fija `app.empresa_id` en la transacción. Sin eso, las tablas se ven vacías. La configuración de cada empresa (etiquetas, resultados de visita, regla de asignación, horario, recibo) vive en `empresa.config` (JSONB).

## Despliegue (VPS)

Mismo patrón que Home Express: el repo vive en `/opt/cobros-express`, los contenedores escuchan solo en `127.0.0.1` (API 8091, panel 8092) y el nginx del servidor publica `https://cobros.forcefilters.com`.

Primera vez en el VPS:

```bash
sudo git clone https://github.com/DanielCriollo/cobros-express /opt/cobros-express
cd /opt/cobros-express/deploy
sudo cp .env.example .env    # y llenar con claves aleatorias: openssl rand -base64 32 | tr -d '/+='
sudo docker compose build
sudo docker compose up -d postgres redis
sudo docker compose --profile tools run --rm migrate
sudo docker compose --profile tools run --rm seed
sudo docker compose up -d api web
# nginx: primero deploy/nginx-http.conf, certbot --webroot, luego deploy/cobros.forcefilters.com.conf
```

Actualizaciones desde tu PC (recomendado): `sh deploy/desplegar-sin-compilar.sh [api web app]`. Construye las imágenes en
tu PC (necesita Docker), las envía por SSH y en el VPS solo carga, migra y reinicia. Compilar en el VPS (2 GB de RAM) llena
la memoria y el swap. Antes, actualiza el código del VPS (`git pull`) para que migraciones y compose coincidan.

Alternativa sin Docker en el PC: `sh deploy/desplegar.sh` (hace `git pull`, construye en el VPS, migra y reinicia).

## Direcciones

- Panel de oficina: https://cobros.forcefilters.com (cobros de hoy, mapa en vivo, cierre de caja)
- App del cobrador en el navegador: https://cobros.forcefilters.com/app
- API: https://cobros.forcefilters.com/api

## APK para Android

```bash
cd apps/mobile
npx eas-cli@latest login          # cuenta gratuita de Expo
npx eas-cli@latest build -p android --profile preview
```

EAS compila en la nube y entrega un enlace para descargar el `.apk`, que se instala directo en los teléfonos (sin Play Store). El GPS en segundo plano solo funciona en el APK; en el navegador la ubicación se envía mientras la página esté abierta.
