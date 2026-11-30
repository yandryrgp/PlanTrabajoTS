@echo off
chcp 65001 >nul
echo ========================================================
echo   PlanTrabajo - Servidor Independiente (.exe)
echo ========================================================
echo.

if not exist "plantrabajo-server.exe" (
    echo [ERROR] No se encuentra plantrabajo-server.exe en esta carpeta.
    echo Asegúrese de colocar el ejecutable junto a sus recursos.
    pause
    exit /b 1
)

echo [1/1] Iniciando servidor PlanTrabajo...
echo.
echo ========================================================
echo   Servidor activo.
echo   - En este PC abre: http://localhost:3000
echo   - O en la red local usa: https://<IP-DE-ESTE-PC>:3443
echo   (Para cerrar el servidor, cierre esta ventana o presione Ctrl+C)
echo ========================================================
echo.

set PORT=3000
set HTTPS_PORT=3443
set NODE_ENV=production

plantrabajo-server.exe
pause
