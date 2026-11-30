import initSqlJs, { Database } from 'sql.js';
import { 
  PlanTrabajo, TareaItem, SentPlan, ProjectCatalogItem, PlanStatus, 
  ReviewComment, BossDirective, AssignedTask, InternalTaskTemplateItem, 
  AppNotification, UserAccount 
} from '../types';

const SQLITE_STORAGE_KEY = 'plantrabajo_sqlite_binary';

class SQLiteService {
  private db: Database | null = null;
  private initialized = false;
  private initPromise: Promise<Database> | null = null;

  async init(): Promise<Database> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const SQL = await initSqlJs({
        // Fetch wasm from public cdn if not bundled locally
        locateFile: (file) => `https://sql.js.org/dist/${file}`
      });

      const savedBinary = localStorage.getItem(SQLITE_STORAGE_KEY);
      if (savedBinary) {
        try {
          const binaryArray = Uint8Array.from(atob(savedBinary), c => c.charCodeAt(0));
          this.db = new SQL.Database(binaryArray);
        } catch (e) {
          console.warn('Error loading saved SQLite DB, creating new:', e);
          this.db = new SQL.Database();
        }
      } else {
        this.db = new SQL.Database();
      }

      this.createSchema(this.db);
      this.seedInitialData(this.db);
      this.saveToStorage();
      this.initialized = true;
      return this.db;
    })();

    return this.initPromise;
  }

  private saveToStorage(): void {
    if (!this.db) return;
    try {
      const data = this.db.export();
      let binaryString = '';
      const len = data.byteLength;
      for (let i = 0; i < len; i++) {
        binaryString += String.fromCharCode(data[i]);
      }
      localStorage.setItem(SQLITE_STORAGE_KEY, btoa(binaryString));
    } catch (e) {
      console.warn('Could not export SQLite to localStorage:', e);
    }
  }

  private createSchema(db: Database): void {
    db.run(`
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
    `);
  }

  private seedInitialData(db: Database): void {
    // Check if projects seeded
    const projRes = db.exec("SELECT COUNT(*) as cnt FROM projects");
    const projCount = projRes[0]?.values[0]?.[0] as number || 0;
    if (projCount === 0) {
      db.run(`
        INSERT INTO projects (id, name) VALUES
        ('p1', 'Desarrollo de Software'),
        ('p2', 'Optimización de Procesos'),
        ('p3', 'Tareas Internas'),
        ('p4', 'Soporte Técnico y Mantenimiento'),
        ('p5', 'Auditoría y Control');
      `);
    }

    // Check if template seeded
    const tmplRes = db.exec("SELECT COUNT(*) as cnt FROM template_tasks");
    const tmplCount = tmplRes[0]?.values[0]?.[0] as number || 0;
    if (tmplCount === 0) {
      db.run(`
        INSERT INTO template_tasks (id, proyecto, tarea, dia, dependencia) VALUES
        ('tmpl_1', 'Tareas Internas', 'Consejo técnico', '1/2', 'Ninguna'),
        ('tmpl_2', 'Tareas Internas', 'Revisión de plan de trabajo', '1/2', 'Ninguna'),
        ('tmpl_3', 'Tareas Internas', 'Matutino viernes', '1/2', 'Ninguna'),
        ('tmpl_4', 'Tareas Internas', 'Reunión de oficiales, UJC', '1/2', 'Ninguna');
      `);
    }

    // Check if users seeded
    const userRes = db.exec("SELECT COUNT(*) as cnt FROM users");
    const userCount = userRes[0]?.values[0]?.[0] as number || 0;
    if (userCount === 0) {
      db.run(`
        INSERT INTO users (id, name, email, password, role, title, department, created_at) VALUES
        ('u_carlos', 'Ing. Carlos Mendoza', 'carlos@empresa.cu', '1234', 'especialista', 'Especialista Principal en Desarrollo', 'Departamento de Tecnología e Innovación', '2026-01-10T08:00:00.000Z'),
        ('u_ana', 'Lic. Ana Pérez', 'ana@empresa.cu', '1234', 'especialista', 'Especialista en Gestión de Procesos', 'Departamento de Calidad y Procesos', '2026-01-15T09:00:00.000Z'),
        ('u_jefe', 'Ing. Roberto Gómez', 'jefe@empresa.cu', 'jefe', 'jefe', 'Jefe de Operaciones y Planificación', 'Dirección General de Operaciones', '2026-01-01T08:00:00.000Z');
      `);
    }

    // Check if directives seeded
    const dirRes = db.exec("SELECT COUNT(*) as cnt FROM directives");
    const dirCount = dirRes[0]?.values[0]?.[0] as number || 0;
    if (dirCount === 0) {
      db.run(`
        INSERT INTO directives (id, title, content, date, priority, active) VALUES
        ('dir_1', 'Orientaciones para el Plan de Trabajo Mensual', 'Priorizar las tareas de optimización de procesos y cumplimiento de entregables del cierre de ciclo. Se solicita incluir como mínimo el Consejo Técnico y la Revisión quincenal en Tareas Internas.', '2026-11-28T10:00:00.000Z', 'alta', 1),
        ('dir_2', 'Plazo límite de entrega del mes', 'Todos los especialistas deben remitir sus planes a más tardar el día 28 a las 17:00 hrs para revisión y consolidación general.', '2026-11-29T08:00:00.000Z', 'urgente', 1);
      `);
    }

    // Check if assigned tasks seeded
    const asgRes = db.exec("SELECT COUNT(*) as cnt FROM assigned_tasks");
    const asgCount = asgRes[0]?.values[0]?.[0] as number || 0;
    if (asgCount === 0) {
      db.run(`
        INSERT INTO assigned_tasks (id, target_specialist, proyecto, tarea, dia, dependencia, created_at, assigned_by, priority) VALUES
        ('asg_1', 'ALL', 'Auditoría y Control', 'Elaboración del informe de auditoría de procesos internos', '2', 'Ninguna', '2026-11-28T09:00:00.000Z', 'Jefatura de Operaciones', 'alta'),
        ('asg_2', 'Ing. Carlos Mendoza', 'Desarrollo de Software', 'Implementación del nuevo módulo de control y reportería', '3 1/2', 'Informe inicial', '2026-11-29T11:00:00.000Z', 'Jefatura de Operaciones', 'alta');
      `);
    }

    // Seed sample initial submitted plan for Lic. Ana Perez (so Boss sees at least 1 already submitted plan)
    const planRes = db.exec("SELECT COUNT(*) as cnt FROM plans WHERE is_sent_to_boss = 1");
    const planCount = planRes[0]?.values[0]?.[0] as number || 0;
    if (planCount === 0) {
      db.run(`
        INSERT INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, sent_at, created_at, updated_at) VALUES
        ('plan_ana_nov', 'Lic. Ana Pérez', 'Noviembre 2026', 1, 'Aprobado', 1, 1, '2026-11-29T12:00:00.000Z', '2026-11-28T08:00:00.000Z', '2026-11-29T12:00:00.000Z');

        INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia) VALUES
        ('t_ana_1', 'plan_ana_nov', 1, 'Lic. Ana Pérez', 'Optimización de Procesos', 'Análisis de flujos de trabajo', '4', '-'),
        ('t_ana_2', 'plan_ana_nov', 2, 'Lic. Ana Pérez', 'Tareas Internas', 'Matutino viernes', '1/2', '-');

        INSERT INTO plan_reviews (id, plan_id, author, date, comment, status_change) VALUES
        ('rev_ana_1', 'plan_ana_nov', 'Ing. Roberto Gómez', '2026-11-29T14:00:00.000Z', 'Plan aprobado. Buen detalle en los tiempos y dependencias.', 'Aprobado');
      `);
    }
  }

  // --- PLANS & TASKS CRUD ---

  getSpecialistCurrentPlan(specialistName: string, month: string = 'Noviembre 2026'): PlanTrabajo {
    if (!this.db) return this.getDefaultPlan(specialistName, month);

    const stmt = this.db.prepare("SELECT * FROM plans WHERE specialist_name = :spec AND month = :m ORDER BY updated_at DESC LIMIT 1");
    stmt.bind({ ':spec': specialistName, ':m': month });

    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      const planId = row.id as string;

      // Get tasks
      const taskStmt = this.db.prepare("SELECT * FROM tasks WHERE plan_id = :pid ORDER BY no ASC");
      taskStmt.bind({ ':pid': planId });
      const tareas: TareaItem[] = [];
      while (taskStmt.step()) {
        const tRow = taskStmt.getAsObject();
        tareas.push({
          id: tRow.id as string,
          no: tRow.no as number,
          especialista: tRow.especialista as string,
          proyecto: tRow.proyecto as string,
          tarea: tRow.tarea as string,
          dia: tRow.dia as string,
          dependencia: (tRow.dependencia as string) || 'Ninguna',
          assignedTaskId: tRow.assigned_task_id as string | undefined
        });
      }
      taskStmt.free();

      // Get reviews
      const revStmt = this.db.prepare("SELECT * FROM plan_reviews WHERE plan_id = :pid ORDER BY date ASC");
      revStmt.bind({ ':pid': planId });
      const comments: ReviewComment[] = [];
      while (revStmt.step()) {
        const rRow = revStmt.getAsObject();
        comments.push({
          id: rRow.id as string,
          author: rRow.author as string,
          date: rRow.date as string,
          text: rRow.comment as string,
          statusChange: (rRow.status_change as PlanStatus) || undefined
        });
      }
      revStmt.free();

      return {
        schemaVersion: (row.schema_version as number) || 1,
        mes: row.month as string,
        especialista: row.specialist_name as string,
        status: (row.status as PlanStatus) || 'Enviado',
        tareas,
        comments,
        createdAt: row.created_at as string,
        updatedAt: row.updated_at as string
      };
    }
    stmt.free();

    return this.getDefaultPlan(specialistName, month);
  }

  saveDraftPlan(plan: PlanTrabajo): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    const planId = `plan_${plan.especialista}_${plan.mes}`.replace(/[^a-zA-Z0-9_]/g, '_');

    // Check if exists
    const checkStmt = this.db.prepare("SELECT id, is_sent_to_boss, status, version FROM plans WHERE id = :pid");
    checkStmt.bind({ ':pid': planId });
    const exists = checkStmt.step();
    let currentIsSent = 0;
    let currentStatus = 'Borrador';
    let currentVersion = 1;

    if (exists) {
      const row = checkStmt.getAsObject();
      currentIsSent = (row.is_sent_to_boss as number) || 0;
      currentStatus = (row.status as string) || 'Borrador';
      currentVersion = (row.version as number) || 1;
    }
    checkStmt.free();

    this.db.run(`
      INSERT OR REPLACE INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, created_at, updated_at)
      VALUES (:pid, :spec, :m, :schema, :st, :issent, :ver, COALESCE((SELECT created_at FROM plans WHERE id = :pid), :now), :now)
    `, {
      ':pid': planId,
      ':spec': plan.especialista,
      ':m': plan.mes,
      ':schema': plan.schemaVersion || 1,
      ':st': plan.status || currentStatus,
      ':issent': currentIsSent, // preserves whether sent or draft
      ':ver': currentVersion,
      ':now': now
    });

    // Replace tasks
    this.db.run("DELETE FROM tasks WHERE plan_id = :pid", { ':pid': planId });
    plan.tareas.forEach((t, idx) => {
      this.db!.run(`
        INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia, assigned_task_id)
        VALUES (:tid, :pid, :no, :esp, :proj, :tar, :dia, :dep, :asgid)
      `, {
        ':tid': t.id || `t_${Date.now()}_${idx}`,
        ':pid': planId,
        ':no': idx + 1,
        ':esp': t.especialista || plan.especialista,
        ':proj': t.proyecto,
        ':tar': t.tarea,
        ':dia': t.dia,
        ':dep': t.dependencia || 'Ninguna',
        ':asgid': t.assignedTaskId || null
      });
    });

    this.saveToStorage();
  }

  /**
   * CRITICAL FEATURE:
   * When the specialist clicks "Enviar al Jefe", this marks is_sent_to_boss = 1
   * and creates a version entry. ONLY after this action is the plan visible to the Boss!
   */
  sendPlanToBoss(plan: PlanTrabajo): SentPlan {
    if (!this.db) throw new Error('Database not initialized');

    const now = new Date();
    const sentAtIso = now.toISOString();
    const dateStr = sentAtIso.replace(/[-:]/g, '').split('.')[0].replace('T', '_');
    const safeEsp = plan.especialista.replace(/[^a-zA-Z0-9-_]/g, '_');
    const safeMes = plan.mes.replace(/[^a-zA-Z0-9-_]/g, '_');

    // Calculate version
    const verRes = this.db.exec(`
      SELECT COUNT(*) as cnt FROM plans 
      WHERE specialist_name = '${plan.especialista.replace(/'/g, "''")}' 
        AND month = '${plan.mes.replace(/'/g, "''")}' 
        AND is_sent_to_boss = 1
    `);
    const existingSentVersions = (verRes[0]?.values[0]?.[0] as number) || 0;
    const nextVersion = existingSentVersions + 1;

    // Use versioned ID for submission history
    const sentPlanId = `plan_${safeEsp}_${safeMes}_v${nextVersion}_${dateStr}`;
    const fileName = `${safeEsp}_${safeMes}_v${nextVersion}_${dateStr}.json`;

    // 1. Insert snapshot into plans with is_sent_to_boss = 1
    this.db.run(`
      INSERT INTO plans (id, specialist_name, month, schema_version, status, is_sent_to_boss, version, sent_at, created_at, updated_at)
      VALUES (:id, :spec, :m, :schema, 'Enviado', 1, :ver, :sentAt, :now, :now)
    `, {
      ':id': sentPlanId,
      ':spec': plan.especialista,
      ':m': plan.mes,
      ':schema': plan.schemaVersion || 1,
      ':ver': nextVersion,
      ':sentAt': sentAtIso,
      ':now': sentAtIso
    });

    // 2. Insert tasks for this sent snapshot
    plan.tareas.forEach((t, idx) => {
      this.db!.run(`
        INSERT INTO tasks (id, plan_id, no, especialista, proyecto, tarea, dia, dependencia, assigned_task_id)
        VALUES (:tid, :pid, :no, :esp, :proj, :tar, :dia, :dep, :asgid)
      `, {
        ':tid': `t_${sentPlanId}_${idx + 1}`,
        ':pid': sentPlanId,
        ':no': idx + 1,
        ':esp': t.especialista || plan.especialista,
        ':proj': t.proyecto,
        ':tar': t.tarea,
        ':dia': t.dia,
        ':dep': t.dependencia || 'Ninguna',
        ':asgid': t.assignedTaskId || null
      });
    });

    // 3. Update main current draft plan status to 'Enviado' and is_sent_to_boss = 1
    const draftPlanId = `plan_${plan.especialista}_${plan.mes}`.replace(/[^a-zA-Z0-9_]/g, '_');
    this.db.run(`
      UPDATE plans 
      SET status = 'Enviado', is_sent_to_boss = 1, version = :ver, sent_at = :sentAt, updated_at = :now
      WHERE id = :pid
    `, {
      ':ver': nextVersion,
      ':sentAt': sentAtIso,
      ':now': sentAtIso,
      ':pid': draftPlanId
    });

    // 4. Notify Boss
    this.addNotification({
      title: `Nuevo Plan Recibido (v${nextVersion})`,
      message: `${plan.especialista} ha remitido a la Jefatura su plan para ${plan.mes} (${plan.tareas.length} tareas).`,
      type: 'plan_sent',
      targetRole: 'jefe'
    });

    this.saveToStorage();

    return {
      schemaVersion: 1,
      sentBy: plan.especialista,
      sentAt: sentAtIso,
      mode: 'Especialista',
      plan: { ...plan, status: 'Enviado' },
      fileName,
      version: nextVersion,
      status: 'Enviado',
      comments: []
    };
  }

  /**
   * CRITICAL QUERY FOR BOSS:
   * Returns ONLY plans where is_sent_to_boss = 1.
   * If is_sent_to_boss is 0, the Boss CANNOT see the plan!
   */
  getSubmittedPlansForBoss(): SentPlan[] {
    if (!this.db) return [];

    // Query all plans where is_sent_to_boss = 1
    const stmt = this.db.prepare(`
      SELECT p.*, 
             (SELECT COUNT(*) FROM tasks WHERE plan_id = p.id) as task_count
      FROM plans p
      WHERE p.is_sent_to_boss = 1
      ORDER BY p.sent_at DESC, p.version DESC
    `);

    const result: SentPlan[] = [];

    while (stmt.step()) {
      const row = stmt.getAsObject();
      const planId = row.id as string;
      const specialist = row.specialist_name as string;
      const month = row.month as string;
      const version = (row.version as number) || 1;
      const status = (row.status as PlanStatus) || 'Enviado';
      const sentAt = (row.sent_at as string) || (row.created_at as string);

      // Tasks for this plan
      const taskStmt = this.db.prepare("SELECT * FROM tasks WHERE plan_id = :pid ORDER BY no ASC");
      taskStmt.bind({ ':pid': planId });
      const tareas: TareaItem[] = [];
      while (taskStmt.step()) {
        const tRow = taskStmt.getAsObject();
        tareas.push({
          id: tRow.id as string,
          no: tRow.no as number,
          especialista: tRow.especialista as string,
          proyecto: tRow.proyecto as string,
          tarea: tRow.tarea as string,
          dia: tRow.dia as string,
          dependencia: (tRow.dependencia as string) || 'Ninguna',
          assignedTaskId: tRow.assigned_task_id as string | undefined
        });
      }
      taskStmt.free();

      // Reviews
      const revStmt = this.db.prepare("SELECT * FROM plan_reviews WHERE plan_id = :pid ORDER BY date ASC");
      revStmt.bind({ ':pid': planId });
      const comments: ReviewComment[] = [];
      while (revStmt.step()) {
        const rRow = revStmt.getAsObject();
        comments.push({
          id: rRow.id as string,
          author: rRow.author as string,
          date: rRow.date as string,
          text: rRow.comment as string,
          statusChange: (rRow.status_change as PlanStatus) || undefined
        });
      }
      revStmt.free();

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
          comments
        }
      });
    }
    stmt.free();

    return result;
  }

  updatePlanStatusByBoss(
    fileNameOrId: string, 
    status: PlanStatus, 
    commentText?: string, 
    author: string = 'Jefe de Operaciones'
  ): void {
    if (!this.db) return;
    const now = new Date().toISOString();

    // Match plan either by ID or fileName pattern
    const allSubmitted = this.getSubmittedPlansForBoss();
    const target = allSubmitted.find(p => p.fileName === fileNameOrId || fileNameOrId.includes(p.fileName));

    if (!target) {
      console.warn('Target plan not found for review update');
      return;
    }

    // Update plans table for all matching specialist and month submissions
    this.db.run(`
      UPDATE plans 
      SET status = :st, updated_at = :now
      WHERE specialist_name = :spec AND month = :m
    `, {
      ':st': status,
      ':now': now,
      ':spec': target.sentBy,
      ':m': target.plan.mes
    });

    // Add review comment
    if (commentText && commentText.trim()) {
      const reviewId = 'rev_' + Date.now();
      // Attach to all related plan instances
      const planIdsRes = this.db.exec(`
        SELECT id FROM plans 
        WHERE specialist_name = '${target.sentBy.replace(/'/g, "''")}' 
          AND month = '${target.plan.mes.replace(/'/g, "''")}'
      `);
      const planIds = planIdsRes[0]?.values?.map(v => v[0] as string) || [];

      planIds.forEach(pid => {
        this.db!.run(`
          INSERT INTO plan_reviews (id, plan_id, author, date, comment, status_change)
          VALUES (:id, :pid, :author, :date, :comment, :st)
        `, {
          ':id': reviewId + '_' + pid,
          ':pid': pid,
          ':author': author,
          ':date': now,
          ':comment': commentText.trim(),
          ':st': status
        });
      });
    }

    // Notify the specialist
    this.addNotification({
      title: `Plan ${target.plan.mes}: ${status}`,
      message: `${author} ha evaluado su plan como "${status}". ${commentText ? `Nota: "${commentText.slice(0, 80)}..."` : ''}`,
      type: 'plan_reviewed',
      targetRole: 'especialista',
      targetUser: target.sentBy
    });

    this.saveToStorage();
  }

  deleteSentPlansByMonth(especialista: string, mes: string): number {
    if (!this.db) return 0;
    const countRes = this.db.exec(`
      SELECT COUNT(*) FROM plans 
      WHERE specialist_name = '${especialista.replace(/'/g, "''")}' 
        AND month = '${mes.replace(/'/g, "''")}' 
        AND is_sent_to_boss = 1
    `);
    const count = (countRes[0]?.values[0]?.[0] as number) || 0;

    // Delete tasks and plans
    this.db.run(`
      DELETE FROM tasks WHERE plan_id IN (
        SELECT id FROM plans 
        WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1
      )
    `, { ':spec': especialista, ':m': mes });

    this.db.run(`
      DELETE FROM plans 
      WHERE specialist_name = :spec AND month = :m AND is_sent_to_boss = 1
    `, { ':spec': especialista, ':m': mes });

    this.saveToStorage();
    return count;
  }

  deleteAllSentPlansForPerson(especialista: string): number {
    if (!this.db) return 0;
    const countRes = this.db.exec(`
      SELECT COUNT(*) FROM plans 
      WHERE specialist_name = '${especialista.replace(/'/g, "''")}' 
        AND is_sent_to_boss = 1
    `);
    const count = (countRes[0]?.values[0]?.[0] as number) || 0;

    this.db.run(`
      DELETE FROM tasks WHERE plan_id IN (
        SELECT id FROM plans WHERE specialist_name = :spec AND is_sent_to_boss = 1
      )
    `, { ':spec': especialista });

    this.db.run(`
      DELETE FROM plans WHERE specialist_name = :spec AND is_sent_to_boss = 1
    `, { ':spec': especialista });

    this.saveToStorage();
    return count;
  }

  // --- PROJECTS ---

  getProjects(): ProjectCatalogItem[] {
    if (!this.db) return [];
    const stmt = this.db.prepare("SELECT * FROM projects");
    const projs: ProjectCatalogItem[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject();
      projs.push({ id: r.id as string, name: r.name as string });
    }
    stmt.free();
    return projs;
  }

  saveProjects(projects: ProjectCatalogItem[]): void {
    if (!this.db) return;
    this.db.run("DELETE FROM projects");
    projects.forEach(p => {
      this.db!.run("INSERT INTO projects (id, name) VALUES (:id, :name)", {
        ':id': p.id,
        ':name': p.name
      });
    });
    this.saveToStorage();
  }

  // --- DIRECTIVES ---

  getDirectives(): BossDirective[] {
    if (!this.db) return [];
    const stmt = this.db.prepare("SELECT * FROM directives WHERE active = 1 ORDER BY date DESC");
    const dirs: BossDirective[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject();
      dirs.push({
        id: r.id as string,
        title: r.title as string,
        content: r.content as string,
        date: r.date as string,
        priority: r.priority as any,
        active: (r.active as number) === 1
      });
    }
    stmt.free();
    return dirs;
  }

  addDirective(title: string, content: string, priority: 'normal' | 'alta' | 'urgente'): BossDirective {
    const id = 'dir_' + Date.now();
    const date = new Date().toISOString();
    if (this.db) {
      this.db.run(`
        INSERT INTO directives (id, title, content, date, priority, active)
        VALUES (:id, :title, :content, :date, :priority, 1)
      `, {
        ':id': id,
        ':title': title.trim(),
        ':content': content.trim(),
        ':date': date,
        ':priority': priority
      });
      this.saveToStorage();
    }

    this.addNotification({
      title: `Nueva Orientación de Jefatura: ${title}`,
      message: content.length > 90 ? content.substring(0, 90) + '...' : content,
      type: 'directive',
      targetRole: 'especialista'
    });

    return { id, title: title.trim(), content: content.trim(), date, priority, active: true };
  }

  deleteDirective(id: string): void {
    if (!this.db) return;
    this.db.run("DELETE FROM directives WHERE id = :id", { ':id': id });
    this.saveToStorage();
  }

  // --- ASSIGNED TASKS ---

  getAssignedTasks(): AssignedTask[] {
    if (!this.db) return [];
    const stmt = this.db.prepare("SELECT * FROM assigned_tasks ORDER BY created_at DESC");
    const tasks: AssignedTask[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject();
      tasks.push({
        id: r.id as string,
        targetSpecialist: r.target_specialist as string,
        proyecto: r.proyecto as string,
        tarea: r.tarea as string,
        dia: r.dia as string,
        dependencia: (r.dependencia as string) || undefined,
        createdAt: r.created_at as string,
        assignedBy: r.assigned_by as string,
        priority: (r.priority as any) || 'normal'
      });
    }
    stmt.free();
    return tasks;
  }

  addAssignedTask(task: Omit<AssignedTask, 'id' | 'createdAt'>): AssignedTask {
    const id = 'asg_' + Date.now();
    const createdAt = new Date().toISOString();
    if (this.db) {
      this.db.run(`
        INSERT INTO assigned_tasks (id, target_specialist, proyecto, tarea, dia, dependencia, created_at, assigned_by, priority)
        VALUES (:id, :target, :proj, :tar, :dia, :dep, :created, :by, :prio)
      `, {
        ':id': id,
        ':target': task.targetSpecialist,
        ':proj': task.proyecto,
        ':tar': task.tarea,
        ':dia': task.dia,
        ':dep': task.dependencia || 'Ninguna',
        ':created': createdAt,
        ':by': task.assignedBy,
        ':prio': task.priority || 'normal'
      });
      this.saveToStorage();
    }

    const targetLabel = task.targetSpecialist === 'ALL' ? 'Todos los Especialistas' : task.targetSpecialist;
    this.addNotification({
      title: `Tarea Asignada por la Jefatura (${targetLabel})`,
      message: `${task.proyecto}: ${task.tarea} (${task.dia} días)`,
      type: 'task_assigned',
      targetRole: 'especialista',
      targetUser: task.targetSpecialist === 'ALL' ? undefined : task.targetSpecialist
    });

    return { ...task, id, createdAt };
  }

  deleteAssignedTask(id: string): void {
    if (!this.db) return;
    this.db.run("DELETE FROM assigned_tasks WHERE id = :id", { ':id': id });
    this.saveToStorage();
  }

  // --- TEMPLATE TASKS ---

  getInternalTaskTemplate(): InternalTaskTemplateItem[] {
    if (!this.db) return [];
    const stmt = this.db.prepare("SELECT * FROM template_tasks");
    const tmpls: InternalTaskTemplateItem[] = [];
    while (stmt.step()) {
      const r = stmt.getAsObject();
      tmpls.push({
        id: r.id as string,
        proyecto: r.proyecto as string,
        tarea: r.tarea as string,
        dia: r.dia as string,
        dependencia: (r.dependencia as string) || undefined
      });
    }
    stmt.free();
    return tmpls;
  }

  saveInternalTaskTemplate(template: InternalTaskTemplateItem[]): void {
    if (!this.db) return;
    this.db.run("DELETE FROM template_tasks");
    template.forEach(t => {
      this.db!.run(`
        INSERT INTO template_tasks (id, proyecto, tarea, dia, dependencia)
        VALUES (:id, :proj, :tar, :dia, :dep)
      `, {
        ':id': t.id,
        ':proj': t.proyecto,
        ':tar': t.tarea,
        ':dia': t.dia,
        ':dep': t.dependencia || 'Ninguna'
      });
    });
    this.saveToStorage();
  }

  // --- NOTIFICATIONS WITH STRICT PRIVACY ---

  getNotificationsForUser(user: UserAccount | null): AppNotification[] {
    if (!this.db || !user) return [];

    let query = "SELECT * FROM notifications ORDER BY date DESC LIMIT 50";
    const stmt = this.db.prepare(query);
    const notifs: AppNotification[] = [];

    while (stmt.step()) {
      const r = stmt.getAsObject();
      const targetRole = r.target_role as string;
      const targetUser = r.target_user as string | null;

      // Strict privacy check:
      if (user.role === 'jefe') {
        if (targetRole === 'jefe' || targetRole === 'all') {
          notifs.push({
            id: r.id as string,
            title: r.title as string,
            message: r.message as string,
            date: r.date as string,
            read: (r.is_read as number) === 1,
            type: r.type as any,
            targetRole: targetRole as any,
            targetUser: targetUser || undefined
          });
        }
      } else if (user.role === 'especialista') {
        if (targetRole === 'especialista' || targetRole === 'all') {
          if (!targetUser || targetUser === 'ALL' || 
              targetUser.trim().toLowerCase() === user.name.trim().toLowerCase() ||
              targetUser.trim().toLowerCase() === user.email.trim().toLowerCase()) {
            notifs.push({
              id: r.id as string,
              title: r.title as string,
              message: r.message as string,
              date: r.date as string,
              read: (r.is_read as number) === 1,
              type: r.type as any,
              targetRole: targetRole as any,
              targetUser: targetUser || undefined
            });
          }
        }
      }
    }
    stmt.free();
    return notifs;
  }

  addNotification(n: Omit<AppNotification, 'id' | 'date' | 'read'>): AppNotification {
    const id = 'notif_' + Date.now();
    const date = new Date().toISOString();
    if (this.db) {
      this.db.run(`
        INSERT INTO notifications (id, title, message, date, is_read, type, target_role, target_user)
        VALUES (:id, :title, :message, :date, 0, :type, :role, :user)
      `, {
        ':id': id,
        ':title': n.title,
        ':message': n.message,
        ':date': date,
        ':type': n.type,
        ':role': n.targetRole,
        ':user': n.targetUser || null
      });
      this.saveToStorage();
    }
    return { ...n, id, date, read: false };
  }

  markNotificationAsRead(id: string): void {
    if (!this.db) return;
    this.db.run("UPDATE notifications SET is_read = 1 WHERE id = :id", { ':id': id });
    this.saveToStorage();
  }

  clearNotificationsForUser(user: UserAccount | null): void {
    if (!this.db || !user) return;
    if (user.role === 'jefe') {
      this.db.run("DELETE FROM notifications WHERE target_role = 'jefe'");
    } else {
      this.db.run(`
        DELETE FROM notifications 
        WHERE target_role = 'especialista' AND (
          target_user = :uName OR target_user = :uEmail OR target_user IS NULL OR target_user = 'ALL'
        )
      `, {
        ':uName': user.name,
        ':uEmail': user.email
      });
    }
    this.saveToStorage();
  }

  // --- DATABASE EXPORT & STATS ---

  exportDatabaseBinary(): Uint8Array | null {
    if (!this.db) return null;
    return this.db.export();
  }

  getDatabaseStats(): { totalPlans: number; sentPlans: number; totalTasks: number; totalUsers: number; dbSizeBytes: number } {
    if (!this.db) {
      return { totalPlans: 0, sentPlans: 0, totalTasks: 0, totalUsers: 0, dbSizeBytes: 0 };
    }
    try {
      const pRes = this.db.exec("SELECT COUNT(*) FROM plans")[0]?.values[0]?.[0] as number || 0;
      const spRes = this.db.exec("SELECT COUNT(*) FROM plans WHERE is_sent_to_boss = 1")[0]?.values[0]?.[0] as number || 0;
      const tRes = this.db.exec("SELECT COUNT(*) FROM tasks")[0]?.values[0]?.[0] as number || 0;
      const uRes = this.db.exec("SELECT COUNT(*) FROM users")[0]?.values[0]?.[0] as number || 0;
      const data = this.db.export();
      return {
        totalPlans: pRes,
        sentPlans: spRes,
        totalTasks: tRes,
        totalUsers: uRes,
        dbSizeBytes: data.byteLength
      };
    } catch {
      return { totalPlans: 0, sentPlans: 0, totalTasks: 0, totalUsers: 0, dbSizeBytes: 0 };
    }
  }

  private getDefaultPlan(specialistName: string, month: string): PlanTrabajo {
    return {
      schemaVersion: 1,
      mes: month,
      especialista: specialistName || 'Ing. Carlos Mendoza',
      status: undefined,
      comments: [],
      tareas: [
        {
          id: 't1',
          no: 1,
          especialista: specialistName || 'Ing. Carlos Mendoza',
          proyecto: 'Desarrollo de Software',
          tarea: 'Revisión de arquitectura y módulos principales',
          dia: '3',
          dependencia: 'Ninguna'
        },
        {
          id: 't2',
          no: 2,
          especialista: specialistName || 'Ing. Carlos Mendoza',
          proyecto: 'Optimización de Procesos',
          tarea: 'Evaluación de tiempos de respuesta en base de datos',
          dia: '2 1/2',
          dependencia: 'Tarea 1'
        },
        {
          id: 't3',
          no: 3,
          especialista: specialistName || 'Ing. Carlos Mendoza',
          proyecto: 'Tareas Internas',
          tarea: 'Consejo técnico mensual',
          dia: '1/2',
          dependencia: 'Ninguna'
        }
      ]
    };
  }
}

export const sqliteService = new SQLiteService();
