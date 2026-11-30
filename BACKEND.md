# Backend de PlanTrabajo

El backend utiliza **Node.js + Express + sqlite3**. La base de datos reside en el equipo que ejecuta el servidor:

`data/plantrabajo.db`

Los clientes se conectan al mismo servidor por HTTP; no necesitan montar ni compartir una carpeta de Windows.

## Puesta en marcha en Windows

Desde la raíz del repositorio:

```powershell
npm install
Copy-Item .env.example .env
```

Edita `.env` y establece un secreto JWT propio. Puedes generarlo con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Copia el resultado en `JWT_SECRET` y luego inicia:

```powershell
npm run dev
```

El servidor Express y Vite comparten el puerto 3000. Para iniciar el backend sin Vite en un despliegue de producción, compila primero la interfaz con `npm run build` y ejecuta `npm start` con `NODE_ENV=production`.

La base de datos y sus archivos WAL están excluidos de Git. No copies `data/plantrabajo.db` al repositorio.

## Cuentas de demostración iniciales

Solo se crean cuando la tabla de usuarios está vacía:

| Perfil | Usuario | Contraseña inicial |
|---|---|---|
| Especialista | carlos@empresa.cu | 1234 |
| Especialista | ana@empresa.cu | 1234 |
| Jefe | jefe@empresa.cu o jefe | jefe |

Cambia las contraseñas de demostración antes de usar el sistema con información real. Las contraseñas se almacenan con bcrypt. Si se encuentra una base de datos anterior de sql.js con contraseñas en texto plano, el servidor las convierte a hashes al iniciar.

El registro público solo crea cuentas de Especialista. Las cuentas de Jefatura no se pueden crear seleccionando un rol desde el formulario público.

## Flujo de planes y permisos

1. El Especialista inicia sesión y guarda el plan como borrador.
2. El borrador se almacena en SQLite con `is_sent_to_boss = 0`.
3. Al pulsar **Enviar al Jefe**, el servidor crea una versión inmutable con `is_sent_to_boss = 1` y asigna el número de versión.
4. El Jefe consulta exclusivamente registros enviados.
5. La revisión, aprobación, observación o rechazo solo puede aplicarse a un plan enviado.

La autorización se valida en el servidor mediante JWT y rol. No se confía en el nombre o rol enviado en el cuerpo de una petición. El Especialista solo puede leer y modificar sus propios borradores; el Jefe no recibe borradores en `/api/bootstrap` y las consultas de planes del Jefe incluyen obligatoriamente `is_sent_to_boss = 1`.

## API principal

Todas las rutas excepto `/api/health`, `/api/auth/login` y `/api/auth/register` requieren:

```
Authorization: Bearer <token>
```

| Método | Ruta | Permiso | Función |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del servidor |
| POST | `/api/auth/login` | Público | Iniciar sesión |
| POST | `/api/auth/register` | Público | Registrar Especialista |
| GET | `/api/bootstrap` | Autenticado | Datos iniciales filtrados por rol |
| GET | `/api/plan/mine?month=...` | Especialista | Leer su borrador o último envío |
| POST | `/api/plan/draft` | Especialista | Guardar borrador |
| POST | `/api/plan/send` | Especialista | Enviar una nueva versión |
| GET | `/api/plans/submitted` | Jefe | Listar planes enviados |
| GET | `/api/plans/:id` | Autenticado | Leer un plan permitido por rol |
| POST | `/api/plan/review` | Jefe | Revisar un plan enviado |
| POST | `/api/plan/delete-month` | Jefe | Eliminar versiones enviadas de un mes |
| POST | `/api/plan/delete-person` | Jefe | Eliminar versiones enviadas de un especialista |
| GET | `/api/db/stats` | Jefe | Estadísticas de SQLite |
| GET | `/api/db/download` | Jefe | Descargar la base de datos |

### Ejemplo de autenticación

```http
POST /api/auth/login
Content-Type: application/json

{
  "identifier": "carlos@empresa.cu",
  "password": "1234"
}
```

La respuesta contiene `token` y un objeto de usuario sin contraseña. Usa ese token como Bearer en las siguientes llamadas.

## Migración y compatibilidad

El servidor abre `data/plantrabajo.db`, la misma ubicación utilizada por la versión anterior basada en sql.js. El formato exportado por sql.js es SQLite y puede abrirse con sqlite3. El backend nuevo conserva las tablas principales de planes, tareas, revisiones y usuarios.

El comando anterior `npx tsx server.ts` sigue funcionando como punto de entrada compatible y ahora carga `server/index.ts`.


## Actualización automática entre equipos

La interfaz consulta `GET /api/bootstrap` cada **5 segundos** mientras la pestaña está visible y hay una sesión autenticada. Si el navegador vuelve a primer plano, realiza una consulta inmediata. No se recarga la página.

Cuando la respuesta del servidor contiene cambios, el servicio actualiza su caché y notifica a los componentes React:
- Jefatura recibe nuevos planes remitidos, revisiones, orientaciones y tareas asignadas.
- Especialistas reciben orientaciones, tareas asignadas y cambios de estado/comentarios de sus planes.
- Los cambios se muestran sin perder la pestaña o los filtros actuales.

Las consultas se pausan mientras la pestaña está oculta, no se solapan entre sí y se posponen mientras hay una escritura pendiente para evitar pisar cambios locales.
