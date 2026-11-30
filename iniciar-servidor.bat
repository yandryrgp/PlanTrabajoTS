@echo off
chcp 65001 >nul
echo ========================================================
echo   PlanTrabajo - Instalador y Servidor para Red Local
echo ========================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js no está instalado en este equipo.
    echo Por favor descargue e instale Node.js (versión 18 o superior) desde https://nodejs.org/
    echo Luego vuelva a ejecutar este archivo.
    pause
    exit /b 1
)

echo [1/3] Verificando dependencias de Node.js...
if not exist "node_modules" (
    call npm install --production=false
) else (
    echo Dependencias ya instaladas.
)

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
pause
