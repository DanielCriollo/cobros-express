#!/bin/sh
# Despliega sin compilar en el VPS: las imágenes se construyen en este equipo (necesita Docker)
# y se envían comprimidas por SSH. El VPS solo las carga, migra y reinicia los servicios.
# Así el VPS (2 GB de RAM) no sufre los picos de memoria de compilar Next.js y Expo.
#
# Uso desde la raíz del repo, con main ya actualizado y subido a GitHub:
#   sh deploy/desplegar-sin-compilar.sh            # api, web y app
#   sh deploy/desplegar-sin-compilar.sh web        # solo lo que cambió
#
# El código del VPS se actualiza aparte (git pull o bundle) para que migraciones y compose coincidan.
set -e
SERVICIOS=${*:-"api web app"}
IMAGENES=""
for s in $SERVICIOS; do IMAGENES="$IMAGENES cobros-$s"; done

echo "Construyendo en este equipo: $SERVICIOS"
docker compose -f deploy/docker-compose.yml build $SERVICIOS

echo "Enviando imágenes al VPS:$IMAGENES"
docker save $IMAGENES | gzip -1 | ssh dany-vps 'gunzip | sudo docker load'

ssh dany-vps "set -e
  cd /opt/cobros-express/deploy
  sudo docker compose --profile tools run --rm migrate
  sudo docker compose up -d --no-build $SERVICIOS
  sudo docker image prune -f >/dev/null
  sudo docker compose ps"
