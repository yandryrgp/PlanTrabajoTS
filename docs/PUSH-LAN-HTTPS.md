# Push API y HTTPS en red local

## 1. Funcionamiento automático (sin `.env`)
Al iniciar el servidor:
- **Claves VAPID**: si no están definidas en variables de entorno, PlanTrabajo genera automáticamente un par de claves VAPID y las guarda en SQLite (`app_settings`).
- **HTTPS automático en puerto `3443`** (cuando OpenSSL está disponible): se crea una autoridad certificadora local (`data/certs/plantrabajo-ca.crt`) y un certificado de servidor con `localhost`, el nombre del equipo y las IPs de red local detectadas.
- Si accedes por HTTP desde una IP LAN (`http://192.168.x.x:3000`), la barra de avisos ofrece el botón **Abrir por HTTPS (:3443)** y la descarga de **plantrabajo-ca.crt**.

## 2. Instalar la confianza del certificado en los dispositivos LAN
Para que Windows, macOS o Android acepten el Service Worker y las notificaciones Push por HTTPS sin errores de certificado:
- Descarga `plantrabajo-ca.crt` desde la barra de notificaciones o desde **Seguridad de Jefatura**.
- **Windows**: abre `certmgr.msc` → *Entidades de certificación raíz de confianza* → *Certificados* → *Importar* → selecciona `plantrabajo-ca.crt`.
- **Android**: *Ajustes* → *Seguridad* → *Cifrado y credenciales* → *Instalar un certificado* → *Certificado de CA* → selecciona `plantrabajo-ca.crt`.
- No compartas los archivos privados (`plantrabajo-ca.key`, `plantrabajo-key.pem`).

## 3. Usar HTTPS directamente en el puerto principal (`3000`) o certificados `mkcert`
Si prefieres usar HTTPS directamente en el puerto `3000` (en lugar del puerto secundario `3443`):
- Coloca `certs/plantrabajo-cert.pem` y `certs/plantrabajo-key.pem` en la carpeta del proyecto (por ejemplo con `mkcert`), **o**
- Inicia el servidor con `PLANTRABAJO_HTTPS=true` (en entorno local/LAN).
- También puedes personalizar `HTTPS_PORT` (por defecto `3443`) o desactivar el puerto secundario con `HTTPS_PORT=0`.
