import { apiFetch } from './apiClient';
import { 
  PlanTrabajo, SentPlan, ProjectCatalogItem, PlanStatus, 
  BossDirective, AssignedTask, InternalTaskTemplateItem, 
  AppNotification, UserAccount 
} from '../types';

const CACHE_KEY = 'plantrabajo_client_cache_v1';

interface BootstrapPayload {
  dbPath?: string;
  users: UserAccount[];
  projects: ProjectCatalogItem[];
  directives: BossDirective[];
  assignedTasks: AssignedTask[];
  templateTasks: InternalTaskTemplateItem[];
  sentPlans: SentPlan[];
  drafts: PlanTrabajo[];
  notifications: AppNotification[];
  bossPassword?: string;
}

const DEFAULT_PROJECTS: ProjectCatalogItem[] = [
  { id: 'p1', name: 'Desarrollo de Software' },
  { id: 'p2', name: 'Optimización de Procesos' },
  { id: 'p3', name: 'Tareas Internas' },
  { id: 'p4', name: 'Soporte Técnico y Mantenimiento' },
  { id: 'p5', name: 'Auditoría y Control' },
];

const DEFAULT_TEMPLATE: InternalTaskTemplateItem[] = [
  { id: 'tmpl_1', proyecto: 'Tareas Internas', tarea: 'Consejo técnico', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_2', proyecto: 'Tareas Internas', tarea: 'Revisión de plan de trabajo', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_3', proyecto: 'Tareas Internas', tarea: 'Matutino viernes', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_4', proyecto: 'Tareas Internas', tarea: 'Reunión de oficiales, UJC', dia: '1/2', dependencia: 'Ninguna' },
];

class SQLiteService {
  private cache: BootstrapPayload = {
    dbPath: 'data/plantrabajo.db',
    users: [],
    projects: DEFAULT_PROJECTS,
    directives: [],
    assignedTasks: [],
    templateTasks: DEFAULT_TEMPLATE,
    sentPlans: [],
    drafts: [],
    notifications: [],
    bossPassword: 'jefe',
  };

  private initPromise: Promise<void> | null = null;
  private listeners: Set<() => void> = new Set();
  private serverAvailable = false;
  private syncInProgress = false;
  private pendingWrites = 0;
  private cacheMutationVersion = 0;
  private draftWriteQueues = new Map<string, Promise<void>>();
  private pendingWritePromises = new Set<Promise<unknown>>();
  private writeErrors = new Map<string, Error>();
  private readonly draftOutboxKey = 'plantrabajo_draft_outbox_v1';

  constructor() {
    try {
      const saved = localStorage.getItem(CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.cache = { ...this.cache, ...parsed };
      }
    } catch {
      // ignore invalid cache
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.saveLocalCache();
    this.listeners.forEach((fn) => fn());
  }

  private saveLocalCache(): void {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(this.cache));
    } catch {
      // ignore quota errors
    }
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.syncFromServer();
    return this.initPromise;
  }

  async syncFromServer(): Promise<void> {
    if (this.syncInProgress || this.pendingWrites > 0) return;
    this.syncInProgress = true;
    const mutationVersionAtStart = this.cacheMutationVersion;
    try {
      // Reenviar borradores que quedaron pendientes si el navegador se cerró
      // antes de que el servidor confirmara el guardado anterior.
      await this.replayPendingDrafts();
      const res = await apiFetch('/api/bootstrap');
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) this.serverAvailable = false;
        return;
      }
      const data = (await res.json()) as BootstrapPayload;
      // A bootstrap request may have started before a local write. Never let
      // that older response replace newer in-memory edits or pending writes.
      if (this.pendingWrites > 0 || this.writeErrors.size > 0 || mutationVersionAtStart !== this.cacheMutationVersion) return;

      const nextCache: BootstrapPayload = {
        dbPath: data.dbPath || 'data/plantrabajo.db',
        users: data.users || [],
        projects: Array.isArray(data.projects) ? data.projects : DEFAULT_PROJECTS,
        directives: data.directives || [],
        assignedTasks: data.assignedTasks || [],
        templateTasks: data.templateTasks?.length ? data.templateTasks : DEFAULT_TEMPLATE,
        sentPlans: data.sentPlans || [],
        drafts: data.drafts || [],
        notifications: data.notifications || [],
        bossPassword: data.bossPassword || 'jefe',
      };
      this.serverAvailable = true;

      // Avoid unnecessary React updates when the server data has not changed.
      const changed = JSON.stringify(this.cache) !== JSON.stringify(nextCache);
      this.cache = nextCache;

      if (data.users?.length) {
        localStorage.setItem('plantrabajo_users', JSON.stringify(data.users));
      }
      if (data.bossPassword) {
        localStorage.setItem('plantrabajo_boss_password', data.bossPassword);
      }

      if (changed) this.emit();
    } catch {
      this.serverAvailable = false;
    } finally {
      this.syncInProgress = false;
    }
  }

  private trackPendingWrite<T>(promise: Promise<T>): Promise<T> {
    this.pendingWritePromises.add(promise);
    void promise.then(
      () => this.pendingWritePromises.delete(promise),
      () => this.pendingWritePromises.delete(promise),
    );
    return promise;
  }

  private reportWriteFailure(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[PlanTrabajo] Error de persistencia:', error);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('plantrabajo:persistence-error', { detail: message }));
    }
  }

  private fireAndReport(promise: Promise<unknown>): void {
    void promise.catch((error) => this.reportWriteFailure(error));
  }

  async flushPendingWrites(): Promise<void> {
    let firstError: Error | null = null;
    while (this.pendingWritePromises.size > 0) {
      const results = await Promise.allSettled([...this.pendingWritePromises]);
      for (const result of results) {
        if (result.status === 'rejected' && !firstError) {
          firstError = result.reason instanceof Error ? result.reason : new Error(String(result.reason));
        }
      }
    }
    if (this.writeErrors.size > 0) {
      firstError ||= this.writeErrors.values().next().value || null;
    }
    if (firstError) throw firstError;
  }

  private async postJson(url: string, body?: unknown, method: string = 'POST'): Promise<void> {
    this.pendingWrites++;
    this.cacheMutationVersion++;
    const request = (async () => {
      try {
        const response = await apiFetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const detail = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof detail.error === 'string'
            ? detail.error
            : `La API rechazó ${url} (HTTP ${response.status}).`);
        }
        this.writeErrors.delete(url);
        this.serverAvailable = true;
      } catch (error) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        this.writeErrors.set(url, normalized);
        this.serverAvailable = false;
        throw normalized;
      } finally {
        this.pendingWrites = Math.max(0, this.pendingWrites - 1);
      }
    })();
    return this.trackPendingWrite(request);
  }

  // --- PLANS & TASKS ---

  private readDraftOutbox(): PlanTrabajo[] {
    try {
      const raw = localStorage.getItem(this.draftOutboxKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeDraftOutbox(plan: PlanTrabajo): void {
    const drafts = this.readDraftOutbox();
    const key = `${plan.especialista.trim().toLowerCase()}::${plan.mes.trim().toLowerCase()}`;
    const next = drafts.filter(item =>
      `${item.especialista.trim().toLowerCase()}::${item.mes.trim().toLowerCase()}` !== key
    );
    next.push(plan);
    // Se escribe antes de iniciar la petición de red: sobrevive al cierre del navegador.
    localStorage.setItem(this.draftOutboxKey, JSON.stringify(next));
  }

  private removeDraftOutbox(plan: PlanTrabajo): void {
    const remaining = this.readDraftOutbox().filter(item => {
      const samePlan = item.especialista.trim().toLowerCase() === plan.especialista.trim().toLowerCase()
        && item.mes.trim().toLowerCase() === plan.mes.trim().toLowerCase();
      return !(samePlan && item.updatedAt === plan.updatedAt);
    });
    if (remaining.length) localStorage.setItem(this.draftOutboxKey, JSON.stringify(remaining));
    else localStorage.removeItem(this.draftOutboxKey);
  }

  private async replayPendingDrafts(): Promise<void> {
    const pending = this.readDraftOutbox();
    for (const plan of pending) {
      const response = await apiFetch('/api/plan/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plan),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof result.error === 'string'
          ? result.error
          : `No se pudo recuperar el borrador (HTTP ${response.status}).`);
      }
      this.removeDraftOutbox(plan);
    }
  }

  getSpecialistCurrentPlan(specialistName: string, month: string = 'Noviembre 2026'): PlanTrabajo {
    const cleanSpec = (specialistName || '').trim().toLowerCase();
    const cleanMonth = (month || '').trim().toLowerCase();

    // Check drafts first
    const draft = this.cache.drafts.find(
      (d) => d.especialista.trim().toLowerCase() === cleanSpec && d.mes.trim().toLowerCase() === cleanMonth
    );
    if (draft) return draft;

    // Otherwise check latest submitted plan for this specialist & month
    const sent = this.cache.sentPlans.find(
      (sp) => sp.sentBy.trim().toLowerCase() === cleanSpec && sp.plan.mes.trim().toLowerCase() === cleanMonth
    );
    if (sent) {
      return {
        ...sent.plan,
        status: sent.status,
        comments: sent.comments,
      };
    }

    return this.getDefaultPlan(specialistName, month);
  }

  async saveDraftPlan(plan: PlanTrabajo): Promise<void> {

    const now = new Date().toISOString();
    const updatedPlan = { ...plan, updatedAt: now };

    const idx = this.cache.drafts.findIndex(
      (d) =>
        d.especialista.trim().toLowerCase() === plan.especialista.trim().toLowerCase() &&
        d.mes.trim().toLowerCase() === plan.mes.trim().toLowerCase()
    );

    if (idx >= 0) {
      this.cache.drafts[idx] = updatedPlan;
    } else {
      this.cache.drafts = [updatedPlan, ...this.cache.drafts];
    }

    this.saveLocalCache();
    // Outbox durable: si se cierra la pestaña durante el POST, el último estado
    // queda almacenado para reenviarse en el próximo inicio de sesión.
    this.writeDraftOutbox(updatedPlan);

    // Serialize draft writes per specialist/month. Otherwise a slower older
    // request can arrive after a newer one and replace the latest task list.
    const queueKey = `${plan.especialista.trim().toLowerCase()}::${plan.mes.trim().toLowerCase()}`;
    const previousWrite = this.draftWriteQueues.get(queueKey) || Promise.resolve();
    this.pendingWrites++;
    this.cacheMutationVersion++;

    const currentWrite = previousWrite.catch(() => undefined).then(async () => {
      try {
        const response = await apiFetch('/api/plan/draft', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedPlan),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof result.error === 'string'
            ? result.error
            : `El servidor rechazó el guardado (HTTP ${response.status}).`);
        }
        this.serverAvailable = true;
        this.writeErrors.delete('/api/plan/draft');
        this.removeDraftOutbox(updatedPlan);
      } catch (error) {
        const normalized = error instanceof Error ? error : new Error(String(error));
        this.writeErrors.set('/api/plan/draft', normalized);
        this.serverAvailable = false;
        throw normalized;
      } finally {
        this.pendingWrites = Math.max(0, this.pendingWrites - 1);
      }
    });

    this.draftWriteQueues.set(queueKey, currentWrite);
    this.trackPendingWrite(currentWrite);
    try {
      await currentWrite;
    } finally {
      if (this.draftWriteQueues.get(queueKey) === currentWrite) {
        this.draftWriteQueues.delete(queueKey);
      }
    }
  }

  async sendPlanToBoss(plan: PlanTrabajo): Promise<SentPlan> {
    // Do not report success or mutate the submitted-plan cache until SQLite confirms the write.
    // The current draft remains in localStorage if the request fails.
    const response = await apiFetch('/api/plan/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = typeof result.error === 'string'
        ? result.error
        : `El servidor rechazó el envío (HTTP ${response.status}).`;
      throw new Error(message);
    }

    if (!result || !result.fileName || !result.plan) {
      throw new Error('El servidor respondió sin confirmar el registro del plan.');
    }

    const sentPlan = result as SentPlan;
    this.cache.sentPlans = [
      sentPlan,
      ...this.cache.sentPlans.filter(item => item.id !== (sentPlan as any).id),
    ];
    this.cache.drafts = this.cache.drafts.filter(
      draft => !(
        draft.especialista.trim().toLowerCase() === plan.especialista.trim().toLowerCase() &&
        draft.mes.trim().toLowerCase() === plan.mes.trim().toLowerCase()
      )
    );
    this.emit();

    // Refresh notifications and the authoritative server snapshot after confirmation.
    await this.syncFromServer();
    return sentPlan;
  }

  getSubmittedPlansForBoss(): SentPlan[] {
    return this.cache.sentPlans;
  }

  updatePlanStatusByBoss(
    fileNameOrId: string,
    status: PlanStatus,
    commentText?: string,
    author: string = 'Jefe de Operaciones'
  ): void {
    const target = this.cache.sentPlans.find(
      (p) => p.fileName === fileNameOrId || fileNameOrId.includes(p.fileName)
    );
    if (!target) return;

    const now = new Date().toISOString();
    this.cache.sentPlans = this.cache.sentPlans.map((sp) => {
      if (sp.sentBy === target.sentBy && sp.plan.mes === target.plan.mes) {
        const comments = [...(sp.comments || [])];
        if (commentText && commentText.trim()) {
          comments.push({
            id: 'rev_' + Date.now(),
            author,
            date: now,
            text: commentText.trim(),
            statusChange: status,
          });
        }
        return {
          ...sp,
          status,
          comments,
          plan: { ...sp.plan, status, comments },
        };
      }
      return sp;
    });

    this.addNotification({
      title: `Plan ${target.plan.mes}: ${status}`,
      message: `${author} ha evaluado su plan como "${status}". ${commentText ? `Nota: "${commentText.slice(0, 80)}..."` : ''}`,
      type: 'plan_reviewed',
      targetRole: 'especialista',
      targetUser: target.sentBy,
    });

    this.emit();
    this.fireAndReport(this.postJson('/api/plan/review', {
      fileName: fileNameOrId,
      status,
      commentText,
      author,
    }).then(() => this.syncFromServer()));
  }

  deleteSentPlansByMonth(especialista: string, mes: string): number {
    const before = this.cache.sentPlans.length;
    this.cache.sentPlans = this.cache.sentPlans.filter(
      (sp) => !(sp.sentBy === especialista && sp.plan.mes === mes)
    );
    const deleted = before - this.cache.sentPlans.length;
    this.emit();
    this.fireAndReport(this.postJson('/api/plan/delete-month', { especialista, mes }));
    return deleted;
  }

  deleteAllSentPlansForPerson(especialista: string): number {
    const before = this.cache.sentPlans.length;
    this.cache.sentPlans = this.cache.sentPlans.filter((sp) => sp.sentBy !== especialista);
    const deleted = before - this.cache.sentPlans.length;
    this.emit();
    this.fireAndReport(this.postJson('/api/plan/delete-person', { especialista }));
    return deleted;
  }

  // --- PROJECTS ---

  getProjects(): ProjectCatalogItem[] {
    return this.cache.projects;
  }

  saveProjects(projects: ProjectCatalogItem[]): Promise<void> {
    this.cache.projects = [...projects];
    this.emit();
    return this.postJson('/api/projects', projects, 'PUT');
  }

  // --- DIRECTIVES ---

  getDirectives(): BossDirective[] {
    return this.cache.directives;
  }

  addDirective(title: string, content: string, priority: 'normal' | 'alta' | 'urgente'): BossDirective {
    const newDir: BossDirective = {
      id: 'dir_' + Date.now(),
      title: title.trim(),
      content: content.trim(),
      date: new Date().toISOString(),
      priority,
      active: true,
    };
    this.cache.directives = [newDir, ...this.cache.directives];
    this.addNotification({
      title: `Nueva Orientación de Jefatura: ${title}`,
      message: content.length > 90 ? content.substring(0, 90) + '...' : content,
      type: 'directive',
      targetRole: 'especialista',
    });
    this.emit();
    this.fireAndReport(this.postJson('/api/directives', { title, content, priority }).then(() => this.syncFromServer()));
    return newDir;
  }

  deleteDirective(id: string): void {
    this.cache.directives = this.cache.directives.filter((d) => d.id !== id);
    this.emit();
    this.fireAndReport(this.postJson(`/api/directives/${encodeURIComponent(id)}`, undefined, 'DELETE'));
  }

  // --- ASSIGNED TASKS ---

  getAssignedTasks(): AssignedTask[] {
    return this.cache.assignedTasks;
  }

  addAssignedTask(task: Omit<AssignedTask, 'id' | 'createdAt'>): AssignedTask {
    const newTask: AssignedTask = {
      ...task,
      id: 'asg_' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    this.cache.assignedTasks = [newTask, ...this.cache.assignedTasks];

    const targetLabel = task.targetSpecialist === 'ALL' ? 'Todos los Especialistas' : task.targetSpecialist;
    this.addNotification({
      title: `Tarea Asignada por la Jefatura (${targetLabel})`,
      message: `${task.proyecto}: ${task.tarea} (${task.dia} días)`,
      type: 'task_assigned',
      targetRole: 'especialista',
      targetUser: task.targetSpecialist === 'ALL' ? undefined : task.targetSpecialist,
    });

    this.emit();
    this.fireAndReport(this.postJson('/api/assigned-tasks', task).then(() => this.syncFromServer()));
    return newTask;
  }

  deleteAssignedTask(id: string): void {
    this.cache.assignedTasks = this.cache.assignedTasks.filter((t) => t.id !== id);
    this.emit();
    this.fireAndReport(this.postJson(`/api/assigned-tasks/${encodeURIComponent(id)}`, undefined, 'DELETE'));
  }

  // --- TEMPLATE TASKS ---

  getInternalTaskTemplate(): InternalTaskTemplateItem[] {
    return this.cache.templateTasks.length ? this.cache.templateTasks : DEFAULT_TEMPLATE;
  }

  saveInternalTaskTemplate(template: InternalTaskTemplateItem[]): void {
    this.cache.templateTasks = template;
    this.emit();
    this.fireAndReport(this.postJson('/api/template-tasks', template, 'PUT'));
  }

  // --- NOTIFICATIONS ---

  getNotificationsForUser(user: UserAccount | null): AppNotification[] {
    if (!user) return [];
    return this.cache.notifications.filter((n) => {
      if (user.role === 'jefe') {
        return n.targetRole === 'jefe' || n.targetRole === 'all';
      }
      if (user.role === 'especialista') {
        if (n.targetRole === 'jefe') return false;
        if (n.targetUser && n.targetUser !== 'ALL') {
          const targetClean = n.targetUser.trim().toLowerCase();
          return (
            targetClean === user.name.trim().toLowerCase() ||
            targetClean === user.email.trim().toLowerCase()
          );
        }
        return n.targetRole === 'especialista' || n.targetRole === 'all';
      }
      return false;
    });
  }

  addNotification(n: Omit<AppNotification, 'id' | 'date' | 'read'>): AppNotification {
    const newNotif: AppNotification = {
      ...n,
      id: 'notif_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      date: new Date().toISOString(),
      read: false,
    };
    this.cache.notifications = [newNotif, ...this.cache.notifications.slice(0, 99)];
    this.saveLocalCache();
    return newNotif;
  }

  markNotificationAsRead(id: string): void {
    this.cache.notifications = this.cache.notifications.map((n) =>
      n.id === id ? { ...n, read: true } : n
    );
    this.emit();
    this.fireAndReport(this.postJson(`/api/notifications/read/${encodeURIComponent(id)}`));
  }

  clearNotificationsForUser(user: UserAccount | null): void {
    if (!user) return;
    this.cache.notifications = this.cache.notifications.filter((n) => {
      if (user.role === 'jefe') {
        return !(n.targetRole === 'jefe' || n.targetRole === 'all');
      }
      if (n.targetRole === 'jefe') return true;
      if (n.targetUser && n.targetUser !== 'ALL') {
        const t = n.targetUser.trim().toLowerCase();
        return !(t === user.name.trim().toLowerCase() || t === user.email.trim().toLowerCase());
      }
      return false;
    });
    this.emit();
    this.fireAndReport(this.postJson('/api/notifications/clear', { user }));
  }

  // --- USERS & SECURITY ---

  saveUser(user: UserAccount): void {
    const idx = this.cache.users.findIndex((u) => u.email.toLowerCase() === user.email.toLowerCase());
    if (idx >= 0) {
      this.cache.users[idx] = user;
    } else {
      this.cache.users = [...this.cache.users, user];
    }
    this.saveLocalCache();
    this.fireAndReport(this.postJson('/api/users', user));
  }

  saveBossPassword(password: string): void {
    this.cache.bossPassword = password.trim();
    this.saveLocalCache();
    this.fireAndReport(this.postJson('/api/security/boss-password', { password }));
  }

  // --- DATABASE STATS & PATH ---

  getDatabasePath(): string {
    return this.cache.dbPath || 'data/plantrabajo.db';
  }

  isServerConnected(): boolean {
    return this.serverAvailable;
  }

  async fetchDatabaseStats(): Promise<{
    dbPath: string;
    totalPlans: number;
    sentPlans: number;
    totalTasks: number;
    totalUsers: number;
    dbSizeBytes: number;
  }> {
    try {
      const res = await apiFetch('/api/db/stats');
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback below
    }
    return this.getDatabaseStats();
  }

  getDatabaseStats(): {
    dbPath: string;
    totalPlans: number;
    sentPlans: number;
    totalTasks: number;
    totalUsers: number;
    dbSizeBytes: number;
  } {
    const sentPlans = this.cache.sentPlans.length;
    const totalPlans = sentPlans + this.cache.drafts.length;
    const totalTasks =
      this.cache.sentPlans.reduce((acc, s) => acc + s.plan.tareas.length, 0) +
      this.cache.drafts.reduce((acc, d) => acc + d.tareas.length, 0);
    return {
      dbPath: this.cache.dbPath || 'data/plantrabajo.db',
      totalPlans,
      sentPlans,
      totalTasks,
      totalUsers: this.cache.users.length || 3,
      dbSizeBytes: JSON.stringify(this.cache).length,
    };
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
          dependencia: 'Ninguna',
        },
        {
          id: 't2',
          no: 2,
          especialista: specialistName || 'Ing. Carlos Mendoza',
          proyecto: 'Optimización de Procesos',
          tarea: 'Evaluación de tiempos de respuesta en base de datos',
          dia: '2 1/2',
          dependencia: 'Tarea 1',
        },
        {
          id: 't3',
          no: 3,
          especialista: specialistName || 'Ing. Carlos Mendoza',
          proyecto: 'Tareas Internas',
          tarea: 'Consejo técnico mensual',
          dia: '1/2',
          dependencia: 'Ninguna',
        },
      ],
    };
  }
}

export const sqliteService = new SQLiteService();
