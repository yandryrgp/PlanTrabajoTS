import { 
  PlanTrabajo, SentPlan, ProjectCatalogItem, PlanStatus, ReviewComment, 
  BossDirective, AssignedTask, InternalTaskTemplateItem, AppNotification, UserAccount 
} from '../types';

const STORAGE_KEYS = {
  CURRENT_PLAN: 'plantrabajo_current_plan',
  PROJECT_CATALOG: 'plantrabajo_projects',
  SHARED_FOLDER_PATH: 'plantrabajo_shared_folder_path',
  SENT_PLANS: 'plantrabajo_sent_plans',
  AUTOSAVE_PLAN: 'plantrabajo_autosave_plan',
  DIRECTIVES: 'plantrabajo_boss_directives',
  ASSIGNED_TASKS: 'plantrabajo_assigned_tasks',
  TEMPLATE_TASKS: 'plantrabajo_internal_template',
  NOTIFICATIONS: 'plantrabajo_notifications',
};

const DEFAULT_PROJECTS: ProjectCatalogItem[] = [
  { id: 'p1', name: 'Desarrollo de Software' },
  { id: 'p2', name: 'Optimización de Procesos' },
  { id: 'p3', name: 'Tareas Internas' },
  { id: 'p4', name: 'Soporte Técnico y Mantenimiento' },
  { id: 'p5', name: 'Auditoría y Control' },
];

const DEFAULT_INTERNAL_TEMPLATE: InternalTaskTemplateItem[] = [
  { id: 'tmpl_1', proyecto: 'Tareas Internas', tarea: 'Consejo técnico', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_2', proyecto: 'Tareas Internas', tarea: 'Revisión de plan de trabajo', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_3', proyecto: 'Tareas Internas', tarea: 'Matutino viernes', dia: '1/2', dependencia: 'Ninguna' },
  { id: 'tmpl_4', proyecto: 'Tareas Internas', tarea: 'Reunión de oficiales, UJC', dia: '1/2', dependencia: 'Ninguna' },
];

const DEFAULT_DIRECTIVES: BossDirective[] = [
  {
    id: 'dir_1',
    title: 'Orientaciones para el Plan de Trabajo Mensual',
    content: 'Priorizar las tareas de optimización de procesos y cumplimiento de entregables del cierre de ciclo. Se solicita incluir como mínimo el Consejo Técnico y la Revisión quincenal en Tareas Internas.',
    date: new Date(Date.now() - 3600000 * 48).toISOString(),
    priority: 'alta',
    active: true,
  },
  {
    id: 'dir_2',
    title: 'Plazo límite de entrega del mes',
    content: 'Todos los especialistas deben remitir sus planes a más tardar el día 28 a las 17:00 hrs para revisión y consolidación general.',
    date: new Date(Date.now() - 3600000 * 24).toISOString(),
    priority: 'urgente',
    active: true,
  }
];

const DEFAULT_ASSIGNED_TASKS: AssignedTask[] = [
  {
    id: 'asg_1',
    targetSpecialist: 'ALL',
    proyecto: 'Auditoría y Control',
    tarea: 'Elaboración del informe de auditoría de procesos internos',
    dia: '2',
    dependencia: 'Ninguna',
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    assignedBy: 'Jefatura de Operaciones',
    priority: 'alta',
  },
  {
    id: 'asg_2',
    targetSpecialist: 'Ing. Carlos Mendoza',
    proyecto: 'Desarrollo de Software',
    tarea: 'Implementación del nuevo módulo de control y reportería',
    dia: '3 1/2',
    dependencia: 'Informe inicial',
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    assignedBy: 'Jefatura de Operaciones',
    priority: 'alta',
  }
];

const DEFAULT_PLAN: PlanTrabajo = {
  schemaVersion: 1,
  mes: 'Noviembre 2026',
  especialista: 'Ing. Carlos Mendoza',
  status: 'Enviado',
  comments: [],
  tareas: [
    {
      id: 't1',
      no: 1,
      especialista: 'Ing. Carlos Mendoza',
      proyecto: 'Desarrollo de Software',
      tarea: 'Revisión de arquitectura y módulos principales',
      dia: '3',
      dependencia: 'Ninguna'
    },
    {
      id: 't2',
      no: 2,
      especialista: 'Ing. Carlos Mendoza',
      proyecto: 'Optimización de Procesos',
      tarea: 'Evaluación de tiempos de respuesta en base de datos',
      dia: '2 1/2',
      dependencia: 'Tarea 1'
    },
    {
      id: 't3',
      no: 3,
      especialista: 'Ing. Carlos Mendoza',
      proyecto: 'Tareas Internas',
      tarea: 'Consejo técnico mensual',
      dia: '1/2',
      dependencia: 'Ninguna'
    }
  ]
};

export const SharedStorage = {
  getProjects(): ProjectCatalogItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.PROJECT_CATALOG);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.PROJECT_CATALOG, JSON.stringify(DEFAULT_PROJECTS));
      return DEFAULT_PROJECTS;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_PROJECTS;
    }
  },

  saveProjects(projects: ProjectCatalogItem[]): void {
    localStorage.setItem(STORAGE_KEYS.PROJECT_CATALOG, JSON.stringify(projects));
  },

  getCurrentPlan(): PlanTrabajo {
    const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_PLAN);
    if (!raw) {
      return DEFAULT_PLAN;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_PLAN;
    }
  },

  saveCurrentPlan(plan: PlanTrabajo): void {
    localStorage.setItem(STORAGE_KEYS.CURRENT_PLAN, JSON.stringify({ ...plan, updatedAt: new Date().toISOString() }));
  },

  getSharedFolderPath(): string {
    return localStorage.getItem(STORAGE_KEYS.SHARED_FOLDER_PATH) || 'C:\\SharedPlans\\PlanTrabajo';
  },

  saveSharedFolderPath(path: string): void {
    localStorage.setItem(STORAGE_KEYS.SHARED_FOLDER_PATH, path);
  },

  getSentPlans(): SentPlan[] {
    const raw = localStorage.getItem(STORAGE_KEYS.SENT_PLANS);
    if (!raw) {
      // Seed with initial sample sent plans
      const initialSent: SentPlan[] = [
        {
          schemaVersion: 1,
          sentBy: 'Ing. Carlos Mendoza',
          sentAt: new Date(Date.now() - 3600000 * 24).toISOString(),
          mode: 'Especialista',
          plan: DEFAULT_PLAN,
          fileName: 'Ing._Carlos_Mendoza_Noviembre_2026_20261128_100000.json',
          fileSize: 1240,
          version: 1,
          status: 'Enviado',
          comments: []
        },
        {
          schemaVersion: 1,
          sentBy: 'Lic. Ana Pérez',
          sentAt: new Date(Date.now() - 3600000 * 5).toISOString(),
          mode: 'Especialista',
          plan: {
            schemaVersion: 1,
            mes: 'Noviembre 2026',
            especialista: 'Lic. Ana Pérez',
            status: 'Aprobado',
            comments: [
              {
                id: 'cm_1',
                author: 'Jefe de Operaciones',
                date: new Date(Date.now() - 3600000 * 3).toISOString(),
                text: 'Plan aprobado. Buen detalle en los tiempos y dependencias.',
                statusChange: 'Aprobado'
              }
            ],
            tareas: [
              { id: 'ap1', no: 1, especialista: 'Lic. Ana Pérez', proyecto: 'Optimización de Procesos', tarea: 'Análisis de flujos de trabajo', dia: '4', dependencia: '-' },
              { id: 'ap2', no: 2, especialista: 'Lic. Ana Pérez', proyecto: 'Tareas Internas', tarea: 'Matutino viernes', dia: '1/2', dependencia: '-' }
            ]
          },
          fileName: 'Lic._Ana_Perez_Noviembre_2026_20261129_120000.json',
          fileSize: 980,
          version: 1,
          status: 'Aprobado',
          comments: [
            {
              id: 'cm_1',
              author: 'Jefe de Operaciones',
              date: new Date(Date.now() - 3600000 * 3).toISOString(),
              text: 'Plan aprobado. Buen detalle en los tiempos y dependencias.',
              statusChange: 'Aprobado'
            }
          ],
          reviewedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
          reviewedBy: 'Jefe de Operaciones'
        }
      ];
      localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(initialSent));
      return initialSent;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  sendPlanToSharedFolder(plan: PlanTrabajo): SentPlan {
    const sentBy = plan.especialista || 'Especialista Anónimo';
    const now = new Date();
    const dateStr = now.toISOString().replace(/[-:]/g, '').split('.')[0].replace('T', '_');
    const safeEsp = sentBy.replace(/[^a-zA-Z0-9-_]/g, '_');
    const safeMes = (plan.mes || 'Mes').replace(/[^a-zA-Z0-9-_]/g, '_');
    const fileName = `${safeEsp}_${safeMes}_${dateStr}.json`;

    const currentSent = SharedStorage.getSentPlans();
    
    // Calculate version number: how many previous submissions exist for this specialist + mes?
    const existingVersions = currentSent.filter(
      sp => sp.sentBy === sentBy && sp.plan.mes.toLowerCase() === plan.mes.toLowerCase()
    );
    const nextVersion = existingVersions.length + 1;

    const sentPlan: SentPlan = {
      schemaVersion: 1,
      sentBy,
      sentAt: now.toISOString(),
      mode: 'Especialista',
      plan: { ...plan, schemaVersion: 1, status: 'Enviado' },
      fileName,
      fileSize: JSON.stringify(plan).length,
      version: nextVersion,
      status: 'Enviado',
      comments: plan.comments || []
    };

    const updated = [sentPlan, ...currentSent];
    localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(updated));

    // Also update currentPlan status to 'Enviado'
    SharedStorage.saveCurrentPlan({ ...plan, status: 'Enviado' });

    // Generate notification for Boss
    SharedStorage.addNotification({
      title: `Nuevo Plan Recibido (v${nextVersion})`,
      message: `${sentBy} ha enviado su plan para ${plan.mes} con ${plan.tareas.length} tareas.`,
      type: 'plan_sent',
      targetRole: 'jefe'
    });

    return sentPlan;
  },

  updatePlanStatusAndComments(
    fileName: string, 
    status: PlanStatus, 
    commentText?: string, 
    author: string = 'Jefe de Operaciones'
  ): void {
    const currentSent = SharedStorage.getSentPlans();
    const updated = currentSent.map(sp => {
      if (sp.fileName === fileName) {
        const comments = [...(sp.comments || [])];
        if (commentText && commentText.trim()) {
          comments.push({
            id: 'c_' + Date.now(),
            author,
            date: new Date().toISOString(),
            text: commentText.trim(),
            statusChange: status
          });
        }
        const updatedPlanObj = {
          ...sp.plan,
          status,
          comments
        };

        return {
          ...sp,
          status,
          comments,
          reviewedAt: new Date().toISOString(),
          reviewedBy: author,
          plan: updatedPlanObj
        };
      }
      return sp;
    });

    localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(updated));

    // Also if this matches the specialist's current plan in session, update currentPlan
    const target = updated.find(sp => sp.fileName === fileName);
    if (target) {
      const current = SharedStorage.getCurrentPlan();
      if (current.especialista === target.sentBy && current.mes === target.plan.mes) {
        SharedStorage.saveCurrentPlan({
          ...current,
          status,
          comments: target.comments
        });
      }

      // Generate notification for the specialist
      SharedStorage.addNotification({
        title: `Plan ${target.plan.mes}: ${status}`,
        message: `${author} ha marcado su plan como "${status}". ${commentText ? `Nota: "${commentText.slice(0, 80)}..."` : ''}`,
        type: 'plan_reviewed',
        targetRole: 'especialista',
        targetUser: target.sentBy
      });
    }
  },

  deleteSentPlansByMonth(especialista: string, mes: string): number {
    const currentSent = SharedStorage.getSentPlans();
    const filtered = currentSent.filter(sp => !(sp.sentBy === especialista && sp.plan.mes === mes));
    const deletedCount = currentSent.length - filtered.length;
    localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(filtered));
    return deletedCount;
  },

  deleteAllSentPlansForPerson(especialista: string): number {
    const currentSent = SharedStorage.getSentPlans();
    const filtered = currentSent.filter(sp => sp.sentBy !== especialista);
    const deletedCount = currentSent.length - filtered.length;
    localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(filtered));
    return deletedCount;
  },

  deleteSinglePlanVersion(fileName: string): boolean {
    const currentSent = SharedStorage.getSentPlans();
    const filtered = currentSent.filter(sp => sp.fileName !== fileName);
    if (filtered.length !== currentSent.length) {
      localStorage.setItem(STORAGE_KEYS.SENT_PLANS, JSON.stringify(filtered));
      return true;
    }
    return false;
  },

  // Boss Directives
  getDirectives(): BossDirective[] {
    const raw = localStorage.getItem(STORAGE_KEYS.DIRECTIVES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.DIRECTIVES, JSON.stringify(DEFAULT_DIRECTIVES));
      return DEFAULT_DIRECTIVES;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_DIRECTIVES;
    }
  },

  saveDirectives(directives: BossDirective[]): void {
    localStorage.setItem(STORAGE_KEYS.DIRECTIVES, JSON.stringify(directives));
  },

  addDirective(title: string, content: string, priority: 'normal' | 'alta' | 'urgente'): BossDirective {
    const current = this.getDirectives();
    const newDir: BossDirective = {
      id: 'dir_' + Date.now(),
      title: title.trim(),
      content: content.trim(),
      date: new Date().toISOString(),
      priority,
      active: true
    };
    const updated = [newDir, ...current];
    this.saveDirectives(updated);

    // Notify specialists
    this.addNotification({
      title: `Nueva Orientación de Jefatura: ${title}`,
      message: content.length > 90 ? content.substring(0, 90) + '...' : content,
      type: 'directive',
      targetRole: 'especialista'
    });

    return newDir;
  },

  deleteDirective(id: string): void {
    const current = this.getDirectives();
    this.saveDirectives(current.filter(d => d.id !== id));
  },

  // Boss Assigned Tasks
  getAssignedTasks(): AssignedTask[] {
    const raw = localStorage.getItem(STORAGE_KEYS.ASSIGNED_TASKS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.ASSIGNED_TASKS, JSON.stringify(DEFAULT_ASSIGNED_TASKS));
      return DEFAULT_ASSIGNED_TASKS;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_ASSIGNED_TASKS;
    }
  },

  saveAssignedTasks(tasks: AssignedTask[]): void {
    localStorage.setItem(STORAGE_KEYS.ASSIGNED_TASKS, JSON.stringify(tasks));
  },

  addAssignedTask(task: Omit<AssignedTask, 'id' | 'createdAt'>): AssignedTask {
    const current = this.getAssignedTasks();
    const newTask: AssignedTask = {
      ...task,
      id: 'asg_' + Date.now(),
      createdAt: new Date().toISOString()
    };
    const updated = [newTask, ...current];
    this.saveAssignedTasks(updated);

    // Notify specialist(s)
    const targetLabel = task.targetSpecialist === 'ALL' ? 'Todos los Especialistas' : task.targetSpecialist;
    this.addNotification({
      title: `Tarea Asignada por la Jefatura (${targetLabel})`,
      message: `${task.proyecto}: ${task.tarea} (${task.dia} días)`,
      type: 'task_assigned',
      targetRole: 'especialista',
      targetUser: task.targetSpecialist === 'ALL' ? undefined : task.targetSpecialist
    });

    return newTask;
  },

  deleteAssignedTask(id: string): void {
    const current = this.getAssignedTasks();
    this.saveAssignedTasks(current.filter(t => t.id !== id));
  },

  // Boss Internal Tasks Template
  getInternalTaskTemplate(): InternalTaskTemplateItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATE_TASKS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.TEMPLATE_TASKS, JSON.stringify(DEFAULT_INTERNAL_TEMPLATE));
      return DEFAULT_INTERNAL_TEMPLATE;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_INTERNAL_TEMPLATE;
    }
  },

  saveInternalTaskTemplate(template: InternalTaskTemplateItem[]): void {
    localStorage.setItem(STORAGE_KEYS.TEMPLATE_TASKS, JSON.stringify(template));
  },

  // Notifications
  getNotifications(): AppNotification[] {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (!raw) {
      const initialNotifs: AppNotification[] = [
        {
          id: 'notif_1',
          title: 'Sistema PlanTrabajo Listo',
          message: 'Bienvenido a PlanTrabajo v1.0. Perfiles Especialista y Jefe sincronizados.',
          date: new Date().toISOString(),
          read: false,
          type: 'directive',
          targetRole: 'all'
        }
      ];
      localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(initialNotifs));
      return initialNotifs;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  addNotification(n: Omit<AppNotification, 'id' | 'date' | 'read'>): AppNotification {
    const current = this.getNotifications();
    const newNotif: AppNotification = {
      ...n,
      id: 'notif_' + Date.now(),
      date: new Date().toISOString(),
      read: false
    };
    const updated = [newNotif, ...current.slice(0, 49)];
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
    return newNotif;
  },

  markNotificationAsRead(id: string): void {
    const current = this.getNotifications();
    const updated = current.map(n => n.id === id ? { ...n, read: true } : n);
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(updated));
  },

  getNotificationsForUser(user: UserAccount | null): AppNotification[] {
    const all = this.getNotifications();
    if (!user) return [];

    return all.filter(n => {
      // If user is Jefe, only receives notifications targeted to Jefe or to all
      if (user.role === 'jefe') {
        return n.targetRole === 'jefe' || n.targetRole === 'all';
      }

      // If user is Especialista
      if (user.role === 'especialista') {
        // Exclude notifications targeted exclusively to Jefe
        if (n.targetRole === 'jefe') {
          return false;
        }

        // If notification has a specific targetUser, it must match this specialist's name or email
        if (n.targetUser && n.targetUser !== 'ALL') {
          const targetClean = n.targetUser.trim().toLowerCase();
          const userNameClean = user.name.trim().toLowerCase();
          const userEmailClean = user.email.trim().toLowerCase();
          return targetClean === userNameClean || targetClean === userEmailClean;
        }

        // If targetUser is not specified or ALL, but targetRole is 'especialista' or 'all'
        return n.targetRole === 'especialista' || n.targetRole === 'all';
      }

      return false;
    });
  },

  clearNotificationsForUser(user: UserAccount | null): void {
    if (!user) return;
    const all = this.getNotifications();
    const remaining = all.filter(n => {
      if (user.role === 'jefe') {
        return !(n.targetRole === 'jefe' || n.targetRole === 'all');
      }
      if (user.role === 'especialista') {
        if (n.targetRole === 'jefe') return true; // keep boss notifs intact
        if (n.targetUser && n.targetUser !== 'ALL') {
          const targetClean = n.targetUser.trim().toLowerCase();
          const isThisUser = targetClean === user.name.trim().toLowerCase() || targetClean === user.email.trim().toLowerCase();
          return !isThisUser;
        }
        return false;
      }
      return true;
    });
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(remaining));
  },

  clearAllNotifications(): void {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify([]));
  },

  // Autosave
  saveAutosave(plan: PlanTrabajo): void {
    const autosaveData = {
      timestamp: Date.now(),
      plan
    };
    localStorage.setItem(STORAGE_KEYS.AUTOSAVE_PLAN, JSON.stringify(autosaveData));
  },

  getAutosave(): { timestamp: number; plan: PlanTrabajo } | null {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTOSAVE_PLAN);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  clearAutosave(): void {
    localStorage.removeItem(STORAGE_KEYS.AUTOSAVE_PLAN);
  }
};
