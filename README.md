# PlanTrabajo - Manual Técnico y de Instalación

**PlanTrabajo** es una aplicación web full-stack moderna para la gestión, supervisión, evaluación y asignación de planes de trabajo mensuales entre Jefatura y Especialistas, con persistencia en SQLite y soporte para notificaciones Push en tiempo real.

---

## 📁 Estructura del Proyecto Organizada

```text
/
├── data/                  # Base de datos SQLite y certificados TLS/CA locales
├── docs/                  # Documentación técnica adicional (Push y HTTPS)
├── public/                # Activos estáticos, PWA manifest, service worker y iconos PNG
├── server/                # Servidor backend (Express, Web Push, SQLite, autenticación JWT)
│   ├── index.ts           # Punto de entrada principal del servidor API
│   └── tls.ts             # Gestión automática de certificados TLS y autoridades de certificación CA
├── src/                   # Código fuente frontend (React + Tailwind CSS)
│   ├── components/        # Vistas de Jefe, Especialista, Dashboard, analíticas y modales
│   ├── services/          # Clientes API y sincronización con SQLite
│   ├── utils/             # Utilidades de exportación PDF, parseo de duración y fechas
│   ├── App.tsx            # Componente raíz y enrutamiento de vistas
│   └── main.tsx           # Inicializador de React y registro de Service Worker
├── INSTALL-SERVER.md      # Guía de instalación y despliegue en servidor LAN
├── BACKEND.md             # Documentación de rutas API y esquema de base de datos
├── PUSH-LAN-HTTPS.md      # Guía detallada para HTTPS y Push en red local
├── iniciar-servidor.bat   # Script automático para iniciar el servidor en Windows
├── iniciar-servidor.sh    # Script automático para iniciar el servidor en Linux / macOS
├── launch-exe.bat         # Lanzador para el ejecutable autónomo (.exe)
├── package.json           # Dependencias y scripts de compilación
└── tsconfig.json          # Configuración de TypeScript
```

---

## 🚀 Opciones de Despliegue

### 1. Entorno de Desarrollo (IA Studio / Local)
```bash
npm install
npm run dev
```

### 2. Despliegue en Red Local (Otra PC Servidor con Node.js)
1. Copia la carpeta del proyecto al PC servidor.
2. Ejecuta **`iniciar-servidor.bat`** (Windows) o **`./iniciar-servidor.sh`** (Linux/Mac).
3. Accede desde otros equipos de la red mediante `https://<IP-DEL-SERVIDOR>:3443`.

### 3. Ejecutable Autónomo sin Node.js (`.exe`)
1. Genera el ejecutable con:
   ```bash
   npm run build:exe
   ```
2. Ejecuta **`launch-exe.bat`** junto al binario generado.

---

## 🔔 Notificaciones Push y del Sistema (Windows y Android)
- Soporta Web Push mediante VAPID y notificaciones nativas del sistema operativo en Windows y Android.
- Incluye el generador automático de certificados CA local para garantizar contextos seguros en IPs de red local.
