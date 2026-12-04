import { 
  PlanTrabajo, SentPlan, ProjectCatalogItem, PlanStatus, ReviewComment, 
  BossDirective, AssignedTask, InternalTaskTemplateItem, AppNotification, UserAccount 
} from '../types';
import { sqliteService, SpecialistPlanOption } from './sqliteService';
import { getCurrentMonthLabel } from '../utils/monthUtils';

// Initialize SQLite on load
sqliteService.init().catch(err => console.warn('SQLite init error:', err));

export const SharedStorage = {
  getProjects(): ProjectCatalogItem[] {
    const list = sqliteService.getProjects();
    if (list.length > 0) return list;
    return [
      { id: 'p1', name: 'Desarrollo de Software' },
      { id: 'p2', name: 'Optimización de Procesos' },
      { id: 'p3', name: 'Tareas Internas' },
      { id: 'p4', name: 'Soporte Técnico y Mantenimiento' },
      { id: 'p5', name: 'Auditoría y Control' }
    ];
  },

  saveProjects(projects: ProjectCatalogItem[]): Promise<void> {
    return sqliteService.saveProjects(projects);
  },

  getSharedFolderPath(): string {
    return 'plantrabajo.db';
  },

  saveSharedFolderPath(path: string): void {
    // SQLite uses plantrabajo.db
  },

  getCurrentPlan(specialistName: string = '', month: string = getCurrentMonthLabel()): PlanTrabajo {
    return sqliteService.getSpecialistCurrentPlan(specialistName, month);
  },

  getSpecialistPlanOptions(specialistName: string = ''): SpecialistPlanOption[] {
    return sqliteService.getSpecialistPlanOptions(specialistName);
  },

  /**
   * Saves plan as private draft in SQLite (is_sent_to_boss = 0 unless already sent)
   */
  saveCurrentPlan(plan: PlanTrabajo): Promise<void> {
    return sqliteService.saveDraftPlan(plan);
  },

  /**
   * CRITICAL QUERY FOR BOSS:
   * Returns ONLY submitted plans where is_sent_to_boss = 1.
   * If a specialist has only saved a draft, the Boss CANNOT see it!
   */
  getSentPlans(): SentPlan[] {
    return sqliteService.getSubmittedPlansForBoss();
  },

  /**
   * When the specialist clicks "Enviar al Jefe", this marks is_sent_to_boss = 1
   * and creates a version entry. ONLY after this action is the plan visible to the Boss!
   */
  async sendPlanToSharedFolder(plan: PlanTrabajo): Promise<SentPlan> {
    return await sqliteService.sendPlanToBoss(plan);
  },

  updatePlanStatusAndComments(
    fileName: string, 
    status: PlanStatus, 
    commentText?: string, 
    author: string = 'Jefe de Operaciones'
  ): void {
    sqliteService.updatePlanStatusByBoss(fileName, status, commentText, author);
  },

  deleteSentPlansByMonth(especialista: string, mes: string): number {
    return sqliteService.deleteSentPlansByMonth(especialista, mes);
  },

  deleteAllSentPlansForPerson(especialista: string): number {
    return sqliteService.deleteAllSentPlansForPerson(especialista);
  },

  getDirectives(): BossDirective[] {
    return sqliteService.getDirectives();
  },

  saveDirectives(directives: BossDirective[]): void {
    // handled via add/delete in sqlite
  },

  addDirective(title: string, content: string, priority: 'normal' | 'alta' | 'urgente'): BossDirective {
    return sqliteService.addDirective(title, content, priority);
  },

  deleteDirective(id: string): void {
    sqliteService.deleteDirective(id);
  },

  getAssignedTasks(): AssignedTask[] {
    return sqliteService.getAssignedTasks();
  },

  addAssignedTask(task: Omit<AssignedTask, 'id' | 'createdAt'>): AssignedTask {
    return sqliteService.addAssignedTask(task);
  },

  deleteAssignedTask(id: string): void {
    sqliteService.deleteAssignedTask(id);
  },

  getInternalTaskTemplate(): InternalTaskTemplateItem[] {
    const list = sqliteService.getInternalTaskTemplate();
    if (list.length > 0) return list;
    return [
      { id: 'tmpl_1', proyecto: 'Tareas Internas', tarea: 'Consejo técnico', dia: '1/2', dependencia: 'Ninguna' },
      { id: 'tmpl_2', proyecto: 'Tareas Internas', tarea: 'Revisión de plan de trabajo', dia: '1/2', dependencia: 'Ninguna' },
      { id: 'tmpl_3', proyecto: 'Tareas Internas', tarea: 'Matutino viernes', dia: '1/2', dependencia: 'Ninguna' },
      { id: 'tmpl_4', proyecto: 'Tareas Internas', tarea: 'Reunión de oficiales, UJC', dia: '1/2', dependencia: 'Ninguna' }
    ];
  },

  saveInternalTaskTemplate(template: InternalTaskTemplateItem[]): void {
    sqliteService.saveInternalTaskTemplate(template);
  },

  getNotificationsForUser(user: UserAccount | null): AppNotification[] {
    return sqliteService.getNotificationsForUser(user);
  },

  addNotification(n: Omit<AppNotification, 'id' | 'date' | 'read'>): AppNotification {
    return sqliteService.addNotification(n);
  },

  markNotificationAsRead(id: string): void {
    sqliteService.markNotificationAsRead(id);
  },

  clearNotificationsForUser(user: UserAccount | null): void {
    sqliteService.clearNotificationsForUser(user);
  },

  clearAllNotifications(): void {
    // Handled in sqlite
  },

  saveAutosave(plan: PlanTrabajo): Promise<void> {
    return sqliteService.saveDraftPlan(plan);
  },

  getAutosave(): { timestamp: number; plan: PlanTrabajo } | null {
    return null;
  },

  clearAutosave(): void {
    // Handled
  }
};
