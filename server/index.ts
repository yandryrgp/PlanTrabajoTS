// Deshabilitado temporalmente por solicitud del usuario: no cargar .env por ahora
// import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import sqlite3 from 'sqlite3';
import { open, type Database } from 'sqlite';
import { createServer as createViteServer } from 'vite';
import { createServer as createHttpsServer, type Server as HttpsServer } from 'node:https';
import webpush from 'web-push';
import { resolveTlsAssets, generateOrUpdateLocalCerts, getLocalCaCertPath, type TlsAssets } from './tls.ts';

const PORT = Number(
  process.env.PLANTRABAJO_PORT ||
  (process.env.PORT && process.env.PORT !== (process.env.NGINX_PORT || '8080') ? process.env.PORT : 3000)
);
// La base de datos debe ser independiente del directorio desde el que se inicia Node.
// Así, accesos directos, servicios e instaladores siempre abren el mismo archivo SQLite.
const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.resolve(process.env.PLANTRABAJO_DATA_DIR || path.join(APP_ROOT, 'data'));
const DB_PATH = path.join(DATA_DIR, 'plantrabajo.db');
const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_THIS_SECRET_BEFORE_DEPLOYMENT';
const TOKEN_TTL = '12h';
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:admin@plantrabajo.app').trim();
let activeVapidPublicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
let activeVapidPrivateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
let PUSH_ENABLED = false;

let activeTlsAssets: TlsAssets | null = null;
let activeHttpsServer: HttpsServer | null = null;
let activeHttpsPort: number | null = null;
let primaryIsHttps = false;

function hasValidVapidPair(pub: string, priv: string): boolean {
  return Boolean(
    pub &&
    priv &&
    !pub.startsWith('REPLACE_') &&
    !priv.startsWith('REPLACE_')
  );
}

async function ensureVapidConfig() {
  if (!hasValidVapidPair(activeVapidPublicKey, activeVapidPrivateKey)) {
    const storedPub = await db.get<{ value: string }>("SELECT value FROM app_settings WHERE key='vapid_public_key'");
    const storedPriv = await db.get<{ value: string }>("SELECT value FROM app_settings WHERE key='vapid_private_key'");
    if (storedPub?.value && storedPriv?.value && hasValidVapidPair(storedPub.value, storedPriv.value)) {
      activeVapidPublicKey = storedPub.value;
      activeVapidPrivateKey = storedPriv.value;
    } else {
      const generated = webpush.generateVAPIDKeys();
      activeVapidPublicKey = generated.publicKey;
      activeVapidPrivateKey = generated.privateKey;
      await db.run("INSERT OR REPLACE INTO app_settings(key,value) VALUES('vapid_public_key',?)", activeVapidPublicKey);
      await db.run("INSERT OR REPLACE INTO app_settings(key,value) VALUES('vapid_private_key',?)", activeVapidPrivateKey);
    }
  }
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, activeVapidPublicKey, activeVapidPrivateKey);
    PUSH_ENABLED = true;
  } catch (err) {
    console.warn('[Push] Claves VAPID inválidas; Web Push deshabilitado:', err instanceof Error ? err.message : err);
    PUSH_ENABLED = false;
  }
}

type Role = 'jefe' | 'especialista';
interface AuthPayload { id: string; name: string; email: string; role: Role }
interface AuthRequest extends Request { auth?: AuthPayload }

let db: Database;

/**
 * The sqlite package shares one connection across HTTP requests. Keep each
 * BEGIN/COMMIT sequence exclusive so concurrent requests cannot nest it.
 */
let apiRequestTail: Promise<void> = Promise.resolve();

/**
 * All API handlers share one sqlite3 connection. Serialize API requests so
 * reads/writes cannot interleave with an open transaction on that connection.
 */
async function serializeApiRequests(_req: Request, res: Response, next: NextFunction) {
  const previous = apiRequestTail;
  let release!: () => void;
  apiRequestTail = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  let released = false;
  const finish = () => {
    if (released) return;
    released = true;
    release();
  };
  res.once('finish', finish);
  res.once('close', finish);
  next();
}

let transactionTail: Promise<void> = Promise.resolve();

async function withTransaction<T>(operation: () => Promise<T>): Promise<T> {
  const previous = transactionTail;
  let release!: () => void;
  transactionTail = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try {
    await db.run('BEGIN IMMEDIATE');
    try {
      const result = await operation();
      await db.run('COMMIT');
      return result;
    } catch (error) {
      try { await db.run('ROLLBACK'); }
      catch (rollbackError) { console.error('[SQLite] Rollback failed:', rollbackError); }
      throw error;
    }
  } finally {
    release();
  }
}

const now = () => new Date().toISOString();
const slug = (value: string) => value.replace(/[^a-zA-Z0-9-_]/g, '_');
const publicUser = (u: any) => ({
  id: u.id, name: u.name, username: u.username || u.email, email: u.email, role: u.role,
  title: u.title || undefined, department: u.department || undefined,
  createdAt: u.created_at, mustChangePassword: Number(u.must_change_password) === 1,
});

async function initializeDatabase() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = await open({ filename: DB_PATH, driver: sqlite3.Database });
  await db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, username TEXT,
      password TEXT NOT NULL, role TEXT NOT NULL, title TEXT, department TEXT,
      created_at TEXT NOT NULL, must_change_password INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY, specialist_name TEXT NOT NULL, month TEXT NOT NULL,
      schema_version INTEGER DEFAULT 1, status TEXT DEFAULT 'Borrador',
      is_sent_to_boss INTEGER DEFAULT 0, version INTEGER DEFAULT 1,
      sent_at TEXT, created_at TEXT, updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, no INTEGER NOT NULL,
      especialista TEXT NOT NULL, proyecto TEXT NOT NULL, tarea TEXT NOT NULL,
      dia TEXT NOT NULL, dependencia TEXT, assigned_task_id TEXT,
      FOREIGN KEY(plan_id) REFERENCES plans(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS plan_reviews (
      id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, author TEXT NOT NULL,
      date TEXT NOT NULL, comment TEXT NOT NULL, status_change TEXT,
      FOREIGN KEY(plan_id) REFERENCES plans(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS directives (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL,
      date TEXT NOT NULL, priority TEXT NOT NULL, active INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS assigned_tasks (
      id TEXT PRIMARY KEY, target_specialist TEXT NOT NULL, proyecto TEXT NOT NULL,
      tarea TEXT NOT NULL, dia TEXT NOT NULL, dependencia TEXT, created_at TEXT NOT NULL,
      assigned_by TEXT NOT NULL, priority TEXT DEFAULT 'normal'
    );
    CREATE TABLE IF NOT EXISTS template_tasks (
      id TEXT PRIMARY KEY, proyecto TEXT NOT NULL, tarea TEXT NOT NULL,
      dia TEXT NOT NULL, dependencia TEXT
    );
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL, auth TEXT NOT NULL, user_agent TEXT,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id);
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, message TEXT NOT NULL,
      date TEXT NOT NULL, is_read INTEGER DEFAULT 0, type TEXT NOT NULL,
      target_role TEXT NOT NULL, target_user TEXT
    );
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const userColumns = await db.all<any>('PRAGMA table_info(users)');
  if (!userColumns.some((column: any) => column.name === 'must_change_password')) {
    await db.exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0');
  }
  if (!userColumns.some((column: any) => column.name === 'username')) {
    await db.exec('ALTER TABLE users ADD COLUMN username TEXT');
  }
  await db.exec("UPDATE users SET username=lower(email) WHERE username IS NULL OR username=''");
  await db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username)');
  await db.run("UPDATE users SET title='Director' WHERE role='jefe' AND (title IS NULL OR trim(title)='' OR lower(title)='jefe de operaciones')");

  // Remove legacy demo accounts and their personal data from existing databases.
  await withTransaction(async () => {
    const demoNames = ['Ing. Carlos Mendoza', 'Lic. Ana Pérez', 'Ing. Roberto Gómez'];
    const demoEmails = ['carlos@empresa.cu', 'ana@empresa.cu', 'jefe@empresa.cu'];
    const names = demoNames.map(() => '?').join(',');
    const emails = demoEmails.map(() => '?').join(',');
    await db.run(`DELETE FROM plans WHERE specialist_name IN (${names})`, ...demoNames);
    await db.run(`DELETE FROM assigned_tasks WHERE target_specialist IN (${names}) OR assigned_by IN (${names})`, ...demoNames, ...demoNames);
    await db.run(`DELETE FROM notifications WHERE target_user IN (${names},${emails})`, ...demoNames, ...demoEmails);
    await db.run(`DELETE FROM users WHERE id IN ('u_carlos','u_ana','u_jefe') OR lower(email) IN (${emails})`, ...demoEmails);
  });

  const taskColumns = await db.all<any>(`PRAGMA table_info(tasks)`);
  if (!taskColumns.some((column: any) => column.name === 'visiblejefe')) {
    await db.exec('ALTER TABLE tasks ADD COLUMN visiblejefe INTEGER NOT NULL DEFAULT 0 CHECK (visiblejefe IN (0,1))');
  }
  await db.exec(`UPDATE tasks SET visiblejefe = CASE WHEN EXISTS (SELECT 1 FROM plans WHERE plans.id=tasks.plan_id AND plans.is_sent_to_boss=1) THEN 1 ELSE 0 END`);
  await db.exec(`
    DELETE FROM tasks
    WHERE assigned_task_id IS NOT NULL
      AND rowid NOT IN (
        SELECT MIN(rowid) FROM tasks
        WHERE assigned_task_id IS NOT NULL
        GROUP BY plan_id, assigned_task_id
      );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_plan_assigned_unique
      ON tasks(plan_id, assigned_task_id) WHERE assigned_task_id IS NOT NULL;
  `);

  // Migrate legacy plain-text passwords to bcrypt hashes.
  const users = await db.all<any>('SELECT id,password FROM users');
  for (const user of users) {
    if (!/^\$2[aby]\$/.test(user.password || '')) {
      await db.run('UPDATE users SET password = ? WHERE id = ?', bcrypt.hashSync(String(user.password || ''), 12), user.id);
    }
  }

  const projectCount = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM projects');
  if (!projectCount?.count) {
    const projects = ['Desarrollo de Software', 'Optimización de Procesos', 'Tareas Internas', 'Soporte Técnico y Mantenimiento', 'Auditoría y Control'];
    for (const [index, name] of projects.entries()) {
      await db.run('INSERT INTO projects (id,name) VALUES (?,?)', `p${index + 1}`, name);
    }
  }
  const templateCount = await db.get<{ count: number }>('SELECT COUNT(*) AS count FROM template_tasks');
  if (!templateCount?.count) {
    const templates = [
      ['tmpl_1', 'Tareas Internas', 'Consejo técnico', '1/2', 'Ninguna'],
      ['tmpl_2', 'Tareas Internas', 'Revisión de plan de trabajo', '1/2', 'Ninguna'],
      ['tmpl_3', 'Tareas Internas', 'Matutino viernes', '1/2', 'Ninguna'],
      ['tmpl_4', 'Tareas Internas', 'Reunión de oficiales, UJC', '1/2', 'Ninguna'],
    ];
    for (const row of templates) {
      await db.run('INSERT INTO template_tasks (id,proyecto,tarea,dia,dependencia) VALUES (?,?,?,?,?)', ...row);
    }
  }

  await ensureVapidConfig();
}

async function authenticate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    res.status(401).json({ error: 'Autenticación requerida.' });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    const user = await db.get<any>('SELECT id,name,email,role FROM users WHERE id=?', payload.id);
    if (!user) {
      res.status(401).json({ error: 'La cuenta ya no existe o fue desactivada.' });
      return;
    }
    req.auth = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }
}

function allowRoles(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return res.status(403).json({ error: 'No tiene permisos para esta operación.' });
    }
    return next();
  };
}


async function sendPushToTarget(
  targetRole: Role | 'all',
  targetUser: string | null,
  title: string,
  message: string,
  notificationId: string,
) {
  if (!PUSH_ENABLED) return;
  const recipients = await db.all<any>(
    `SELECT ps.id,ps.endpoint,ps.p256dh,ps.auth
     FROM push_subscriptions ps
     JOIN users u ON u.id=ps.user_id
     WHERE (u.role=? OR ?='all')
       AND (? IS NULL OR lower(u.name)=lower(?) OR lower(u.email)=lower(?))`,
    targetRole, targetRole, targetUser, targetUser, targetUser,
  );
  const payload = JSON.stringify({
    title,
    body: message,
    tag: notificationId,
    url: '/',
    icon: '/pwa-icon-192.png',
    badge: '/pwa-badge-96.png',
  });
  await Promise.all(recipients.map(async (recipient: any) => {
    const subscription = {
      endpoint: recipient.endpoint,
      keys: { p256dh: recipient.p256dh, auth: recipient.auth },
    };
    try {
      await webpush.sendNotification(subscription, payload);
    } catch (error: any) {
      const statusCode = Number(error?.statusCode || 0);
      if (statusCode === 401 || statusCode === 403 || statusCode === 404 || statusCode === 410) {
        await db.run('DELETE FROM push_subscriptions WHERE id=?', recipient.id);
      } else {
        console.error('[Push] Delivery failed:', statusCode || error?.message || error);
      }
    }
  }));
}

async function createNotification(input: {
  id?: string; title: string; message: string; type: string;
  targetRole: Role | 'all'; targetUser?: string | null; date?: string;
}) {
  const id = input.id || `notif_${randomUUID()}`;
  const date = input.date || now();
  const targetUser = input.targetUser || null;
  await db.run(
    'INSERT INTO notifications (id,title,message,date,is_read,type,target_role,target_user) VALUES (?,?,?,?,0,?,?,?)',
    id, input.title, input.message, date, input.type, input.targetRole, targetUser,
  );
  await sendPushToTarget(input.targetRole, targetUser, input.title, input.message, id);
  return id;
}

async function getTasks(planId: string, forBoss = false) {
  const rows = await db.all<any>(
    `SELECT * FROM tasks WHERE plan_id = ? ${forBoss ? 'AND visiblejefe=1' : ''} ORDER BY no ASC`, planId,
  );
  return rows.map((r: any) => ({
    id: r.id, no: r.no, especialista: r.especialista, proyecto: r.proyecto,
    tarea: r.tarea, dia: r.dia, dependencia: r.dependencia || 'Ninguna',
    assignedTaskId: r.assigned_task_id || undefined,
    visiblejefe: Number(r.visiblejefe) === 1 ? 1 : 0,
  }));
}

async function getReviews(planId: string) {
  const rows = await db.all<any>('SELECT * FROM plan_reviews WHERE plan_id = ? ORDER BY date ASC', planId);
  return rows.map((r: any) => ({
    id: r.id, author: r.author, date: r.date, text: r.comment,
    statusChange: r.status_change || undefined,
  }));
}

async function mapPlan(row: any, forBoss = false) {
  const tareas = await getTasks(row.id, forBoss);
  const comments = await getReviews(row.id);
  const version = Number(row.version || 1);
  const fileName = `${slug(row.specialist_name)}_${slug(row.month)}_v${version}.json`;
  const plan = {
    schemaVersion: Number(row.schema_version || 1), mes: row.month,
    especialista: row.specialist_name, status: row.status, tareas, comments,
  };
  return {
    schemaVersion: Number(row.schema_version || 1), sentBy: row.specialist_name,
    sentAt: row.sent_at || row.created_at, mode: 'Especialista',
    fileName, version, status: row.status || 'Enviado', comments, plan,
    id: row.id,
  };
}

async function insertTasks(
  planId: string,
  specialist: string,
  tasks: any[] = [],
  visiblejefe = 0,
) {
  for (const [index, task] of tasks.entries()) {
    // Task IDs generated by the browser (for example t1/t2/t3) are not
    // globally unique. The SQLite primary key is global, not scoped to plan_id.
    // Preserve an incoming ID only when it is not already used by another row;
    // otherwise allocate a server-side UUID. This also handles duplicate IDs
    // inside a single incoming plan.
    let taskId = String(task.id || '').trim() || `task_${randomUUID()}`;
    const collision = await db.get<{ id: string }>(
      'SELECT id FROM tasks WHERE id = ? LIMIT 1',
      taskId,
    );
    if (collision) taskId = `task_${randomUUID()}`;

    await db.run(
      `INSERT INTO tasks
       (id,plan_id,no,especialista,proyecto,tarea,dia,dependencia,assigned_task_id,visiblejefe)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      taskId,
      planId,
      index + 1,
      specialist,
      String(task.proyecto || ''),
      String(task.tarea || ''),
      String(task.dia || ''),
      String(task.dependencia || 'Ninguna'),
      task.assignedTaskId || null,
      visiblejefe,
    );
  }
}

async function saveDraft(req: AuthRequest, res: Response) {
  const user = req.auth!;
  const plan = req.body || {};
  if (!plan.mes || !Array.isArray(plan.tareas)) {
    return res.status(400).json({ error: 'El plan debe incluir mes y tareas.' });
  }
  const planId = `draft_${user.id}_${slug(String(plan.mes))}`;
  const timestamp = now();
  await withTransaction(async () => {
    const existing = await db.get<any>('SELECT created_at FROM plans WHERE id = ?', planId);
    await db.run(
      `INSERT INTO plans (id,specialist_name,month,schema_version,status,is_sent_to_boss,version,created_at,updated_at)
       VALUES (?,?,?,?, 'Borrador',0,1,?,?)
       ON CONFLICT(id) DO UPDATE SET schema_version=excluded.schema_version,status='Borrador',updated_at=excluded.updated_at`,
      planId, user.name, String(plan.mes), Number(plan.schemaVersion || 1),
      existing?.created_at || timestamp, timestamp,
    );
    await db.run('DELETE FROM tasks WHERE plan_id = ?', planId);
    await insertTasks(planId, user.name, plan.tareas);
  });
  return res.json({ ok: true, id: planId, updatedAt: timestamp });
}

async function submitPlan(req: AuthRequest, res: Response) {
  const user = req.auth!;
  const plan = req.body || {};
  if (!plan.mes || !Array.isArray(plan.tareas) || plan.tareas.length === 0) {
    return res.status(400).json({ error: 'El plan debe incluir mes y al menos una tarea.' });
  }
  const month = String(plan.mes);
  const timestamp = now();
  let sentPlanId = '';
  let version = 1;

  await withTransaction(async () => {
    const count = await db.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM plans WHERE specialist_name = ? AND month = ? AND is_sent_to_boss = 1',
      user.name, month,
    );
    version = Number(count?.count || 0) + 1;
    const draftId = `draft_${user.id}_${slug(month)}`;
    const draft = await db.get<any>(
      'SELECT * FROM plans WHERE id=? AND specialist_name=? AND month=? AND is_sent_to_boss=0',
      draftId, user.name, month,
    );
    sentPlanId = `sent_${randomUUID()}`;

    if (draft) {
      // Create the submitted plan, then move the existing task rows to it.
      // This preserves task IDs and prevents draft/submission duplicates.
      await db.run(
        `INSERT INTO plans (id,specialist_name,month,schema_version,status,is_sent_to_boss,version,sent_at,created_at,updated_at)
         VALUES (?,?,?,?, 'Enviado',1,?,?,?,?)`,
        sentPlanId, user.name, month, Number(plan.schemaVersion || 1), version, timestamp, draft.created_at || timestamp, timestamp,
      );
      const incomingIds = new Set<string>(plan.tareas.map((task: any) => String(task.id || '')).filter(Boolean));
      const existingTasks = await db.all<any>('SELECT id FROM tasks WHERE plan_id=?', draftId);
      for (const task of plan.tareas) {
        const taskId = String(task.id || '');
        const existing = taskId
          ? await db.get<any>('SELECT id FROM tasks WHERE id=? AND plan_id=?', taskId, draftId)
          : null;
        if (existing) {
          await db.run(
            `UPDATE tasks SET no=?,especialista=?,proyecto=?,tarea=?,dia=?,dependencia=?,assigned_task_id=?,visiblejefe=1
             WHERE id=? AND plan_id=?`,
            plan.tareas.indexOf(task) + 1, user.name, String(task.proyecto || ''), String(task.tarea || ''),
            String(task.dia || ''), String(task.dependencia || 'Ninguna'), task.assignedTaskId || null,
            taskId, draftId,
          );
        } else {
          await insertTasks(draftId, user.name, [task], 1);
        }
      }
      for (const existing of existingTasks) {
        if (!incomingIds.has(String(existing.id))) {
          await db.run('DELETE FROM tasks WHERE id=? AND plan_id=?', existing.id, draftId);
        }
      }
      await db.run('UPDATE tasks SET plan_id=? WHERE plan_id=?', sentPlanId, draftId);
      await db.run('DELETE FROM plans WHERE id=? AND is_sent_to_boss=0', draftId);
    } else {
      await db.run(
        `INSERT INTO plans (id,specialist_name,month,schema_version,status,is_sent_to_boss,version,sent_at,created_at,updated_at)
         VALUES (?,?,?,?, 'Enviado',1,?,?,?,?)`,
        sentPlanId, user.name, month, Number(plan.schemaVersion || 1), version, timestamp, timestamp, timestamp,
      );
      await insertTasks(sentPlanId, user.name, plan.tareas, 1);
    }
  });

  await createNotification({
    title: `Nuevo Plan Recibido (v${version})`,
    message: `${user.name} ha remitido su plan para ${month} (${plan.tareas.length} tareas).`,
    type: 'plan_sent', targetRole: 'jefe', date: timestamp,
  });

  const sentPlan = await mapPlan(await db.get('SELECT * FROM plans WHERE id = ?', sentPlanId), true);
  return res.status(201).json(sentPlan);
}

async function getBootstrap(req: AuthRequest) {
  const user = req.auth!;
  const projects = await db.all('SELECT id,name FROM projects ORDER BY name');
  const directives = await db.all(`SELECT id,title,content,date,priority,active FROM directives WHERE active=1 ORDER BY date DESC`);
  const assignedTasks = user.role === 'jefe'
    ? await db.all(`SELECT id,target_specialist AS targetSpecialist,proyecto,tarea,dia,dependencia,created_at AS createdAt,assigned_by AS assignedBy,priority FROM assigned_tasks ORDER BY created_at DESC`)
    : await db.all(`SELECT id,target_specialist AS targetSpecialist,proyecto,tarea,dia,dependencia,created_at AS createdAt,assigned_by AS assignedBy,priority FROM assigned_tasks WHERE target_specialist='ALL' OR target_specialist=? ORDER BY created_at DESC`, user.name);
  const templateTasks = await db.all(`SELECT id,proyecto,tarea,dia,dependencia FROM template_tasks`);
  const notifications = await db.all<any>(
    `SELECT id,title,message,date,is_read AS isRead,type,target_role AS targetRole,target_user AS targetUser
     FROM notifications WHERE target_role IN (?, 'all') AND (target_user IS NULL OR target_user IN (?,?))
     ORDER BY date DESC LIMIT 100`,
    user.role, user.name, user.email,
  );
  const planRows = user.role === 'jefe'
    ? await db.all<any>(`SELECT * FROM plans WHERE is_sent_to_boss=1 ORDER BY sent_at DESC,version DESC`)
    : await db.all<any>(`SELECT * FROM plans WHERE specialist_name=? AND is_sent_to_boss=1 ORDER BY sent_at DESC,version DESC`, user.name);
  const sentPlans = await Promise.all(planRows.map((row: any) => mapPlan(row, user.role === 'jefe')));
  const drafts = user.role === 'especialista'
    ? await db.all<any>(`SELECT * FROM plans WHERE specialist_name=? AND is_sent_to_boss=0 ORDER BY updated_at DESC`, user.name)
    : [];
  const mappedDrafts = await Promise.all(drafts.map(async (row: any) => ({
    schemaVersion: Number(row.schema_version || 1), mes: row.month, especialista: row.specialist_name,
    status: row.status, tareas: await getTasks(row.id), comments: await getReviews(row.id),
    createdAt: row.created_at, updatedAt: row.updated_at,
  })));
  return {
    dbPath: DB_PATH, users: (await db.all('SELECT * FROM users ORDER BY created_at ASC')).map(publicUser),
    projects, directives, assignedTasks, templateTasks, sentPlans, drafts: mappedDrafts,
    notifications: notifications.map((n: any) => ({ ...n, read: Boolean(n.isRead) })),
  };
}

async function startServer() {
  if (process.env.NODE_ENV === 'production' && JWT_SECRET === 'CHANGE_THIS_SECRET_BEFORE_DEPLOYMENT') {
    console.warn('[Auth] ADVERTENCIA: ejecutando en producción sin JWT_SECRET configurado; configure JWT_SECRET antes de exponer en red.');
  }
  await initializeDatabase();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', serializeApiRequests);

  app.get('/api/health', (_req, res) => res.json({ ok: true, database: path.basename(DB_PATH) }));
  app.get('/api/auth/status', async (_req, res) => {
    const row = await db.get<any>('SELECT COUNT(*) AS count FROM users');
    return res.json({ userCount: Number(row?.count || 0) });
  });

  app.post('/api/auth/login', async (req, res) => {
    const identifier = String(req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!identifier || !password) return res.status(400).json({ error: 'Indique usuario y contraseña.' });
    const user = await db.get<any>(
      "SELECT * FROM users WHERE lower(username)=? OR lower(email)=? OR lower(name)=? LIMIT 1",
      identifier, identifier, identifier,
    );
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    }
    const payload: AuthPayload = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
    return res.json({ token, user: publicUser(user), mustChangePassword: Number(user.must_change_password) === 1 });
  });

  app.post('/api/auth/register', async (req, res) => {
    const { name, password, title, department } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanUsername = String(req.body?.username || '').trim().toLowerCase();
    const requestedRole = String(req.body?.role || 'especialista');
    if (!cleanName || !/^[a-z0-9._-]{3,32}$/.test(cleanUsername) || !['jefe', 'especialista'].includes(requestedRole)) {
      return res.status(400).json({ error: 'Indique nombre completo y un usuario de 3 a 32 caracteres (letras, números, punto, guion o guion bajo).' });
    }
    if (await db.get('SELECT id FROM users WHERE lower(username)=?', cleanUsername)) {
      return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso.' });
    }
    const role = requestedRole as Role;
    let cleanPassword = String(password || '');
    let mustChangePassword = 0;
    if (role === 'jefe') {
      const existingBoss = await db.get("SELECT id FROM users WHERE role='jefe' LIMIT 1");
      if (existingBoss) return res.status(403).json({ error: 'Solo un Jefe autenticado puede crear nuevas cuentas de Jefatura.' });
      cleanPassword = 'jefe';
      mustChangePassword = 1;
    } else if (cleanPassword.length < 8) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    }
    const user = {
      id: `u_${randomUUID()}`, name: cleanName, username: cleanUsername, email: cleanUsername, role,
      title: String(title || (role === 'jefe' ? 'Director' : 'Especialista')),
      department: String(department || ''), created_at: now(), must_change_password: mustChangePassword,
    };
    await db.run(
      'INSERT INTO users (id,name,email,username,password,role,title,department,created_at,must_change_password) VALUES (?,?,?,?,?,?,?,?,?,?)',
      user.id, user.name, user.email, user.username, bcrypt.hashSync(cleanPassword, 12),
      user.role, user.title, user.department, user.created_at, mustChangePassword,
    );
    const payload: AuthPayload = { id: user.id, name: user.name, email: user.email, role: user.role };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
    return res.status(201).json({ token, user: publicUser(user), mustChangePassword: mustChangePassword === 1 });
  });

  app.use('/api', authenticate);

  app.post('/api/auth/change-password', async (req: AuthRequest, res) => {
    const password = String(req.body?.password || '');
    if (password.length < 8) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    await db.run('UPDATE users SET password=?,must_change_password=0 WHERE id=?', bcrypt.hashSync(password, 12), req.auth!.id);
    return res.json({ ok: true });
  });

  app.use('/api', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const user = req.auth ? await db.get<any>('SELECT must_change_password FROM users WHERE id=?', req.auth.id) : null;
    if (Number(user?.must_change_password) === 1) {
      res.status(403).json({ error: 'Debe cambiar la contraseña inicial antes de utilizar el sistema.', mustChangePassword: true });
      return;
    }
    next();
  });

  app.put('/api/auth/profile', async (req: AuthRequest, res) => {
    const cleanName = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Indique el nombre completo del especialista.' });
    }
    const existingUser = await db.get<any>('SELECT * FROM users WHERE id=?', req.auth!.id);
    if (!existingUser) {
      return res.status(404).json({ error: 'Cuenta no encontrada.' });
    }
    const duplicateName = await db.get<any>(
      'SELECT id FROM users WHERE lower(name)=lower(?) AND id<>? LIMIT 1',
      cleanName,
      existingUser.id,
    );
    if (duplicateName) {
      return res.status(409).json({ error: 'Ya existe otra cuenta registrada con ese nombre completo.' });
    }

    const oldName = String(existingUser.name || '');
    if (oldName !== cleanName) {
      await withTransaction(async () => {
        await db.run('UPDATE users SET name=? WHERE id=?', cleanName, existingUser.id);
        await db.run('UPDATE plans SET specialist_name=? WHERE lower(specialist_name)=lower(?)', cleanName, oldName);
        await db.run('UPDATE tasks SET especialista=? WHERE lower(especialista)=lower(?)', cleanName, oldName);
        await db.run('UPDATE assigned_tasks SET target_specialist=? WHERE lower(target_specialist)=lower(?)', cleanName, oldName);
        await db.run('UPDATE assigned_tasks SET assigned_by=? WHERE lower(assigned_by)=lower(?)', cleanName, oldName);
        await db.run('UPDATE plan_reviews SET author=? WHERE lower(author)=lower(?)', cleanName, oldName);
        await db.run('UPDATE notifications SET target_user=? WHERE lower(target_user)=lower(?)', cleanName, oldName);
      });
    }

    const updatedUser = await db.get<any>('SELECT * FROM users WHERE id=?', existingUser.id);
    const payload: AuthPayload = {
      id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_TTL });
    return res.json({ ok: true, token, user: publicUser(updatedUser) });
  });

  app.post('/api/users', allowRoles('jefe'), async (req: AuthRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const role = String(req.body?.role || 'especialista');
    if (!name || !/^[a-z0-9._-]{3,32}$/.test(username) || !['jefe', 'especialista'].includes(role)) {
      return res.status(400).json({ error: 'Indique nombre completo y un usuario válido (3 a 32 caracteres).' });
    }
    if (await db.get('SELECT id FROM users WHERE lower(username)=?', username)) return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso.' });
    const mustChangePassword = role === 'jefe' ? 1 : 0;
    const password = role === 'jefe' ? 'jefe' : String(req.body?.password || '');
    if (role !== 'jefe' && password.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    const user = {
      id: `u_${randomUUID()}`, name, username, email: username, role,
      title: String(req.body?.title || (role === 'jefe' ? 'Director' : 'Especialista')),
      department: String(req.body?.department || ''), created_at: now(), must_change_password: mustChangePassword,
    };
    await db.run(
      'INSERT INTO users (id,name,email,username,password,role,title,department,created_at,must_change_password) VALUES (?,?,?,?,?,?,?,?,?,?)',
      user.id, name, username, username, bcrypt.hashSync(password, 12), role,
      user.title, user.department, user.created_at, mustChangePassword,
    );
    return res.status(201).json({ ok: true, user: publicUser(user) });
  });

  app.get('/api/push/config', (_req, res) => {
    const caCertPath = getLocalCaCertPath(DATA_DIR);
    return res.json({
      enabled: PUSH_ENABLED,
      publicKey: PUSH_ENABLED ? activeVapidPublicKey : null,
      httpsActive: Boolean(activeHttpsServer && activeHttpsPort),
      primaryIsHttps,
      httpsPort: activeHttpsPort,
      caAvailable: Boolean(caCertPath),
      lanHosts: activeTlsAssets?.lanHosts || [],
    });
  });

  app.get('/api/tls/ca-cert', (_req, res) => {
    const caCertPath = getLocalCaCertPath(DATA_DIR);
    if (!caCertPath) {
      return res.status(404).json({ error: 'No hay un certificado CA local generado.' });
    }
    res.setHeader('Content-Type', 'application/x-x509-ca-cert');
    return res.download(caCertPath, 'plantrabajo-ca.crt');
  });

  app.post('/api/tls/regenerate', allowRoles('jefe'), (req, res) => {
    const extraHostsRaw = Array.isArray(req.body?.hosts) ? req.body.hosts : [];
    const extraHosts = extraHostsRaw.map((h: unknown) => String(h || '').trim()).filter(Boolean);
    try {
      const updated = generateOrUpdateLocalCerts(DATA_DIR, extraHosts);
      if (!updated) {
        return res.status(503).json({ error: 'OpenSSL no está disponible para generar certificados locales.' });
      }
      activeTlsAssets = updated;
      if (activeHttpsServer) {
        activeHttpsServer.setSecureContext({
          cert: fs.readFileSync(updated.certPath),
          key: fs.readFileSync(updated.keyPath),
        });
      }
      return res.json({
        ok: true,
        lanHosts: updated.lanHosts,
        httpsPort: activeHttpsPort,
        caAvailable: Boolean(updated.caCertPath),
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'No se pudieron regenerar los certificados HTTPS.',
      });
    }
  });

  app.post('/api/push/subscribe', async (req: AuthRequest, res) => {
    if (!PUSH_ENABLED) return res.status(503).json({ error: 'Push no está configurado en el servidor. Configure las claves VAPID.' });
    const subscription = req.body?.subscription;
    const endpoint = String(subscription?.endpoint || '');
    const p256dh = String(subscription?.keys?.p256dh || '');
    const auth = String(subscription?.keys?.auth || '');
    if (!endpoint.startsWith('https://') || !p256dh || !auth) {
      return res.status(400).json({ error: 'Suscripción Push inválida.' });
    }
    const timestamp = now();
    await db.run(
      `INSERT INTO push_subscriptions(id,user_id,endpoint,p256dh,auth,user_agent,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?)
       ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,p256dh=excluded.p256dh,
         auth=excluded.auth,user_agent=excluded.user_agent,updated_at=excluded.updated_at`,
      `push_${randomUUID()}`, req.auth!.id, endpoint, p256dh, auth,
      String(req.headers['user-agent'] || '').slice(0, 500), timestamp, timestamp,
    );
    return res.status(201).json({ ok: true });
  });

  app.delete('/api/push/subscribe', async (req: AuthRequest, res) => {
    const endpoint = String(req.body?.endpoint || '');
    if (!endpoint) return res.status(400).json({ error: 'Endpoint obligatorio.' });
    await db.run('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?', endpoint, req.auth!.id);
    return res.json({ ok: true });
  });

  app.post('/api/push/test', async (req: AuthRequest, res) => {
    if (!PUSH_ENABLED) {
      return res.status(503).json({ error: 'Push no está configurado en el servidor.' });
    }
    const recipients = await db.all<any>(
      'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id=?',
      req.auth!.id,
    );
    if (!recipients.length) {
      return res.status(404).json({ error: 'No hay dispositivos suscritos para esta cuenta.' });
    }
    const isBoss = req.auth!.role === 'jefe';
    const payload = JSON.stringify({
      title: 'Aviso del sistema · PlanTrabajo',
      body: isBoss
        ? 'Notificación de prueba en Windows/Android: recibirás aquí los envíos de planes.'
        : 'Notificación de prueba en Windows/Android: recibirás aquí los cambios de estado de tus planes.',
      tag: `test-${Date.now()}`,
      url: '/',
      icon: '/pwa-icon-192.png',
      badge: '/pwa-badge-96.png',
    });
    let delivered = 0;
    let removed = 0;
    let lastErrorStatus = 0;
    await Promise.all(
      recipients.map(async (recipient: any) => {
        try {
          await webpush.sendNotification(
            { endpoint: recipient.endpoint, keys: { p256dh: recipient.p256dh, auth: recipient.auth } },
            payload,
          );
          delivered++;
        } catch (error: any) {
          const statusCode = Number(error?.statusCode || 0);
          lastErrorStatus = statusCode || lastErrorStatus;
          if (statusCode === 401 || statusCode === 403 || statusCode === 404 || statusCode === 410) {
            await db.run('DELETE FROM push_subscriptions WHERE id=? AND user_id=?', recipient.id, req.auth!.id);
            removed++;
          } else {
            console.error('[Push] Test delivery failed:', statusCode || error?.message || error);
          }
        }
      }),
    );
    return res.json({
      ok: delivered > 0,
      delivered,
      removed,
      needsResubscribe: delivered === 0 && removed > 0,
      lastErrorStatus: lastErrorStatus || undefined,
    });
  });

  app.get('/api/bootstrap', async (req: AuthRequest, res) => res.json(await getBootstrap(req)));

  app.get('/api/plan/mine', allowRoles('especialista'), async (req: AuthRequest, res) => {
    const month = String(req.query.month || '');
    if (!month) return res.status(400).json({ error: 'Debe indicar el mes.' });
    const user = req.auth!;
    const draft = await db.get<any>(
      'SELECT * FROM plans WHERE specialist_name=? AND month=? AND is_sent_to_boss=0 ORDER BY updated_at DESC LIMIT 1',
      user.name, month,
    );
    if (draft) return res.json({ ...(await mapPlan(draft)).plan, isDraft: true });
    const sent = await db.get<any>(
      'SELECT * FROM plans WHERE specialist_name=? AND month=? AND is_sent_to_boss=1 ORDER BY version DESC LIMIT 1',
      user.name, month,
    );
    if (sent) return res.json((await mapPlan(sent)).plan);
    return res.status(404).json({ error: 'No existe un plan guardado para ese mes.' });
  });

  app.get('/api/plans/submitted', allowRoles('jefe'), async (_req, res) => {
    const rows = await db.all<any>(`SELECT * FROM plans WHERE is_sent_to_boss=1 ORDER BY sent_at DESC,version DESC`);
    return res.json(await Promise.all(rows.map((row: any) => mapPlan(row, true))));
  });

  app.get('/api/plans/:id', async (req: AuthRequest, res) => {
    const row = await db.get<any>('SELECT * FROM plans WHERE id=?', req.params.id);
    if (!row || (req.auth!.role === 'jefe' && Number(row.is_sent_to_boss) !== 1) ||
        (req.auth!.role === 'especialista' && row.specialist_name !== req.auth!.name)) {
      return res.status(404).json({ error: 'Plan no encontrado.' });
    }
    return res.json(await mapPlan(row, req.auth!.role === 'jefe'));
  });

  app.post('/api/plan/save', allowRoles('especialista'), saveDraft);
  app.post('/api/plan/send', allowRoles('especialista'), submitPlan);

  app.post('/api/plan/review', allowRoles('jefe'), async (req: AuthRequest, res) => {
    const { planId, fileName, status, commentText } = req.body || {};
    let row = planId
      ? await db.get<any>('SELECT * FROM plans WHERE id=? AND is_sent_to_boss=1', planId)
      : null;
    if (!row && fileName) {
      const candidates = await db.all<any>('SELECT * FROM plans WHERE is_sent_to_boss=1 ORDER BY sent_at DESC');
      for (const candidate of candidates) {
        const mapped = await mapPlan(candidate);
        if (mapped.fileName === fileName) { row = candidate; break; }
      }
    }
    if (!row) return res.status(404).json({ error: 'Solo se pueden revisar planes enviados.' });
    const allowed = ['Aprobado', 'Con Observaciones', 'Rechazado'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Estado de revisión inválido.' });
    const timestamp = now();
    await db.run('UPDATE plans SET status=?,updated_at=? WHERE id=? AND is_sent_to_boss=1', status, timestamp, row.id);
    if (String(commentText || '').trim()) {
      await db.run(
        'INSERT INTO plan_reviews (id,plan_id,author,date,comment,status_change) VALUES (?,?,?,?,?,?)',
        `rev_${randomUUID()}`, row.id, req.auth!.name, timestamp, String(commentText).trim(), status,
      );
    }
    await createNotification({
      title: `Plan ${row.month}: ${status}`,
      message: `${req.auth!.name} ha evaluado su plan como "${status}".`,
      type: 'plan_reviewed', targetRole: 'especialista', targetUser: row.specialist_name, date: timestamp,
    });
    return res.json({ ok: true });
  });

  app.post('/api/plan/delete-month', allowRoles('jefe'), async (req, res) => {
    const specialist = String(req.body?.especialista || '');
    const month = String(req.body?.mes || '');
    if (!specialist || !month) return res.status(400).json({ error: 'Especialista y mes son obligatorios.' });
    const targets = await db.all<any>('SELECT id FROM plans WHERE specialist_name=? AND month=? AND is_sent_to_boss=1', specialist, month);
    await withTransaction(async () => {
      for (const item of targets) {
        await db.run('DELETE FROM tasks WHERE plan_id=?', item.id);
        await db.run('DELETE FROM plan_reviews WHERE plan_id=?', item.id);
        await db.run('DELETE FROM plans WHERE id=? AND is_sent_to_boss=1', item.id);
      }
      
    });
    return res.json({ count: targets.length });
  });

  app.post('/api/plan/delete-person', allowRoles('jefe'), async (req, res) => {
    const specialist = String(req.body?.especialista || '');
    if (!specialist) return res.status(400).json({ error: 'Especialista obligatorio.' });
    const targets = await db.all<any>('SELECT id FROM plans WHERE specialist_name=? AND is_sent_to_boss=1', specialist);
    await withTransaction(async () => {
      for (const item of targets) {
        await db.run('DELETE FROM tasks WHERE plan_id=?', item.id);
        await db.run('DELETE FROM plan_reviews WHERE plan_id=?', item.id);
        await db.run('DELETE FROM plans WHERE id=? AND is_sent_to_boss=1', item.id);
      }
      
    });
    return res.json({ count: targets.length });
  });

  app.post('/api/notifications/read/:id', async (req: AuthRequest, res) => {
    const user = req.auth!;
    const result = await db.run(
      `UPDATE notifications SET is_read=1
       WHERE id=? AND target_role IN (?, 'all')
       AND (target_user IS NULL OR target_user IN (?,?))`,
      req.params.id, user.role, user.name, user.email,
    );
    if (!result.changes) return res.status(404).json({ error: 'Notificación no encontrada.' });
    return res.json({ ok: true });
  });

  app.post('/api/notifications/clear', async (req: AuthRequest, res) => {
    const user = req.auth!;
    await db.run(
      `DELETE FROM notifications WHERE target_role IN (?, 'all')
       AND (target_user IS NULL OR target_user IN (?,?))`,
      user.role, user.name, user.email,
    );
    return res.json({ ok: true });
  });

  app.put('/api/projects', allowRoles('jefe', 'especialista'), async (req, res) => {
    const projects = Array.isArray(req.body) ? req.body : [];
    await withTransaction(async () => {
      await db.run('DELETE FROM projects');
      for (const p of projects) {
        const id = String(p.id || '').trim();
        const name = String(p.name || '').trim();
        if (!id || !name) throw new Error('Cada proyecto debe tener identificador y nombre.');
        await db.run('INSERT INTO projects(id,name) VALUES(?,?)', id, name);
      }
    });
    return res.json({ ok: true, count: projects.length });
  });

  app.post('/api/directives', allowRoles('jefe'), async (req: AuthRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const content = String(req.body?.content || '').trim();
    const priority = String(req.body?.priority || 'normal');
    if (!title || !content || !['normal', 'alta', 'urgente'].includes(priority)) {
      return res.status(400).json({ error: 'Orientación inválida.' });
    }
    const id = `dir_${randomUUID()}`;
    const timestamp = now();
    await db.run(
      'INSERT INTO directives(id,title,content,date,priority,active) VALUES(?,?,?,?,?,1)',
      id, title, content, timestamp, priority,
    );
    await createNotification({
      title: `Nueva orientación de Jefatura: ${title}`,
      message: content.slice(0, 120), type: 'directive', targetRole: 'especialista', date: timestamp,
    });
    return res.status(201).json({ id, title, content, date: timestamp, priority, active: true });
  });

  app.delete('/api/directives/:id', allowRoles('jefe'), async (req, res) => {
    await db.run('DELETE FROM directives WHERE id=?', req.params.id);
    return res.json({ ok: true });
  });

  app.post('/api/assigned-tasks', allowRoles('jefe'), async (req: AuthRequest, res) => {
    const task = req.body || {};
    const target = String(task.targetSpecialist || 'ALL');
    const proyecto = String(task.proyecto || '').trim();
    const tarea = String(task.tarea || '').trim();
    const dia = String(task.dia || '').trim();
    if (!proyecto || !tarea || !dia) return res.status(400).json({ error: 'La tarea asignada está incompleta.' });
    const id = `asg_${randomUUID()}`;
    const timestamp = now();
    const priority = task.priority === 'alta' ? 'alta' : 'normal';
    await db.run(
      `INSERT INTO assigned_tasks(id,target_specialist,proyecto,tarea,dia,dependencia,created_at,assigned_by,priority)
       VALUES(?,?,?,?,?,?,?,?,?)`,
      id, target, proyecto, tarea, dia, String(task.dependencia || 'Ninguna'),
      timestamp, req.auth!.name, priority,
    );
    await createNotification({
      title: `Tarea asignada por Jefatura (${target === 'ALL' ? 'Todos los especialistas' : target})`,
      message: `${proyecto}: ${tarea} (${dia} días)`,
      type: 'task_assigned', targetRole: 'especialista',
      targetUser: target === 'ALL' ? null : target, date: timestamp,
    });
    return res.status(201).json({
      id, targetSpecialist: target, proyecto, tarea, dia,
      dependencia: String(task.dependencia || 'Ninguna'), createdAt: timestamp,
      assignedBy: req.auth!.name, priority,
    });
  });

  app.delete('/api/assigned-tasks/:id', allowRoles('jefe'), async (req, res) => {
    await db.run('DELETE FROM assigned_tasks WHERE id=?', req.params.id);
    return res.json({ ok: true });
  });

  app.put('/api/template-tasks', allowRoles('jefe'), async (req, res) => {
    const templates = Array.isArray(req.body) ? req.body : [];
    await withTransaction(async () => {
      await db.run('DELETE FROM template_tasks');
      for (const item of templates) {
        await db.run(
          'INSERT INTO template_tasks(id,proyecto,tarea,dia,dependencia) VALUES(?,?,?,?,?)',
          String(item.id || `tmpl_${randomUUID()}`), String(item.proyecto || ''),
          String(item.tarea || ''), String(item.dia || ''), String(item.dependencia || 'Ninguna'),
        );
      }
    });
    return res.json({ ok: true, count: templates.length });
  });

  app.post('/api/security/boss-password', allowRoles('jefe'), async (req, res) => {
    const password = String(req.body?.password || '');
    if (password.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    const hash = bcrypt.hashSync(password, 12);
    await db.run('UPDATE users SET password=? WHERE role=\'jefe\'', hash);
    return res.json({ ok: true });
  });

  app.get('/api/db/stats', allowRoles('jefe'), async (_req, res) => {
    const totalPlans = await db.get<any>('SELECT COUNT(*) AS count FROM plans');
    const sentPlans = await db.get<any>('SELECT COUNT(*) AS count FROM plans WHERE is_sent_to_boss=1');
    const totalTasks = await db.get<any>('SELECT COUNT(*) AS count FROM tasks');
    const totalUsers = await db.get<any>('SELECT COUNT(*) AS count FROM users');
    return res.json({
      dbPath: DB_PATH, totalPlans: totalPlans.count, sentPlans: sentPlans.count,
      totalTasks: totalTasks.count, totalUsers: totalUsers.count,
      dbSizeBytes: fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0,
    });
  });

  app.get('/api/db/download', allowRoles('jefe'), async (_req, res) => res.download(DB_PATH, 'plantrabajo.db'));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true, hmr: false }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const exeDir = path.dirname(process.execPath);
    const candidateDist = path.resolve(process.cwd(), 'dist');
    const exeDist = path.resolve(exeDir, 'dist');
    const dist = fs.existsSync(path.join(exeDist, 'index.html')) ? exeDist : candidateDist;
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API]', error);
    if (!res.headersSent) res.status(500).json({ error: 'Error interno del servidor.' });
  });

  try {
    activeTlsAssets = resolveTlsAssets({ appRoot: APP_ROOT, dataDir: DATA_DIR });
  } catch (err) {
    console.warn('[TLS] No se pudieron preparar los certificados HTTPS locales:', err instanceof Error ? err.message : err);
    activeTlsAssets = null;
  }

  const isProxyContainer = Boolean(process.env.NGINX_PORT || process.env.CONTROL_PLANE_PORT);
  const requestedHttpsPort =
    process.env.HTTPS_PORT === '0' ? null : Number(process.env.HTTPS_PORT || 3443);

  const shouldUseHttpsOnPrimary = Boolean(
    !isProxyContainer &&
    activeTlsAssets &&
    (activeTlsAssets.source === 'env' ||
      activeTlsAssets.source === 'project-certs' ||
      process.env.PLANTRABAJO_HTTPS === 'true')
  );

  const onPrimaryListening = () => {
    const protocol = primaryIsHttps ? 'https' : 'http';
    console.log(`PlanTrabajo API: ${protocol}://localhost:${PORT}`);
    console.log(`SQLite (sqlite3): ${DB_PATH}`);
  };

  if (shouldUseHttpsOnPrimary && activeTlsAssets) {
    const cert = fs.readFileSync(activeTlsAssets.certPath);
    const key = fs.readFileSync(activeTlsAssets.keyPath);
    const httpsServer = createHttpsServer({ cert, key }, app);
    activeHttpsServer = httpsServer;
    activeHttpsPort = PORT;
    primaryIsHttps = true;
    httpsServer.listen(PORT, '0.0.0.0', onPrimaryListening);
  } else {
    primaryIsHttps = false;
    app.listen(PORT, '0.0.0.0', onPrimaryListening);

    if (activeTlsAssets && requestedHttpsPort && Number.isFinite(requestedHttpsPort) && requestedHttpsPort !== PORT) {
      try {
        const cert = fs.readFileSync(activeTlsAssets.certPath);
        const key = fs.readFileSync(activeTlsAssets.keyPath);
        const httpsServer = createHttpsServer({ cert, key }, app);
        httpsServer.on('error', (err) => {
          console.warn(`[TLS] No se pudo iniciar el listener HTTPS en el puerto ${requestedHttpsPort}:`, err.message);
          if (activeHttpsServer === httpsServer) {
            activeHttpsServer = null;
            activeHttpsPort = null;
          }
        });
        httpsServer.listen(requestedHttpsPort, '0.0.0.0', () => {
          activeHttpsServer = httpsServer;
          activeHttpsPort = requestedHttpsPort;
          console.log(`PlanTrabajo HTTPS (LAN/Push): https://localhost:${requestedHttpsPort}`);
        });
      } catch (err) {
        console.warn('[TLS] Error al iniciar HTTPS secundario:', err instanceof Error ? err.message : err);
      }
    }
  }
}

startServer().catch((error) => {
  console.error('No se pudo iniciar PlanTrabajo:', error);
  process.exit(1);
});
