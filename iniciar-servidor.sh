#!/usr/bin/env bash
set -e

echo "========================================================"
echo "  PlanTrabajo - Instalador y Servidor para Red Local (Linux/Mac)"
echo "========================================================"
echo

if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js no está instalado en este equipo."
    echo "Instale Node.js (v18 o superior) y vuelva a ejecutar este script."
    exit 1
fi

echo "[1/3] Verificando dependencias..."
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "Dependencias ya instaladas."
fi

echo "[2/3] Compilando aplicación..."
npm run build

echo "[3/3] Iniciando servidor PlanTrabajo..."
echo "--------------------------------------------------------"
echo "  Acceso local: http://localhost:3000"
echo "  Acceso HTTPS LAN: https://<IP-DE-ESTE-PC>:3443"
echo "--------------------------------------------------------"

export NODE_ENV=production
export PORT=3000
export HTTPS_PORT=3443

npx tsx server/index.ts
