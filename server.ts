import express from 'express';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { createServer as createViteServer } from 'vite';
import type { Database, SqlJsStatic } from 'sql.js';

const require = createRequire(import.meta.url);
const initSqlJs = require('sql.js') as (config?: { locateFile?: (file: string) => string }) => Promise<SqlJsStatic>;

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'plantrabajo.db');

let db: Database;

function saveDatabase(): void {
  if (!db) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const binary = db.export();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(binary));
  fs.renameSync(tmpPath, DB_PATH);
}

function createSchema(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      specialist_name TEXT NOT NULL,
      month TEXT NOT NULL,
      schema_version INTEGER DEFAULT 1,
      status TEXT DEFAULT 'Borrador',
      is_sent_to_boss INTEGER DEFAULT 0,
      version INTEGER DEFAULT 1,
      sent_at TEXT,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      no INTEGER NOT NULL,
      especialista TEXT NOT NULL,
      proyecto TEXT NOT NULL,
      tarea TEXT NOT NULL,
      dia TEXT NOT NULL,
      dependencia TEXT,
      assigned_task_id TEXT
    );

    CREATE TABLE IF NOT EXISTS plan_reviews (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      author TEXT NOT NULL,
      date TEXT NOT NULL,
      comment TEXT NOT NULL,
      status_change TEXT
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS directives (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      date TEXT NOT NULL,
      priority TEXT NOT NULL,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS assigned_tasks (
      id TEXT PRIMARY KEY,
      target_specialist TEXT NOT NULL,
      proyecto TEXT NOT NULL,
      tarea TEXT NOT NULL,
      dia TEXT NOT NULL,
      dependencia TEXT,
      created_at TEXT NOT NULL,
      assigned_by TEXT NOT NULL,
      priority TEXT DEFAULT 'normal'
    );

    CREATE TABLE IF NOT EXISTS template_tasks (
      id TEXT PRIMARY KEY,
      proyecto TEXT NOT NULL,
      tarea TEXT NOT NULL,
      dia TEXT NOT NULL,
      dependencia TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      date TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      type TEXT NOT NULL,
      target_role TEXT NOT NULL,
      target_user TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT,
      department TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

function seedInitialData(database: Database): void {
  const projCount = (database.exec('SELECT COUNT(*) FROM projects')[0]?.values[0]?.[0] as number) || 0;
  if (projCount === 0) {
    database.run(`
      INSERT INTO projects (id, name) VALUES
      ('p1', 'Desarrollo de Software'),
      ('p2', 'Optimización de Procesos'),
      ('p3', 'Tareas Internas'),
      ('p4', 'Soporte Técnico y Mantenimiento'),
      ('p5', 'Auditoría y Control');
    `);
  }

  const tmplCount = (database.exec('SELECT COUNT(*) FROM template_tasks')[0]?.values[0]?.[0] as number) || 0;
  if (tmplCount === 0) {
    database.run(`
      INSERT INTO template_tasks (id, proyecto, tarea, dia, dependencia) VALUES
      ('tmpl_1', 'Tareas Internas', 'Consejo técnico', '1/2', 'Ninguna'),
      ('tmpl_2', 'Tareas Internas', 'Revisión de plan de trabajo', '1/2', 'Ninguna'),
      ('tmpl_3', 'Tareas Internas', 'Matutino viernes', '1/2', 'Ninguna'),
      ('tmpl_4', 'Tareas Internas', 'Reunión de oficiales, UJC', '1/2', 'Ninguna');
    `);
  }

  const userCount = (database.exec('SELECT COUNT(*) FROM users')[0]?.values[0]?.[0] as number) || 0;
  if (userCount === 0) {
    database.run(`
      INSERT INTO users (id, name, email, password, role, title, department, created_at) VALUES
      ('u_carlos', 'Ing. Carlos Mendoza', 'carlos@empresa.cu', '1234', 'especialista', 'Especialista Principal en Desarrollo', 'Departamento de Tecnología e Innovación', '2026-01-10T08:00:00.000Z'),
      ('u_ana', 'Lic. Ana Pérez', 'ana@empresa.cu', '1234', 'especialista', 'Especialista en Gestión de Procesos', 'Departamento de Calidad y Procesos', '2026-01-15T09:00:00.000Z'),
      ('u_jefe', 'Ing. Roberto Gómez', 'jefe@empresa.cu', 'jefe', 'jefe', 'Jefe de Operaciones y Planificación', 'Dirección General de Operaciones', '2026-01-01T08:00:00.000Z');
    `);
  }

  const dirCount = (database.exec('SELECT COUNT(*) FROM directives')[0]?.values[0]?.[0] as number) || 0;
  if (dirCount === 0) {
    database.run(`
      INSERT INTO directives (id, title, content, date, priority, active) VALUES
      ('dir_1', 'Orientaciones para el Plan de Trabajo Mensual', 'Priorizar las tareas de optimización de procesos y cumplimiento de entregables del cierre de ciclo. Se solicita incluir como mínimo el Consejo Técnico y la Revisión quincenal en Tareas Internas.', '2026-11-28T10:00:00.000Z', 'alta', 1),
      ('dir_2', 'Plazo límite de entrega del mes', 'Todos los especialistas deben remitir sus planes a más tardar el día 28 a las 17:00 hrs para revisión y consolidación general.', '2026-11-29T08:00:00.000Z', 'urgente', 1);
    `);
  }

  const asgCount = (database.exec('SELECT COUNT(*) FROM assigned_tasks')[0]?.values[0]?.[0] as number) || 0;
  if (asgCount === 0) {
    database.run(`
      INSERT INTO assigned_tasks (id, target_specialist, proyecto, tarea, dia, dependencia, created_at, assigned_by, priority) VALUES
      ('asg_1', 'ALL', 'Auditoría y Control', 'Elaboración del informe de auditoría de procesos internos', '2', 'Ninguna', '2026-11-28T09:00:00.000Z', 'Jefatura de Operaciones', 'alta'),
      ('asg_2', 'Ing. Carlos Mendoza', 'Desarrollo de Software', 'Implementación del nuevo módulo de control y reportería', '3 1/2', 'Informe inicial', '2026-11-29T11:00:00.000Z', 'Jefatura de Operaciones', 'alta');
    `);
  }

  const sentCount = (database.exec('SELECT COUNT(*) FROM plans WHERE is_sent_to_boss = 1')[0]?.values[0]?.[0] as number) || 0;
  if (sentCount === 0) {
    database.run(`
      INSERT INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, sent_at, created_at, updated_at) VALUES
      ('plan_ana_nov', 'Lic. Ana Pérez', 'Noviembre 2026', 1, 'Aprobado', 1, 1, '2026-11-29T12:00:00.000Z', '2026-11-28T08:00:00.000Z', '2026-11-29T12:00:00.000Z');

      INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia) VALUES
      ('t_ana_1', 'plan_ana_nov', 1, 'Lic. Ana Pérez', 'Optimización de Procesos', 'Análisis de flujos de trabajo', '4', '-'),
      ('t_ana_2', 'plan_ana_nov', 2, 'Lic. Ana Pérez', 'Tareas Internas', 'Matutino viernes', '1/2', '-');

      INSERT INTO plan_reviews (id, plan_id, author, date, comment, status_change) VALUES
      ('rev_ana_1', 'plan_ana_nov', 'Ing. Roberto Gómez', '2026-11-29T14:00:00.000Z', 'Plan aprobado. Buen detalle en los tiempos y dependencias.', 'Aprobado');
    `);
  }

  const pwdCount = (database.exec("SELECT COUNT(*) FROM app_settings WHERE key = 'boss_password'")[0]?.values[0]?.[0] as number) || 0;
  if (pwdCount === 0) {
    database.run("INSERT INTO app_settings (key, value) VALUES ('boss_password', 'jefe')");
  }
}

async function initDatabase(): Promise<void> {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs({
    locateFile: (file: string) => path.resolve(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(new Uint8Array(fileBuffer));
  } else {
    db = new SQL.Database();
  }

  createSchema(db);
  seedInitialData(db);
  saveDatabase();
}

function getTasksForPlan(planId: string) {
  const stmt = db.prepare('SELECT * FROM tasks WHERE plan_id = :pid ORDER BY no ASC');
  stmt.bind({ ':pid': planId });
  const tareas = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    tareas.push({
      id: row.id as string,
      no: row.no as number,
      especialista: row.especialista as string,
      proyecto: row.proyecto as string,
      tarea: row.tarea as string,
      dia: row.dia as string,
      dependencia: (row.dependencia as string) || 'Ninguna',
      assignedTaskId: (row.assigned_task_id as string) || undefined,
    });
  }
  stmt.free();
  return tareas;
}

function getReviewsForPlan(planId: string) {
  const stmt = db.prepare('SELECT * FROM plan_reviews WHERE plan_id = :pid ORDER BY date ASC');
  stmt.bind({ ':pid': planId });
  const comments = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    comments.push({
      id: row.id as string,
      author: row.author as string,
      date: row.date as string,
      text: row.comment as string,
      statusChange: (row.status_change as string) || undefined,
    });
  }
  stmt.free();
  return comments;
}

function getSubmittedPlansForBoss() {
  const stmt = db.prepare(`
    SELECT * FROM plans
    WHERE is_sent_to_boss = 1
    ORDER BY sent_at DESC, version DESC
  `);
  const result = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const planId = row.id as string;
    const specialist = row.specialist_name as string;
    const month = row.month as string;
    const version = (row.version as number) || 1;
    const status = (row.status as string) || 'Enviado';
    const sentAt = (row.sent_at as string) || (row.created_at as string);
    const tareas = getTasksForPlan(planId);
    const comments = getReviewsForPlan(planId);

    const safeEsp = specialist.replace(/[^a-zA-Z0-9-_]/g, '_');
    const safeMes = month.replace(/[^a-zA-Z0-9-_]/g, '_');
    const fileName = `${safeEsp}_${safeMes}_v${version}.json`;

    result.push({
      schemaVersion: (row.schema_version as number) || 1,
      sentBy: specialist,
      sentAt,
      mode: 'Especialista',
      fileName,
      version,
      status,
      comments,
      plan: {
        schemaVersion: (row.schema_version as number) || 1,
        mes: month,
        especialista: specialist,
        status,
        tareas,
        comments,
      },
    });
  }
  stmt.free();
  return result;
}

function getAllDrafts() {
  const stmt = db.prepare('SELECT * FROM plans WHERE is_sent_to_boss = 0 ORDER BY updated_at DESC');
  const drafts = [];
  while (stmt.step()) {
    const row = stmt.getAsObject();
    const planId = row.id as string;
    drafts.push({
      schemaVersion: (row.schema_version as number) || 1,
      mes: row.month as string,
      especialista: row.specialist_name as string,
      status: (row.status as string) || undefined,
      tareas: getTasksForPlan(planId),
      comments: getReviewsForPlan(planId),
      createdAt: row.created_at as string,
      updatedAt: row.updated_at as string,
    });
  }
  stmt.free();
  return drafts;
}

function getAllUsers() {
  const stmt = db.prepare('SELECT * FROM users ORDER BY created_at ASC');
  const users = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    users.push({
      id: r.id as string,
      name: r.name as string,
      email: r.email as string,
      password: r.password as string,
      role: r.role as string,
      title: (r.title as string) || undefined,
      department: (r.department as string) || undefined,
      createdAt: r.created_at as string,
    });
  }
  stmt.free();
  return users;
}

function getAllProjects() {
  const stmt = db.prepare('SELECT * FROM projects');
  const projs = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    projs.push({ id: r.id as string, name: r.name as string });
  }
  stmt.free();
  return projs;
}

function getAllDirectives() {
  const stmt = db.prepare('SELECT * FROM directives WHERE active = 1 ORDER BY date DESC');
  const dirs = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    dirs.push({
      id: r.id as string,
      title: r.title as string,
      content: r.content as string,
      date: r.date as string,
      priority: r.priority as string,
      active: (r.active as number) === 1,
    });
  }
  stmt.free();
  return dirs;
}

function getAllAssignedTasks() {
  const stmt = db.prepare('SELECT * FROM assigned_tasks ORDER BY created_at DESC');
  const list = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    list.push({
      id: r.id as string,
      targetSpecialist: r.target_specialist as string,
      proyecto: r.proyecto as string,
      tarea: r.tarea as string,
      dia: r.dia as string,
      dependencia: (r.dependencia as string) || undefined,
      createdAt: r.created_at as string,
      assignedBy: r.assigned_by as string,
      priority: (r.priority as string) || 'normal',
    });
  }
  stmt.free();
  return list;
}

function getAllTemplateTasks() {
  const stmt = db.prepare('SELECT * FROM template_tasks');
  const list = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    list.push({
      id: r.id as string,
      proyecto: r.proyecto as string,
      tarea: r.tarea as string,
      dia: r.dia as string,
      dependencia: (r.dependencia as string) || undefined,
    });
  }
  stmt.free();
  return list;
}

function getAllNotifications() {
  const stmt = db.prepare('SELECT * FROM notifications ORDER BY date DESC LIMIT 100');
  const list = [];
  while (stmt.step()) {
    const r = stmt.getAsObject();
    list.push({
      id: r.id as string,
      title: r.title as string,
      message: r.message as string,
      date: r.date as string,
      read: (r.is_read as number) === 1,
      type: r.type as string,
      targetRole: r.target_role as string,
      targetUser: (r.target_user as string) || undefined,
    });
  }
  stmt.free();
  return list;
}

function insertNotification(n: {
  title: string;
  message: string;
  type: string;
  targetRole: string;
  targetUser?: string;
}) {
  const id = 'notif_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const date = new Date().toISOString();
  db.run(
    `INSERT INTO notifications (id, title, message, date, is_read, type, target_role, target_user)
     VALUES (:id, :title, :message, :date, 0, :type, :role, :user)`,
    {
      ':id': id,
      ':title': n.title,
      ':message': n.message,
      ':date': date,
      ':type': n.type,
      ':role': n.targetRole,
      ':user': n.targetUser || null,
    }
  );
  return { id, ...n, date, read: false };
}

function getBossPassword(): string {
  const stmt = db.prepare("SELECT value FROM app_settings WHERE key = 'boss_password'");
  let pwd = 'jefe';
  if (stmt.step()) {
    pwd = (stmt.getAsObject().value as string) || 'jefe';
  }
  stmt.free();
  return pwd;
}

async function startServer() {
  await initDatabase();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/bootstrap', (_req, res) => {
    res.json({
      dbPath: DB_PATH,
      users: getAllUsers(),
      projects: getAllProjects(),
      directives: getAllDirectives(),
      assignedTasks: getAllAssignedTasks(),
      templateTasks: getAllTemplateTasks(),
      sentPlans: getSubmittedPlansForBoss(),
      drafts: getAllDrafts(),
      notifications: getAllNotifications(),
      bossPassword: getBossPassword(),
    });
  });

  app.post('/api/plan/draft', (req, res) => {
    const plan = req.body;
    if (!plan || !plan.especialista || !plan.mes) {
      res.status(400).json({ error: 'Invalid plan payload' });
      return;
    }

    const now = new Date().toISOString();
    const planId = `plan_${plan.especialista}_${plan.mes}`.replace(/[^a-zA-Z0-9_]/g, '_');

    const checkStmt = db.prepare('SELECT is_sent_to_boss, status, version FROM plans WHERE id = :pid');
    checkStmt.bind({ ':pid': planId });
    let currentIsSent = 0;
    let currentStatus = 'Borrador';
    let currentVersion = 1;
    if (checkStmt.step()) {
      const row = checkStmt.getAsObject();
      currentIsSent = (row.is_sent_to_boss as number) || 0;
      currentStatus = (row.status as string) || 'Borrador';
      currentVersion = (row.version as number) || 1;
    }
    checkStmt.free();

    db.run(
      `INSERT OR REPLACE INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, created_at, updated_at)
       VALUES (:pid, :spec, :m, :schema, :st, :issent, :ver, COALESCE((SELECT created_at FROM plans WHERE id = :pid), :now), :now)`,
      {
        ':pid': planId,
        ':spec': plan.especialista,
        ':m': plan.mes,
        ':schema': plan.schemaVersion || 1,
        ':st': plan.status || currentStatus,
        ':issent': currentIsSent,
        ':ver': currentVersion,
        ':now': now,
      }
    );

    db.run('DELETE FROM tasks WHERE plan_id = :pid', { ':pid': planId });
    (plan.tareas || []).forEach((t: any, idx: number) => {
      db.run(
        `INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia, assigned_task_id)
         VALUES (:tid, :pid, :no, :esp, :proj, :tar, :dia, :dep, :asgid)`,
        {
          ':tid': t.id || `t_${Date.now()}_${idx}`,
          ':pid': planId,
          ':no': idx + 1,
          ':esp': t.especialista || plan.especialista,
          ':proj': t.proyecto,
          ':tar': t.tarea,
          ':dia': t.dia,
          ':dep': t.dependencia || 'Ninguna',
          ':asgid': t.assignedTaskId || null,
        }
      );
    });

    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/plan/send', (req, res) => {
    const plan = req.body;
    if (!plan || !plan.especialista || !plan.mes) {
      res.status(400).json({ error: 'Invalid plan payload' });
      return;
    }

    const now = new Date();
    const sentAtIso = now.toISOString();
    const dateStr = sentAtIso.replace(/[-:]/g, '').split('.')[0].replace('T', '_');
    const safeEsp = plan.especialista.replace(/[^a-zA-Z0-9-_]/g, '_');
    const safeMes = plan.mes.replace(/[^a-zA-Z0-9-_]/g, '_');

    const verStmt = db.prepare('SELECT COUNT(*) as cnt FROM plans WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1');
    verStmt.bind({ ':spec': plan.especialista, ':m': plan.mes });
    let existingSentVersions = 0;
    if (verStmt.step()) {
      existingSentVersions = (verStmt.getAsObject().cnt as number) || 0;
    }
    verStmt.free();
    const nextVersion = existingSentVersions + 1;

    const sentPlanId = `plan_${safeEsp}_${safeMes}_v${nextVersion}_${dateStr}`;
    const fileName = `${safeEsp}_${safeMes}_v${nextVersion}.json`;

    db.run(
      `INSERT INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, sent_at, created_at, updated_at)
       VALUES (:id, :spec, :m, :schema, 'Enviado', 1, :ver, :sentAt, :now, :now)`,
      {
        ':id': sentPlanId,
        ':spec': plan.especialista,
        ':m': plan.mes,
        ':schema': plan.schemaVersion || 1,
        ':ver': nextVersion,
        ':sentAt': sentAtIso,
        ':now': sentAtIso,
      }
    );

    (plan.tareas || []).forEach((t: any, idx: number) => {
      db.run(
        `INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia, assigned_task_id)
         VALUES (:tid, :pid, :no, :esp, :proj, :tar, :dia, :dep, :asgid)`,
        {
          ':tid': `t_${sentPlanId}_${idx + 1}`,
          ':pid': sentPlanId,
          ':no': idx + 1,
          ':esp': t.especialista || plan.especialista,
          ':proj': t.proyecto,
          ':tar': t.tarea,
          ':dia': t.dia,
          ':dep': t.dependencia || 'Ninguna',
          ':asgid': t.assignedTaskId || null,
        }
      );
    });

    const draftPlanId = `plan_${plan.especialista}_${plan.mes}`.replace(/[^a-zA-Z0-9_]/g, '_');
    db.run(
      `UPDATE plans SET status = 'Enviado', is_sent_to_boss = 1, version = :ver, sent_at = :sentAt, updated_at = :now WHERE id = :pid`,
      {
        ':ver': nextVersion,
        ':sentAt': sentAtIso,
        ':now': sentAtIso,
        ':pid': draftPlanId,
      }
    );

    insertNotification({
      title: `Nuevo Plan Recibido (v${nextVersion})`,
      message: `${plan.especialista} ha remitido a la Jefatura su plan para ${plan.mes} (${(plan.tareas || []).length} tareas).`,
      type: 'plan_sent',
      targetRole: 'jefe',
    });

    saveDatabase();
    res.json({
      schemaVersion: 1,
      sentBy: plan.especialista,
      sentAt: sentAtIso,
      mode: 'Especialista',
      plan: { ...plan, status: 'Enviado' },
      fileName,
      version: nextVersion,
      status: 'Enviado',
      comments: [],
    });
  });

  app.post('/api/plan/review', (req, res) => {
    const { fileName, status, commentText, author } = req.body;
    const now = new Date().toISOString();
    const allSubmitted = getSubmittedPlansForBoss();
    const target = allSubmitted.find((p) => p.fileName === fileName || fileName?.includes(p.fileName));

    if (!target) {
      res.status(404).json({ error: 'Submitted plan not found' });
      return;
    }

    db.run(
      `UPDATE plans SET status = :st, updated_at = :now WHERE specialist_name = :spec AND month = :m`,
      {
        ':st': status,
        ':now': now,
        ':spec': target.sentBy,
        ':m': target.plan.mes,
      }
    );

    if (commentText && commentText.trim()) {
      const stmt = db.prepare('SELECT id FROM plans WHERE specialist_name = :spec AND month = :m');
      stmt.bind({ ':spec': target.sentBy, ':m': target.plan.mes });
      const planIds: string[] = [];
      while (stmt.step()) {
        planIds.push(stmt.getAsObject().id as string);
      }
      stmt.free();

      const reviewId = 'rev_' + Date.now();
      planIds.forEach((pid) => {
        db.run(
          `INSERT INTO plan_reviews (id, plan_id, author, date, comment, status_change)
           VALUES (:id, :pid, :author, :date, :comment, :st)`,
          {
            ':id': `${reviewId}_${pid}`,
            ':pid': pid,
            ':author': author || 'Jefe de Operaciones',
            ':date': now,
            ':comment': commentText.trim(),
            ':st': status,
          }
        );
      });
    }

    insertNotification({
      title: `Plan ${target.plan.mes}: ${status}`,
      message: `${author || 'Jefe de Operaciones'} ha evaluado su plan como "${status}". ${commentText ? `Nota: "${commentText.slice(0, 80)}..."` : ''}`,
      type: 'plan_reviewed',
      targetRole: 'especialista',
      targetUser: target.sentBy,
    });

    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/plan/delete-month', (req, res) => {
    const { especialista, mes } = req.body;
    const stmt = db.prepare('SELECT COUNT(*) as cnt FROM plans WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1');
    stmt.bind({ ':spec': especialista, ':m': mes });
    let count = 0;
    if (stmt.step()) count = (stmt.getAsObject().cnt as number) || 0;
    stmt.free();

    db.run(
      `DELETE FROM tasks WHERE plan_id IN (SELECT id FROM plans WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1)`,
      { ':spec': especialista, ':m': mes }
    );
    db.run(`DELETE FROM plans WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1`, {
      ':spec': especialista,
      ':m': mes,
    });

    saveDatabase();
    res.json({ count });
  });

  app.post('/api/plan/delete-person', (req, res) => {
    const { especialista } = req.body;
    const stmt = db.prepare('SELECT COUNT(*) as cnt FROM plans WHERE specialist_name = :spec AND is_sent_to_boss = 1');
    stmt.bind({ ':spec': especialista });
    let count = 0;
    if (stmt.step()) count = (stmt.getAsObject().cnt as number) || 0;
    stmt.free();

    db.run(
      `DELETE FROM tasks WHERE plan_id IN (SELECT id FROM plans WHERE specialist_name = :spec AND is_sent_to_boss = 1)`,
      { ':spec': especialista }
    );
    db.run(`DELETE FROM plans WHERE specialist_name = :spec AND is_sent_to_boss = 1`, { ':spec': especialista });

    saveDatabase();
    res.json({ count });
  });

  app.put('/api/projects', (req, res) => {
    const projects = req.body as Array<{ id: string; name: string }>;
    db.run('DELETE FROM projects');
    (projects || []).forEach((p) => {
      db.run('INSERT INTO projects (id, name) VALUES (:id, :name)', { ':id': p.id, ':name': p.name });
    });
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/directives', (req, res) => {
    const { title, content, priority } = req.body;
    const id = 'dir_' + Date.now();
    const date = new Date().toISOString();
    db.run(
      `INSERT INTO directives (id, title, content, date, priority, active) VALUES (:id, :title, :content, :date, :priority, 1)`,
      { ':id': id, ':title': title.trim(), ':content': content.trim(), ':date': date, ':priority': priority }
    );
    insertNotification({
      title: `Nueva Orientación de Jefatura: ${title}`,
      message: content.length > 90 ? content.substring(0, 90) + '...' : content,
      type: 'directive',
      targetRole: 'especialista',
    });
    saveDatabase();
    res.json({ id, title: title.trim(), content: content.trim(), date, priority, active: true });
  });

  app.delete('/api/directives/:id', (req, res) => {
    db.run('DELETE FROM directives WHERE id = :id', { ':id': req.params.id });
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/assigned-tasks', (req, res) => {
    const task = req.body;
    const id = 'asg_' + Date.now();
    const createdAt = new Date().toISOString();
    db.run(
      `INSERT INTO assigned_tasks (id, target_specialist, proyecto, tarea, dia, dependencia, created_at, assigned_by, priority)
       VALUES (:id, :target, :proj, :tar, :dia, :dep, :created, :by, :prio)`,
      {
        ':id': id,
        ':target': task.targetSpecialist,
        ':proj': task.proyecto,
        ':tar': task.tarea,
        ':dia': task.dia,
        ':dep': task.dependencia || 'Ninguna',
        ':created': createdAt,
        ':by': task.assignedBy,
        ':prio': task.priority || 'normal',
      }
    );
    const targetLabel = task.targetSpecialist === 'ALL' ? 'Todos los Especialistas' : task.targetSpecialist;
    insertNotification({
      title: `Tarea Asignada por la Jefatura (${targetLabel})`,
      message: `${task.proyecto}: ${task.tarea} (${task.dia} días)`,
      type: 'task_assigned',
      targetRole: 'especialista',
      targetUser: task.targetSpecialist === 'ALL' ? undefined : task.targetSpecialist,
    });
    saveDatabase();
    res.json({ ...task, id, createdAt });
  });

  app.delete('/api/assigned-tasks/:id', (req, res) => {
    db.run('DELETE FROM assigned_tasks WHERE id = :id', { ':id': req.params.id });
    saveDatabase();
    res.json({ ok: true });
  });

  app.put('/api/template-tasks', (req, res) => {
    const template = req.body as Array<any>;
    db.run('DELETE FROM template_tasks');
    (template || []).forEach((t) => {
      db.run(
        `INSERT INTO template_tasks (id, proyecto, tarea, dia, dependencia) VALUES (:id, :proj, :tar, :dia, :dep)`,
        {
          ':id': t.id,
          ':proj': t.proyecto,
          ':tar': t.tarea,
          ':dia': t.dia,
          ':dep': t.dependencia || 'Ninguna',
        }
      );
    });
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/notifications/read/:id', (req, res) => {
    db.run('UPDATE notifications SET is_read = 1 WHERE id = :id', { ':id': req.params.id });
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/notifications/clear', (req, res) => {
    const user = req.body?.user;
    if (user?.role === 'jefe') {
      db.run("DELETE FROM notifications WHERE target_role = 'jefe'");
    } else if (user) {
      db.run(
        `DELETE FROM notifications WHERE target_role = 'especialista' AND (target_user = :uName OR target_user = :uEmail OR target_user IS NULL OR target_user = 'ALL')`,
        { ':uName': user.name, ':uEmail': user.email }
      );
    }
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/users', (req, res) => {
    const u = req.body;
    db.run(
      `INSERT OR REPLACE INTO users (id, name, email, password, role, title, department, created_at)
       VALUES (:id, :name, :email, :password, :role, :title, :department, :createdAt)`,
      {
        ':id': u.id,
        ':name': u.name,
        ':email': u.email,
        ':password': u.password,
        ':role': u.role,
        ':title': u.title || null,
        ':department': u.department || null,
        ':createdAt': u.createdAt || new Date().toISOString(),
      }
    );
    if (u.role === 'jefe') {
      db.run("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('boss_password', :val)", { ':val': u.password });
    }
    saveDatabase();
    res.json({ ok: true });
  });

  app.post('/api/security/boss-password', (req, res) => {
    const { password } = req.body;
    if (password && typeof password === 'string') {
      db.run("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('boss_password', :val)", { ':val': password.trim() });
      saveDatabase();
    }
    res.json({ ok: true });
  });

  app.get('/api/db/stats', (_req, res) => {
    const pRes = (db.exec('SELECT COUNT(*) FROM plans')[0]?.values[0]?.[0] as number) || 0;
    const spRes = (db.exec('SELECT COUNT(*) FROM plans WHERE is_sent_to_boss = 1')[0]?.values[0]?.[0] as number) || 0;
    const tRes = (db.exec('SELECT COUNT(*) FROM tasks')[0]?.values[0]?.[0] as number) || 0;
    const uRes = (db.exec('SELECT COUNT(*) FROM users')[0]?.values[0]?.[0] as number) || 0;
    const size = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : db.export().byteLength;

    res.json({
      dbPath: DB_PATH,
      totalPlans: pRes,
      sentPlans: spRes,
      totalTasks: tRes,
      totalUsers: uRes,
      dbSizeBytes: size,
    });
  });

  app.get('/api/db/download', (_req, res) => {
    saveDatabase();
    res.download(DB_PATH, 'plantrabajo.db');
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PlanTrabajo server running on http://localhost:${PORT}`);
    console.log(`SQLite database file: ${DB_PATH}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PlanTrabajo server:', err);
  process.exit(1);
});
