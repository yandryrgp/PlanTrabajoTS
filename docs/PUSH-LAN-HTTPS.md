# Push API y HTTPS en red local

## 1. Generar claves VAPID
En la carpeta del proyecto:
```powershell
npx web-push generate-vapid-keys
```
Añade las claves al archivo `.env` (no las publiques ni las subas a Git):
```dotenv
VAPID_PUBLIC_KEY=CLAVE_PUBLICA
VAPID_PRIVATE_KEY=CLAVE_PRIVADA
VAPID_SUBJECT=mailto:admin@tu-dominio.local
PORT=3000
JWT_SECRET=un-secreto-largo-y-aleatorio
TLS_CERT_FILE=certs/plantrabajo-cert.pem
TLS_KEY_FILE=certs/plantrabajo-key.pem
```

## 2. HTTPS para dispositivos LAN
Push API no funciona desde un origen HTTP basado en una IP LAN. Usa un certificado emitido por una CA local y confiado por Windows y Android. Con mkcert, en el PC servidor:
```powershell
mkcert -install
New-Item -ItemType Directory -Force certs
mkcert -cert-file certs/plantrabajo-cert.pem -key-file certs/plantrabajo-key.pem 192.168.1.100 plantrabajo.home.arpa localhost 127.0.0.1
```
Sustituye la IP por la IP fija/reservada del servidor. Configura `plantrabajo.home.arpa` para resolver a esa IP en la red (DNS local o archivo hosts de cada equipo). En el servidor, ejecuta `mkcert -CAROOT` para localizar la CA. En cada PC Windows cliente, importa únicamente `rootCA.pem` mediante `certmgr.msc` > Entidades de certificación raíz de confianza > Certificados > Importar. En Android, copia únicamente `rootCA.pem` al teléfono e instálalo desde Ajustes > Seguridad > Cifrado y credenciales > Instalar un certificado > Certificado de CA. No copies `rootCA-key.pem` ni la clave TLS privada. La CA raíz privada debe permanecer protegida en el servidor.

## 3. Instalar y ejecutar
```powershell
npm install
npm run dev
```
Abre `https://plantrabajo.home.arpa:3000` desde Windows y Android. Acepta notificaciones y registra cada dispositivo desde su navegador/PWA. El navegador debe confiar en el certificado.

## Notas
- Las suscripciones se guardan en SQLite asociadas al usuario autenticado.
- El servidor envía Push para planes enviados, revisiones, orientaciones y tareas asignadas.
- Los endpoints caducados (404/410) se eliminan automáticamente.
- Si VAPID no está configurado, el servidor sigue arrancando, pero Push queda desactivado.
- No compartas `.env`, la clave privada VAPID ni la clave privada TLS.
