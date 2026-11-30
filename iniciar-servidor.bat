@echo off
chcp 65001 >nul
echo ========================================================
echo   PlanTrabajo - Instalador y Servidor para Red Local
echo ========================================================
echo.

echo [2/3] Compilando aplicación web (Vite)...
call npm run build

echo [3/3] Iniciando servidor PlanTrabajo en red local...
echo.
echo ========================================================
echo   El servidor está activo.
echo   - En este PC abre: http://localhost:3000
echo   - O en la red local usa: https://<IP-DE-ESTE-PC>:3443
echo   (Para detener el servidor presione Ctrl+C)
echo ========================================================
echo.

set NODE_ENV=production
set PORT=3000
set HTTPS_PORT=3443

npx tsx server/index.ts

