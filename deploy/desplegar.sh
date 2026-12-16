#!/bin/sh
# Despliega la última versión de main en el VPS.
# Uso desde tu PC: sh deploy/desplegar.sh
# En el VPS el repo vive en /opt/cobros-express (git clone del repo de GitHub).
set -e
ssh dany-vps 'set -e
  cd /opt/cobros-express
  git pull --ff-only
  cd deploy
  sudo docker compose build api web
  sudo docker compose --profile tools run --rm migrate
  sudo docker compose up -d api web
  sudo docker image prune -f >/dev/null
  sudo docker compose ps'
