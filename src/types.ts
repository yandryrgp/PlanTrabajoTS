export interface TareaItem {
  id: string;
  no: number;
  especialista: string;
  proyecto: string;
  tarea: string;
  dia: string; // e.g. "1", "0.5", "1/2", "3/4", "1 1/2"
  dependencia: string;
  assignedTaskId?: string; // Optional reference if originated from boss assignment
}

export type PlanStatus = 'Enviado' | 'Aprobado' | 'Con Observaciones' | 'Rechazado';

export interface ReviewComment {
  id: string;
  author: string;
  date: string;
  text: string;
  statusChange?: PlanStatus;
}

export interface PlanTrabajo {
  schemaVersion: number;
  mes: string;
  especialista: string;
  tareas: TareaItem[];
  status?: PlanStatus;
  comments?: ReviewComment[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SentPlan {
  schemaVersion: number;
  sentBy: string;
  sentAt: string;
  mode: string;
  plan: PlanTrabajo;
  fileName: string;
  fileSize?: number;
  version: number; // 1, 2, 3...
  status: PlanStatus;
  comments: ReviewComment[];
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ProjectCatalogItem {
  id: string;
  name: string;
}

export interface BossDirective {
  id: string;
  title: string;
  content: string;
  date: string;
  priority: 'normal' | 'alta' | 'urgente';
  active: boolean;
}

export interface AssignedTask {
  id: string;
  targetSpecialist: string; // 'ALL' or specific name
  proyecto: string;
  tarea: string;
  dia: string;
  dependencia?: string;
  createdAt: string;
  assignedBy: string;
  priority: 'normal' | 'alta';
}

export interface InternalTaskTemplateItem {
  id: string;
  proyecto: string;
  tarea: string;
  dia: string;
  dependencia?: string;
}

export type NotificationType = 'plan_sent' | 'plan_reviewed' | 'directive' | 'task_assigned';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type: NotificationType;
  targetRole: 'especialista' | 'jefe' | 'all';
  targetUser?: string;
}

export type UserRole = 'especialista' | 'jefe';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  username?: string;
  password: string;
  role: UserRole;
  title?: string;
  department?: string;
  createdAt: string;
  mustChangePassword?: boolean;
}
