import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Search, Filter, RefreshCw, Trash2, FileText, 
  Calendar, User, Folder, Download, CheckCircle2, AlertTriangle, 
  ChevronRight, Eye, LayoutDashboard, BarChart3, Inbox, Lock, 
  KeyRound, MessageSquare, History, Check, XCircle, Clock, TrendingUp
} from 'lucide-react';
import { SentPlan, PlanTrabajo, PlanStatus, BossDirective, AssignedTask, InternalTaskTemplateItem, ProjectCatalogItem, UserAccount } from '../types';
import { SharedStorage } from '../services/sharedStorage';
import { sqliteService } from '../services/sqliteService';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';
import { exportPlanToPdf } from '../utils/pdfExporter';
import { BossDashboardView } from './BossDashboardView';
import { BossAnalyticsView } from './BossAnalyticsView';
import { DashboardView } from './DashboardView';
import { BossSecuritySettingsModal } from './BossSecuritySettingsModal';
import { apiFetch } from '../services/apiClient';

interface BossViewProps {
  sharedFolderPath: string;
  onLockSession: () => void;
  projects: ProjectCatalogItem[];
  currentUser?: UserAccount | null;
}

export const BossView: React.FC<BossViewProps> = ({ 
  sharedFolderPath, 
  onLockSession,
  projects,
  currentUser
}) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'plans' | 'performance' | 'analytics'>('dashboard');
  
  // Plans & Storage States
  const [sentPlans, setSentPlans] = useState<SentPlan[]>([]);
  const [selectedSpecialistFilter, setSelectedSpecialistFilter] = useState<string>('ALL');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // Selected Plan & Version
  const [selectedPlanKey, setSelectedPlanKey] = useState<string | null>(null); // "sentBy_mes"
  const [selectedVersionFileName, setSelectedVersionFileName] = useState<string | null>(null);

  // Review & Comments Modal/Box
  const [reviewCommentText, setReviewCommentText] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Boss Directives, Assigned Tasks, Template
  const [directives, setDirectives] = useState<BossDirective[]>([]);
  const [assignedTasks, setAssignedTasks] = useState<AssignedTask[]>([]);
  const [templateTasks, setTemplateTasks] = useState<InternalTaskTemplateItem[]>([]);

  // Modals & UI States
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('')
  const [newUserRole, setNewUserRole] = useState<'jefe' | 'especialista'>('jefe');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserError, setNewUserError] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState<{ type: 'success' | 'warn'; text: string } | null>(null);
  const [registeredUsers, setRegisteredUsers] = useState<UserAccount[]>(() => sqliteService.getUsers());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAllData = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const plans = SharedStorage.getSentPlans();
      setSentPlans(plans);
      setDirectives(SharedStorage.getDirectives());
      setAssignedTasks(SharedStorage.getAssignedTasks());
      setTemplateTasks(SharedStorage.getInternalTaskTemplate());
      setRegisteredUsers(sqliteService.getUsers());
      setIsRefreshing(false);
    }, 350);
  };

  useEffect(() => {
    loadAllData();
    // Re-render the Jefe dashboard as soon as background polling updates SQLite cache.
    return sqliteService.subscribe(() => {
      setSentPlans(SharedStorage.getSentPlans());
      setDirectives(SharedStorage.getDirectives());
      setAssignedTasks(SharedStorage.getAssignedTasks());
      setTemplateTasks(SharedStorage.getInternalTaskTemplate());
      setRegisteredUsers(sqliteService.getUsers());
    });
  }, []);

  // Group plans by Specialist and Month
  const plansGroupedByKey: Record<string, SentPlan[]> = {};
  sentPlans.forEach(sp => {
    const key = `${sp.sentBy}_${sp.plan.mes}`;
    if (!plansGroupedByKey[key]) {
      plansGroupedByKey[key] = [];
    }
    plansGroupedByKey[key].push(sp);
  });

  // Sort each group's versions newest to oldest
  Object.keys(plansGroupedByKey).forEach(k => {
    plansGroupedByKey[k].sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
  });

  // The latest plan representation for the list
  const latestPlansList = Object.keys(plansGroupedByKey).map(k => plansGroupedByKey[k][0]);

  // Extract unique filters
  const specialistsList = Array.from(new Set(sentPlans.map(p => p.sentBy)));
  const monthsList = Array.from(new Set(sentPlans.map(p => p.plan.mes)));

  // All specialist accounts stored in SQLite (even if they have not submitted plans yet)
  const dbSpecialistsList = Array.from(
    new Set(
      registeredUsers
        .filter(u => u.role === 'especialista')
        .map(u => u.name.trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, 'es'));

  // Filter list
  const filteredLatestPlans = latestPlansList.filter(sp => {
    if (selectedSpecialistFilter !== 'ALL' && sp.sentBy !== selectedSpecialistFilter) return false;
    if (selectedMonthFilter !== 'ALL' && sp.plan.mes !== selectedMonthFilter) return false;
    if (selectedStatusFilter !== 'ALL' && (sp.status || 'Enviado') !== selectedStatusFilter) return false;

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchEsp = sp.sentBy.toLowerCase().includes(term);
      const matchMes = sp.plan.mes.toLowerCase().includes(term);
      const matchTasks = sp.plan.tareas.some(t => 
        t.proyecto.toLowerCase().includes(term) ||
        t.tarea.toLowerCase().includes(term) ||
        t.dependencia.toLowerCase().includes(term)
      );
      if (!matchEsp && !matchMes && !matchTasks) return false;
    }

    return true;
  });

  // Current active plan item being reviewed
  const currentGroupVersions = selectedPlanKey ? (plansGroupedByKey[selectedPlanKey] || []) : [];
  const activePlanToView: SentPlan | undefined = selectedVersionFileName
    ? currentGroupVersions.find(v => v.fileName === selectedVersionFileName) || currentGroupVersions[0]
    : currentGroupVersions[0];

  // Set default selected key if none selected
  useEffect(() => {
    if (!selectedPlanKey && filteredLatestPlans.length > 0) {
      const first = filteredLatestPlans[0];
      setSelectedPlanKey(`${first.sentBy}_${first.plan.mes}`);
      setSelectedVersionFileName(first.fileName);
    }
  }, [filteredLatestPlans, selectedPlanKey]);

  // Review Status Handler
  const handleReviewAction = (status: PlanStatus) => {
    if (!activePlanToView) return;
    setIsSubmittingReview(true);
    const authorName = currentUser?.name || 'Jefe de Operaciones';
    SharedStorage.updatePlanStatusAndComments(
      activePlanToView.fileName,
      status,
      reviewCommentText.trim() || undefined,
      authorName
    );
    setReviewCommentText('');
    loadAllData();
    setIsSubmittingReview(false);
    setNoticeMsg({
      type: 'success',
      text: `Estado del plan actualizado a "${status}" y notificado al especialista.`
    });
    setTimeout(() => setNoticeMsg(null), 4000);
  };

  // Delete Handlers
  const handleDeleteMonthRecords = (especialista: string, mes: string) => {
    if (!window.confirm(`¿Está seguro de eliminar TODOS los envíos de "${especialista}" para el mes "${mes}"?`)) return;
    const count = SharedStorage.deleteSentPlansByMonth(especialista, mes);
    loadAllData();
    setSelectedPlanKey(null);
    setNoticeMsg({ type: 'success', text: `Se eliminaron ${count} registros correspondientes a ${mes}.` });
    setTimeout(() => setNoticeMsg(null), 4000);
  };

  const handleDeleteAllPersonRecords = (especialista: string) => {
    if (!window.confirm(`¿Está seguro de eliminar absolutamente TODOS los registros y versiones de "${especialista}"?`)) return;
    const count = SharedStorage.deleteAllSentPlansForPerson(especialista);
    loadAllData();
    setSelectedPlanKey(null);
    setNoticeMsg({ type: 'success', text: `Se eliminaron todos los registros (${count}) de ${especialista}.` });
    setTimeout(() => setNoticeMsg(null), 4000);
  };

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    setNewUserError('');
    setIsCreatingUser(true);
    try {
      const response = await apiFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newUserName, username: newUserUsername, role: newUserRole,
          password: newUserRole === 'jefe' ? 'jefe' : newUserPassword,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'No se pudo crear la cuenta.');
      await sqliteService.syncFromServer();
      setIsCreateUserOpen(false);
      setNewUserName(''); setNewUserUsername(''); setNewUserPassword('');
      setNoticeMsg({ type: 'success', text: newUserRole === 'jefe'
        ? 'Cuenta de Jefatura creada. Contraseña inicial: jefe. Deberá cambiarla al iniciar sesión.'
        : 'Cuenta de Especialista creada correctamente.' });
      setTimeout(() => setNoticeMsg(null), 6000);
    } catch (error) {
      setNewUserError(error instanceof Error ? error.message : 'Error al crear la cuenta.');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const getStatusBadge = (st?: PlanStatus) => {
    switch (st) {
      case 'Aprobado':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap">
            <Check className="w-3 h-3 shrink-0" /> Aprobado
          </span>
        );
      case 'Con Observaciones':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap">
            <AlertTriangle className="w-3 h-3 shrink-0" /> Con Observaciones
          </span>
        );
      case 'Rechazado':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap">
            <XCircle className="w-3 h-3 shrink-0" /> Rechazado
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-3 h-3 shrink-0" /> Enviado
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-fadeIn">

      {/* TOP EXECUTIVE HEADER & TABS */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Módulo de Jefatura
              </span>
              {currentUser && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Supervisor: <strong className="font-semibold text-slate-800 dark:text-slate-200">{currentUser.name}</strong>
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Supervisión, Auditoría y Gestión de Planes
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadAllData}
              disabled={isRefreshing}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-teal-600' : 'text-slate-400'}`} />
              Actualizar
            </button>

            <button
              onClick={() => { setNewUserError(''); setIsCreateUserOpen(true); }}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" /> Crear usuario
            </button>

            <button
              onClick={() => setIsSecurityModalOpen(true)}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Cambiar contraseña de acceso y seguridad"
            >
              <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              Seguridad
            </button>

            <button
              onClick={onLockSession}
              className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Bloquear sesión de Jefe"
            >
              <Lock className="w-3.5 h-3.5" />
              Bloquear
            </button>
          </div>
        </div>

        {/* Underline Tab Navigation */}
        <nav className="flex items-center gap-1 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1420] px-4 sm:px-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3.5 py-3 text-xs font-semibold transition-colors flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'dashboard'
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Vista Principal
          </button>

          <button
            onClick={() => setActiveTab('plans')}
            className={`px-3.5 py-3 text-xs font-semibold transition-colors flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'plans'
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Planes Recibidos</span>
            <span className={`font-mono tabular-nums text-[11px] ${
              activeTab === 'plans' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
            }`}>
              ({sentPlans.length})
            </span>
          </button>

          <button
            onClick={() => setActiveTab('performance')}
            className={`px-3.5 py-3 text-xs font-semibold transition-colors flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'performance'
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            Rendimiento Mensual
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-3 text-xs font-semibold transition-colors flex items-center gap-2 border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Analítica Gerencial
          </button>
        </nav>
      </section>

      {noticeMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 animate-fadeIn border border-l-4 ${
            noticeMsg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/70 border-l-emerald-600'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-900/70 border-l-amber-500'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{noticeMsg.text}</span>
        </div>
      )}

      {/* TAB 1: VISTA PRINCIPAL */}
      {activeTab === 'dashboard' && (
        <BossDashboardView
          directives={directives}
          onDirectivesChange={setDirectives}
          assignedTasks={assignedTasks}
          onAssignedTasksChange={setAssignedTasks}
          templateTasks={templateTasks}
          onTemplateTasksChange={setTemplateTasks}
          projects={projects}
          knownSpecialists={dbSpecialistsList}
        />
      )}

      {/* TAB 2: PLANES RECIBIDOS */}
      {activeTab === 'plans' && (
        <div className="space-y-5">

          {/* Filters Toolbar */}
          <section className="bg-white dark:bg-[#111827] rounded-2xl p-4 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar especialista, tarea..."
                className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25 text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={selectedSpecialistFilter}
              onChange={(e) => setSelectedSpecialistFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos los Especialistas ({specialistsList.length})</option>
              {specialistsList.map(esp => (
                <option key={esp} value={esp}>{esp}</option>
              ))}
            </select>

            <select
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos los Meses ({monthsList.length})</option>
              {monthsList.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            <select
              value={selectedStatusFilter}
              onChange={(e) => setSelectedStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25 text-slate-900 dark:text-white"
            >
              <option value="ALL">Todos los Estados</option>
              <option value="Enviado">Enviado (Pendiente)</option>
              <option value="Aprobado">Aprobado</option>
              <option value="Con Observaciones">Con Observaciones</option>
              <option value="Rechazado">Rechazado</option>
            </select>
          </section>

          {/* Main Split Pane */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

            {/* Left: Submissions List */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Planes Remitidos <span className="font-mono tabular-nums">({filteredLatestPlans.length})</span>
                </h3>
                <span className="text-[11px] text-slate-400">Solo planes enviados</span>
              </div>

              <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-0.5">
                {filteredLatestPlans.length === 0 ? (
                  <div className="bg-white dark:bg-[#111827] rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-800 space-y-2">
                    <p className="font-semibold text-xs text-slate-700 dark:text-slate-200">
                      No hay planes remitidos disponibles
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Los borradores permanecen privados para cada especialista y solo se muestran aquí al presionar «Enviar al Jefe».
                    </p>
                  </div>
                ) : (
                  filteredLatestPlans.map(sp => {
                    const key = `${sp.sentBy}_${sp.plan.mes}`;
                    const versions = plansGroupedByKey[key] || [];
                    const isSelected = selectedPlanKey === key;
                    const totalDays = sp.plan.tareas.reduce((acc, t) => acc + parseDuration(t.dia), 0);

                    return (
                      <button
                        type="button"
                        key={key}
                        onClick={() => {
                          setSelectedPlanKey(key);
                          setSelectedVersionFileName(versions[0]?.fileName || sp.fileName);
                        }}
                        className={`w-full text-left bg-white dark:bg-[#111827] rounded-2xl p-4 border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-teal-600 border-l-4 border-l-teal-600 bg-teal-50/30 dark:bg-teal-950/20'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                              isSelected
                                ? 'bg-teal-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}>
                              {sp.sentBy.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{sp.sentBy}</h4>
                              <span className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 block truncate">
                                {sp.plan.mes}
                              </span>
                            </div>
                          </div>
                          {getStatusBadge(sp.status)}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                          <span className="font-mono tabular-nums">
                            {versions.length} {versions.length === 1 ? 'versión' : 'versiones'} · {sp.plan.tareas.length} tareas
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                            {formatDurationTotal(totalDays)}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Plan Detail */}
            <div className="lg:col-span-8">
              {activePlanToView ? (
                <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">

                  {/* Detail Top Header */}
                  <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-[#0E1420] border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {getStatusBadge(activePlanToView.status)}
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          Versión {activePlanToView.version}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        Plan de Trabajo: {activePlanToView.plan.mes}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Especialista: <strong className="text-slate-800 dark:text-slate-200">{activePlanToView.sentBy}</strong>
                      </p>
                    </div>

                    <button
                      onClick={() => exportPlanToPdf(activePlanToView.plan)}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/70 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" /> Exportar PDF
                    </button>
                  </div>

                  {/* Version History Selector */}
                  <div className="px-5 sm:px-6 py-3 bg-teal-50/40 dark:bg-teal-950/15 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Historial de Envíos <span className="font-mono tabular-nums text-slate-500">({currentGroupVersions.length})</span>
                      </span>
                    </div>

                    <select
                      value={activePlanToView.fileName}
                      onChange={(e) => setSelectedVersionFileName(e.target.value)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                    >
                      {currentGroupVersions.map((v, i) => (
                        <option key={v.fileName} value={v.fileName}>
                          Versión {v.version} {i === 0 ? '(Más reciente)' : ''} · {new Date(v.sentAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Review & Feedback Box */}
                  <div className="px-5 sm:px-6 py-4 bg-slate-50/40 dark:bg-slate-900/30 border-b border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        Revisión Oficial y Retroalimentación
                      </h4>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Estado actual: <strong className="text-slate-800 dark:text-slate-200">{activePlanToView.status || 'Enviado'}</strong>
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Escriba comentarios u observaciones para el especialista..."
                        value={reviewCommentText}
                        onChange={(e) => setReviewCommentText(e.target.value)}
                        className="flex-1 px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
                      />
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => handleReviewAction('Aprobado')}
                          disabled={isSubmittingReview}
                          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Aprobar
                        </button>
                        <button
                          onClick={() => handleReviewAction('Con Observaciones')}
                          disabled={isSubmittingReview}
                          className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Observar
                        </button>
                        <button
                          onClick={() => handleReviewAction('Rechazado')}
                          disabled={isSubmittingReview}
                          className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar
                        </button>
                      </div>
                    </div>

                    {activePlanToView.comments && activePlanToView.comments.length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Historial de comentarios
                        </span>
                        <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
                          {activePlanToView.comments.map(c => (
                            <div key={c.id} className="px-3.5 py-2.5 text-xs space-y-0.5">
                              <div className="flex items-center justify-between text-[11px] text-slate-400">
                                <span className="font-semibold text-teal-700 dark:text-teal-400">
                                  {c.author} {c.statusChange ? `· ${c.statusChange}` : ''}
                                </span>
                                <span className="font-mono tabular-nums">{new Date(c.date).toLocaleString()}</span>
                              </div>
                              <p className="text-slate-700 dark:text-slate-300">{c.text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tasks Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-[#0E1420] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                          <th className="py-2.5 px-4 w-12 text-center">No</th>
                          <th className="py-2.5 px-4">Proyecto</th>
                          <th className="py-2.5 px-4">Descripción de la Tarea</th>
                          <th className="py-2.5 px-4 w-20 text-right">Días</th>
                          <th className="py-2.5 px-4 w-28">Dependencia</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                        {activePlanToView.plan.tareas.map(task => (
                          <tr key={task.id} className="hover:bg-teal-50/30 dark:hover:bg-teal-950/15 transition-colors">
                            <td className="py-2.5 px-4 text-center font-mono tabular-nums font-semibold text-slate-400">{task.no}</td>
                            <td className="py-2.5 px-4 font-semibold text-blue-700 dark:text-blue-400">
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                                <span>{task.proyecto}</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{task.tarea}</td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">{task.dia}</td>
                            <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{task.dependencia || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Cleanup Footer */}
                  <div className="px-5 sm:px-6 py-3.5 bg-slate-50/80 dark:bg-[#0E1420] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Mantenimiento de registros:</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleDeleteMonthRecords(activePlanToView.sentBy, activePlanToView.plan.mes)}
                        className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60 rounded-lg font-medium transition-colors cursor-pointer"
                      >
                        Eliminar mes ({activePlanToView.plan.mes})
                      </button>
                      <button
                        onClick={() => handleDeleteAllPersonRecords(activePlanToView.sentBy)}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 rounded-lg font-medium transition-colors cursor-pointer"
                      >
                        Eliminar historial de {activePlanToView.sentBy}
                      </button>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="bg-white dark:bg-[#111827] rounded-2xl p-16 text-center border border-slate-200 dark:border-slate-800 text-slate-400">
                  <p className="font-semibold text-sm text-slate-600 dark:text-slate-300">
                    Seleccione un plan de la lista para inspeccionarlo
                  </p>
                  <p className="text-xs mt-1">
                    Podrá revisar sus tareas, comparar versiones enviadas y registrar su dictamen.
                  </p>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* TAB 3: RENDIMIENTO MENSUAL (RECHARTS) */}
      {activeTab === 'performance' && (
        <DashboardView plans={sentPlans} />
      )}

      {/* TAB 4: ANALÍTICA */}
      {activeTab === 'analytics' && (
        <BossAnalyticsView plans={sentPlans} />
      )}

      {/* CREATE USER MODAL */}
      {isCreateUserOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
          <form onSubmit={handleCreateUser} className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 dark:bg-[#0E1420] border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Crear cuenta</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Las cuentas de Jefatura requieren cambio de clave inicial
                </p>
              </div>
            </div>

            <div className="p-6 space-y-3.5">
              {newUserError && (
                <p className="text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 border-l-4 border-l-rose-600 text-rose-700 dark:text-rose-300 p-3">
                  {newUserError}
                </p>
              )}

              <input
                required
                value={newUserName}
                onChange={e => setNewUserName(e.target.value)}
                placeholder="Nombre completo"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
              />
              <input
                required
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9._-]+"
                value={newUserUsername}
                onChange={e => setNewUserUsername(e.target.value)}
                placeholder="Nombre de usuario"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
              />
              <select
                value={newUserRole}
                onChange={e => setNewUserRole(e.target.value as 'jefe' | 'especialista')}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
              >
                <option value="jefe">Jefe / Supervisor</option>
                <option value="especialista">Especialista</option>
              </select>

              {newUserRole === 'jefe' ? (
                <p className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 border-l-4 border-l-amber-500 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Contraseña inicial: <strong className="font-mono">jefe</strong>. Se exigirá cambiarla en el primer acceso.
                </p>
              ) : (
                <input
                  required
                  minLength={8}
                  type="password"
                  value={newUserPassword}
                  onChange={e => setNewUserPassword(e.target.value)}
                  placeholder="Contraseña inicial (mínimo 8 caracteres)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
                />
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateUserOpen(false)}
                  className="rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                >
                  {isCreatingUser ? 'Creando...' : 'Crear cuenta'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Security Settings Modal */}
      <BossSecuritySettingsModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
        onLockSession={onLockSession}
      />

    </div>
  );
};
