import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, Search, Filter, RefreshCw, Trash2, FileText, 
  Calendar, User, Folder, Download, CheckCircle2, AlertTriangle, 
  ChevronRight, Eye, LayoutDashboard, BarChart3, Inbox, Lock, 
  KeyRound, MessageSquare, History, Check, XCircle, Clock
} from 'lucide-react';
import { SentPlan, PlanTrabajo, PlanStatus, BossDirective, AssignedTask, InternalTaskTemplateItem, ProjectCatalogItem, UserAccount } from '../types';
import { SharedStorage } from '../services/sharedStorage';
import { sqliteService } from '../services/sqliteService';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';
import { exportPlanToPdf } from '../utils/pdfExporter';
import { BossDashboardView } from './BossDashboardView';
import { BossAnalyticsView } from './BossAnalyticsView';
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
  const [activeTab, setActiveTab] = useState<'dashboard' | 'plans' | 'analytics'>('dashboard');
  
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
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadAllData = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const plans = SharedStorage.getSentPlans();
      setSentPlans(plans);
      setDirectives(SharedStorage.getDirectives());
      setAssignedTasks(SharedStorage.getAssignedTasks());
      setTemplateTasks(SharedStorage.getInternalTaskTemplate());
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
        return <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1"><Check className="w-3 h-3" /> Aprobado</span>;
      case 'Con Observaciones':
        return <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Con Observaciones</span>;
      case 'Rechazado':
        return <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1"><XCircle className="w-3 h-3" /> Rechazado</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Enviado</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fadeIn">
      
      {/* Top Banner & Navigation */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white shadow-xl border border-slate-800 space-y-6">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-lg bg-violet-500/20 text-violet-300 text-xs font-semibold border border-violet-500/30">
                Módulo Oficial de Jefatura y Supervisión
              </span>
              <span className="text-xs font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-2 py-0.5 rounded">
                SQLite: plantrabajo.db (Planes Remitidos)
              </span>
              {currentUser && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-violet-500/20 text-violet-300 border border-violet-500/30">
                  Supervisor: {currentUser.name}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold tracking-tight">Supervisión, Auditoría y Gestión de Planes</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={loadAllData}
              disabled={isRefreshing}
              className="px-3.5 py-2 bg-slate-800/80 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              Actualizar
            </button>

            <button
              onClick={() => { setNewUserError(''); setIsCreateUserOpen(true); }}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 border border-indigo-500 transition-colors"
            >
              <User className="w-3.5 h-3.5" /> Crear usuario
            </button>

            <button
              onClick={() => setIsSecurityModalOpen(true)}
              className="px-3.5 py-2 bg-slate-800/80 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition-colors"
              title="Cambiar contraseña de acceso y seguridad"
            >
              <KeyRound className="w-3.5 h-3.5 text-violet-400" />
              Seguridad
            </button>

            <button
              onClick={onLockSession}
              className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/30 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
              title="Bloquear sesión de Jefe"
            >
              <Lock className="w-3.5 h-3.5" />
              Bloquear
            </button>
          </div>
        </div>

        {/* Tab Navigation for Boss */}
        <div className="flex items-center gap-2 border-t border-slate-800/80 pt-4 overflow-x-auto">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'dashboard'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            Vista Principal (Indicaciones & Tareas)
          </button>

          <button
            onClick={() => setActiveTab('plans')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'plans'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Inbox className="w-4 h-4" />
            Planes Recibidos & Auditoría ({sentPlans.length})
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'analytics'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Analítica y Estadísticas Gerenciales
          </button>
        </div>

      </div>

      {noticeMsg && (
        <div className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fadeIn ${
          noticeMsg.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900' 
            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900'
        }`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {noticeMsg.text}
        </div>
      )}

      {/* TAB 1: VISTA PRINCIPAL (INDICACIONES, TAREAS Y PLANTILLAS) */}
      {activeTab === 'dashboard' && (
        <BossDashboardView
          directives={directives}
          onDirectivesChange={setDirectives}
          assignedTasks={assignedTasks}
          onAssignedTasksChange={setAssignedTasks}
          templateTasks={templateTasks}
          onTemplateTasksChange={setTemplateTasks}
          projects={projects}
          knownSpecialists={specialistsList}
        />
      )}

      {/* TAB 2: PLANES RECIBIDOS, HISTORIAL DE VERSIONES Y APROBACIÓN */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          
          {/* Filters Toolbar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-4">
            
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar especialista, tarea..."
                className="w-full pl-10 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 text-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Specialist Filter */}
            <div>
              <select
                value={selectedSpecialistFilter}
                onChange={(e) => setSelectedSpecialistFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">Todos los Especialistas ({specialistsList.length})</option>
                {specialistsList.map(esp => (
                  <option key={esp} value={esp}>{esp}</option>
                ))}
              </select>
            </div>

            {/* Month Filter */}
            <div>
              <select
                value={selectedMonthFilter}
                onChange={(e) => setSelectedMonthFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">Todos los Meses ({monthsList.length})</option>
                {monthsList.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 text-slate-800 dark:text-slate-100"
              >
                <option value="ALL">Todos los Estados</option>
                <option value="Enviado">Enviado (Pendiente)</option>
                <option value="Aprobado">Aprobado</option>
                <option value="Con Observaciones">Con Observaciones</option>
                <option value="Rechazado">Rechazado</option>
              </select>
            </div>

          </div>

          {/* Main Grid: Left List + Right Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left: Plans Grouped List */}
            <div className="lg:col-span-1 space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Planes Remitidos ({filteredLatestPlans.length})
                </h3>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  SQLite (is_sent = 1)
                </span>
              </div>

              <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                {filteredLatestPlans.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-800 text-slate-400 space-y-1.5">
                    <p className="font-semibold text-xs text-slate-600 dark:text-slate-300">
                      No hay planes remitidos disponibles.
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      Los borradores en edición permanecen privados para cada especialista en SQLite y <strong>solo se vuelven visibles para la Jefatura</strong> cuando el especialista pulsa "Enviar al Jefe".
                    </p>
                  </div>
                ) : (
                  filteredLatestPlans.map(sp => {
                    const key = `${sp.sentBy}_${sp.plan.mes}`;
                    const versions = plansGroupedByKey[key] || [];
                    const isSelected = selectedPlanKey === key;
                    const totalDays = sp.plan.tareas.reduce((acc, t) => acc + parseDuration(t.dia), 0);

                    return (
                      <div
                        key={key}
                        onClick={() => {
                          setSelectedPlanKey(key);
                          setSelectedVersionFileName(versions[0]?.fileName || sp.fileName);
                        }}
                        className={`bg-white dark:bg-slate-900 rounded-2xl p-4 border transition-all cursor-pointer shadow-xs hover:border-violet-500 dark:hover:border-violet-500 ${
                          isSelected ? 'ring-2 ring-violet-500 border-transparent bg-violet-50/20 dark:bg-violet-950/20' : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-xs">
                              {sp.sentBy.charAt(0)}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-slate-900 dark:text-white">{sp.sentBy}</h4>
                              <span className="text-[11px] text-violet-600 dark:text-violet-400 font-semibold">{sp.plan.mes}</span>
                            </div>
                          </div>
                          {getStatusBadge(sp.status)}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                            {versions.length} {versions.length === 1 ? 'versión' : 'versiones'}
                          </span>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">{formatDurationTotal(totalDays)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Plan Detail with Full Version History & Approval Flow */}
            <div className="lg:col-span-2">
              {activePlanToView ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col space-y-4">
                  
                  {/* Detail Top Header */}
                  <div className="p-6 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {getStatusBadge(activePlanToView.status)}
                        <span className="text-xs font-mono text-slate-400">{activePlanToView.fileName}</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">Plan de Trabajo: {activePlanToView.plan.mes}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Especialista: <strong className="text-slate-800 dark:text-slate-200">{activePlanToView.sentBy}</strong> · Versión {activePlanToView.version}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => exportPlanToPdf(activePlanToView.plan)}
                        className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
                      >
                        <FileText className="w-3.5 h-3.5" /> Exportar PDF
                      </button>
                    </div>
                  </div>

                  {/* HISTORIAL COMPLETO DE VERSIONES (AUDITORÍA) */}
                  <div className="px-6 py-3 bg-violet-50/50 dark:bg-violet-950/20 border-b border-violet-100 dark:border-violet-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Historial de Envíos ({currentGroupVersions.length} versiones registradas):
                      </span>
                    </div>

                    {/* Version Selector */}
                    <div className="flex items-center gap-2">
                      <select
                        value={activePlanToView.fileName}
                        onChange={(e) => setSelectedVersionFileName(e.target.value)}
                        className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none"
                      >
                        {currentGroupVersions.map((v, i) => (
                          <option key={v.fileName} value={v.fileName}>
                            Versión {v.version} {i === 0 ? '(Más reciente)' : ''} · {new Date(v.sentAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* FLUJO DE APROBACIÓN Y COMENTARIOS */}
                  <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
                        Revisión Oficial y Retroalimentación
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        Estado Actual: <strong className="text-slate-700 dark:text-slate-300">{activePlanToView.status || 'Enviado'}</strong>
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Escriba comentarios, felicitaciones u observaciones para el especialista..."
                        value={reviewCommentText}
                        onChange={(e) => setReviewCommentText(e.target.value)}
                        className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <div className="flex gap-1.5 shrink-0">
                        <button
                          onClick={() => handleReviewAction('Aprobado')}
                          disabled={isSubmittingReview}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-colors shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" /> Aprobar
                        </button>
                        <button
                          onClick={() => handleReviewAction('Con Observaciones')}
                          disabled={isSubmittingReview}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-colors shadow-xs"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Observar
                        </button>
                        <button
                          onClick={() => handleReviewAction('Rechazado')}
                          disabled={isSubmittingReview}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1 transition-colors shadow-xs"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Rechazar
                        </button>
                      </div>
                    </div>

                    {/* Feedback Comments History */}
                    {activePlanToView.comments && activePlanToView.comments.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <span className="text-[11px] font-semibold text-slate-500 block">Comentarios del Supervisor:</span>
                        {activePlanToView.comments.map(c => (
                          <div key={c.id} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-slate-400">
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">{c.author} {c.statusChange ? `(${c.statusChange})` : ''}</span>
                              <span>{new Date(c.date).toLocaleString()}</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300">{c.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tasks Table for active plan */}
                  <div className="overflow-x-auto px-6">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                          <th className="py-2.5 px-3 w-10 text-center">No</th>
                          <th className="py-2.5 px-3">Proyecto</th>
                          <th className="py-2.5 px-3">Descripción de la Tarea</th>
                          <th className="py-2.5 px-3 w-20 text-center">Días</th>
                          <th className="py-2.5 px-3 w-28">Dependencia</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {activePlanToView.plan.tareas.map(task => (
                          <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-500">{task.no}</td>
                            <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                              <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-medium">
                                {task.proyecto}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{task.tarea}</td>
                            <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">{task.dia}</td>
                            <td className="py-2.5 px-3 text-slate-500">{task.dependencia || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Deletion & Cleanup Bar */}
                  <div className="p-4 bg-slate-100 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Gestión de archivos:</span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDeleteMonthRecords(activePlanToView.sentBy, activePlanToView.plan.mes)}
                        className="px-3 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 rounded-lg font-medium transition-colors"
                      >
                        Eliminar versiones del mes ({activePlanToView.plan.mes})
                      </button>
                      <button
                        onClick={() => handleDeleteAllPersonRecords(activePlanToView.sentBy)}
                        className="px-3 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 rounded-lg font-medium transition-colors"
                      >
                        Eliminar todos de {activePlanToView.sentBy}
                      </button>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-16 text-center border border-slate-200 dark:border-slate-800 text-slate-400">
                  <p className="font-semibold text-sm">Seleccione un plan de la columna izquierda para inspeccionarlo.</p>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* TAB 3: ANALÍTICA Y ESTADÍSTICAS */}
      {activeTab === 'analytics' && (
        <BossAnalyticsView plans={sentPlans} />
      )}

      {isCreateUserOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={handleCreateUser} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Crear cuenta</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Las nuevas cuentas de Jefatura deberán cambiar su contraseña inicial.</p>
            </div>
            {newUserError && <p className="text-xs rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 p-3">{newUserError}</p>}
            <input required value={newUserName} onChange={e => setNewUserName(e.target.value)} placeholder="Nombre completo" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
            <input required minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" value={newUserUsername} onChange={e => setNewUserUsername(e.target.value)} placeholder="Nombre de usuario" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
            <select value={newUserRole} onChange={e => setNewUserRole(e.target.value as 'jefe' | 'especialista')} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm">
              <option value="jefe">Jefe / Supervisor</option>
              <option value="especialista">Especialista</option>
            </select>
            {newUserRole === 'jefe' ? (
              <p className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-300">Contraseña inicial: <strong>jefe</strong>. Se exigirá cambiarla en el primer acceso.</p>
            ) : (
              <input required minLength={8} type="password" value={newUserPassword} onChange={e => setNewUserPassword(e.target.value)} placeholder="Contraseña inicial (mínimo 8 caracteres)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsCreateUserOpen(false)} className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs">Cancelar</button>
              <button type="submit" disabled={isCreatingUser} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">{isCreatingUser ? 'Creando...' : 'Crear cuenta'}</button>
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
