# Guía para Instalar y Ejecutar PlanTrabajo en otra PC (Servidor LAN)

Para desplegar PlanTrabajo en un ordenador servidor dentro de tu red local (por ejemplo, en un PC de la oficina que actúe como servidor para que los especialistas accedan por IP), sigue estos sencillos pasos:

## 1. Requisitos previos en el PC Servidor
1. Instalar **Node.js** (versión 18 o superior) desde [nodejs.org](https://nodejs.org/).
2. Copiar la carpeta completa del proyecto `PlanTrabajo` en el ordenador servidor.

## 2. Instalación y Ejecución Automática
### En Windows:
- Haz doble clic en el archivo **`iniciar-servidor.bat`** ubicado en la raíz del proyecto.
- El script verificará las dependencias, compilará la aplicación automáticamente y dejará el servidor en marcha.

### En Linux o macOS:
- Abre la terminal en la carpeta del proyecto y ejecuta:
  ```bash
  chmod +x iniciar-servidor.sh
  ./iniciar-servidor.sh
  ```

## 3. Acceso desde la Red Local
- **En el propio servidor**: Abre tu navegador y entra a `http://localhost:3000` (o `https://localhost:3443`).
- **Desde los equipos de los especialistas**:
  - Abre el navegador (Chrome o Edge) e ingresa mediante la IP fija del servidor, por ejemplo:
    `https://192.168.1.100:3443`
  - *Nota sobre notificaciones Push*: Descarga el certificado raíz `plantrabajo-ca.crt` desde el panel de **Seguridad de Jefatura** e instálalo en los equipos de los especialistas (en el almacén de confianza de Windows con `certmgr.msc` o como certificado de CA en Android) para que las notificaciones Push y el Service Worker funcionen sin advertencias de seguridad.

## 4. Persistencia de Datos
- Todos los planes de trabajo, usuarios, tareas y configuraciones se almacenan automáticamente en la base de datos SQLite local (`/data/plantrabajo.db`).
- Para hacer copias de seguridad, simplemente respalda el archivo `data/plantrabajo.db`.
