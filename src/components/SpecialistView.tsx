import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Plus, FileSpreadsheet, Download, Upload, Send, FolderKanban, 
  Sparkles, Undo2, ArrowUp, ArrowDown, Edit2, Copy, Trash2, 
  Calendar, User, Clock, CheckCircle2, AlertCircle, FileText,
  Megaphone, BookmarkCheck, Check, AlertTriangle, XCircle, ChevronDown, ChevronUp
} from 'lucide-react';
import { PlanTrabajo, TareaItem, ProjectCatalogItem, BossDirective, AssignedTask, PlanStatus, UserAccount } from '../types';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';
import { exportPlanToPdf } from '../utils/pdfExporter';
import { SharedStorage } from '../services/sharedStorage';
import { sqliteService } from '../services/sqliteService';
import { ProjectManagerModal } from './ProjectManagerModal';
import { TaskEditorModal } from './TaskEditorModal';

interface SpecialistViewProps {
  plan: PlanTrabajo;
  onUpdatePlan: (newPlan: PlanTrabajo) => void;
  projects: ProjectCatalogItem[];
  onUpdateProjects: (newProjects: ProjectCatalogItem[]) => void;
  sharedFolderPath: string;
  currentUser?: UserAccount | null;
  onSwitchUser?: () => void;
}

export const SpecialistView: React.FC<SpecialistViewProps> = ({
  plan,
  onUpdatePlan,
  projects,
  onUpdateProjects,
  sharedFolderPath,
  currentUser,
  onSwitchUser
}) => {
  const planRef = useRef(plan);
  planRef.current = plan;
  const onUpdatePlanRef = useRef(onUpdatePlan);
  onUpdatePlanRef.current = onUpdatePlan;
  const updatePlan = (nextPlan: PlanTrabajo) => {
    planRef.current = nextPlan;
    onUpdatePlanRef.current(nextPlan);
  };

  const [history, setHistory] = useState<PlanTrabajo[]>([]);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isTaskEditorOpen, setIsTaskEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TareaItem | null>(null);
  const [sendStatusMsg, setSendStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSendingPlan, setIsSendingPlan] = useState(false);
  const [autosaveNotice, setAutosaveNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleDraftSaveError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setAutosaveNotice(`Error al guardar el borrador en el servidor: ${detail || 'Error desconocido.'}`);
    };
    window.addEventListener('plantrabajo:draft-save-error', handleDraftSaveError);
    return () => window.removeEventListener('plantrabajo:draft-save-error', handleDraftSaveError);
  }, []);

  // Directives and Assigned Tasks
  const [directives, setDirectives] = useState<BossDirective[]>([]);
  const [showDirectives, setShowDirectives] = useState(true);
  const [assignedTasks, setAssignedTasks] = useState<AssignedTask[]>([]);

  // Push state for undo (limit 20)
  const pushHistory = useCallback((currentPlan: PlanTrabajo) => {
    setHistory(prev => [currentPlan, ...prev.slice(0, 19)]);
  }, []);

  const handleUndo = () => {
    if (history.length === 0) {
      setAutosaveNotice('No hay más estados para deshacer en esta sesión.');
      setTimeout(() => setAutosaveNotice(null), 3000);
      return;
    }
    const previous = history[0];
    setHistory(prev => prev.slice(1));
    updatePlan(previous);
    setAutosaveNotice('Deshacer aplicado con éxito.');
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  // Sync directives & assigned tasks on mount and periodically
  const refreshBossData = () => {
    setDirectives(SharedStorage.getDirectives().filter(d => d.active));
    setAssignedTasks(SharedStorage.getAssignedTasks());

    // Always merge review metadata into the latest plan, never into a stale
    // plan captured by the polling subscription (which could erase edited tasks).
    const currentPlan = planRef.current;
    const sentList = SharedStorage.getSentPlans();
    const mySentPlan = sentList.find(
      sp => sp.sentBy.toLowerCase() === currentPlan.especialista.toLowerCase() &&
            sp.plan.mes.toLowerCase() === currentPlan.mes.toLowerCase()
    );
    if (mySentPlan && (
      mySentPlan.status !== currentPlan.status ||
      (mySentPlan.comments?.length || 0) !== (currentPlan.comments?.length || 0)
    )) {
      updatePlan({
        ...currentPlan,
        status: mySentPlan.status,
        comments: mySentPlan.comments
      });
    }
  };

  useEffect(() => {
    refreshBossData();
    // Server polling updates the shared cache; subscribe to those changes.
    return sqliteService.subscribe(refreshBossData);
  }, [plan.especialista, plan.mes]);

  // Autosave timer every 12 seconds. Confirm the server write before showing success.
  useEffect(() => {
    const timer = setInterval(() => {
      void SharedStorage.saveAutosave(plan).then(() => {
        setAutosaveNotice(`Guardado confirmado (${new Date().toLocaleTimeString()})`);
        setTimeout(() => setAutosaveNotice(null), 3500);
      }).catch((error) => {
        const message = error instanceof Error ? error.message : 'Error desconocido.';
        setAutosaveNotice(`No se pudo guardar el borrador: ${message}`);
        window.dispatchEvent(new CustomEvent('plantrabajo:persistence-error', { detail: message }));
      });
    }, 12000);
    return () => clearInterval(timer);
  }, [plan]);

  // Check autosave on mount
  useEffect(() => {
    const saved = SharedStorage.getAutosave();
    if (saved && (Date.now() - saved.timestamp < 3600000 * 2)) {
      const shouldRestore = window.confirm(`Se encontró un autoguardado reciente de "${saved.plan.mes}" (${saved.plan.especialista}). ¿Desea recuperarlo?`);
      if (shouldRestore) {
        updatePlan(saved.plan);
      } else {
        SharedStorage.clearAutosave();
      }
    }
  }, []);

  const handleHeaderChange = (field: 'mes' | 'especialista', val: string) => {
    pushHistory(plan);
    updatePlan({ ...plan, [field]: val });
  };

  // Task operations
  const handleAddTaskSubmit = (taskData: Omit<TareaItem, 'id' | 'no'>) => {
    pushHistory(plan);
    let updatedTareas: TareaItem[];

    if (editingTask) {
      updatedTareas = plan.tareas.map(t => t.id === editingTask.id ? { ...t, ...taskData } : t);
    } else {
      const newTask: TareaItem = {
        id: 't_' + Date.now() + Math.random().toString(36).substr(2, 4),
        no: plan.tareas.length + 1,
        ...taskData
      };
      updatedTareas = [...plan.tareas, newTask];
    }

    updatedTareas = updatedTareas.map((t, idx) => ({ ...t, no: idx + 1 }));
    updatePlan({ ...plan, tareas: updatedTareas });
    setEditingTask(null);
  };

  const handleEditTask = (task: TareaItem) => {
    setEditingTask(task);
    setIsTaskEditorOpen(true);
  };

  const handleDuplicateTask = (task: TareaItem) => {
    pushHistory(plan);
    const newTask: TareaItem = {
      ...task,
      id: 't_' + Date.now() + Math.random().toString(36).substr(2, 4),
      tarea: `${task.tarea} (Copia)`,
      no: plan.tareas.length + 1
    };
    const updatedTareas = [...plan.tareas, newTask].map((t, idx) => ({ ...t, no: idx + 1 }));
    updatePlan({ ...plan, tareas: updatedTareas });
  };

  const handleDeleteTask = (id: string) => {
    if (!window.confirm('¿Está seguro de eliminar esta tarea?')) return;
    pushHistory(plan);
    const updatedTareas = plan.tareas.filter(t => t.id !== id).map((t, idx) => ({ ...t, no: idx + 1 }));
    updatePlan({ ...plan, tareas: updatedTareas });
  };

  const handleMoveTask = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= plan.tareas.length) return;
    pushHistory(plan);
    const copy = [...plan.tareas];
    const temp = copy[index];
    copy[index] = copy[targetIdx];
    copy[targetIdx] = temp;
    const renumbered = copy.map((t, idx) => ({ ...t, no: idx + 1 }));
    updatePlan({ ...plan, tareas: renumbered });
  };

  // Template insertion: Uses the Boss's configured template!
  const handleInsertTemplate = () => {
    pushHistory(plan);
    const bossTemplate = SharedStorage.getInternalTaskTemplate();

    // Ensure all projects in the template exist in catalog
    const missingProjects = bossTemplate.filter(
      tmpl => !projects.some(p => p.name.toLowerCase() === tmpl.proyecto.toLowerCase())
    );
    if (missingProjects.length > 0) {
      const newProjs = missingProjects.map(m => ({ id: 'p_' + Date.now() + Math.random(), name: m.proyecto }));
      onUpdateProjects([...projects, ...newProjs]);
    }

    const newItems: TareaItem[] = bossTemplate.map((item, idx) => ({
      id: 't_' + Date.now() + '_' + idx,
      no: plan.tareas.length + idx + 1,
      especialista: plan.especialista,
      proyecto: item.proyecto,
      tarea: item.tarea,
      dia: item.dia,
      dependencia: item.dependencia || 'Ninguna'
    }));

    updatePlan({ ...plan, tareas: [...plan.tareas, ...newItems] });
    setAutosaveNotice(`¡Plantilla de ${bossTemplate.length} tareas institucionales insertada!`);
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  // Autocomplete empty fields
  const handleAutocomplete = () => {
    pushHistory(plan);
    let lastEsp = plan.especialista;
    let lastProj = projects[0]?.name || 'Desarrollo de Software';

    const updated = plan.tareas.map(t => {
      const esp = t.especialista.trim() ? t.especialista : lastEsp;
      const proj = t.proyecto.trim() ? t.proyecto : lastProj;
      lastEsp = esp;
      lastProj = proj;
      return { ...t, especialista: esp, proyecto: proj };
    });

    updatePlan({ ...plan, tareas: updated });
    setAutosaveNotice('Autocompletado aplicado correctamente.');
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  // Import Boss assigned tasks
  const myAssignedTasks = assignedTasks.filter(
    at => at.targetSpecialist === 'ALL' || 
          at.targetSpecialist.toLowerCase() === plan.especialista.toLowerCase()
  );

  const pendingAssignedTasks = myAssignedTasks.filter(
    at => !plan.tareas.some(t => t.assignedTaskId === at.id)
  );

  const handleImportAssignedTask = (task: AssignedTask) => {
    const currentPlan = planRef.current;
    // Repeated clicks or polling must never import the same assignment twice.
    if (currentPlan.tareas.some(item => item.assignedTaskId === task.id)) return;
    pushHistory(currentPlan);

    if (!projects.some(p => p.name.toLowerCase() === task.proyecto.toLowerCase())) {
      onUpdateProjects([...projects, { id: 'p_' + Date.now(), name: task.proyecto }]);
    }

    const newTask: TareaItem = {
      id: 't_' + Date.now() + Math.random().toString(36).substr(2, 4),
      no: currentPlan.tareas.length + 1,
      especialista: currentPlan.especialista,
      proyecto: task.proyecto,
      tarea: task.tarea,
      dia: task.dia,
      dependencia: task.dependencia || 'Ninguna',
      assignedTaskId: task.id
    };

    updatePlan({ ...currentPlan, tareas: [...currentPlan.tareas, newTask] });
    setAutosaveNotice(`Tarea asignada "${task.tarea}" incorporada al plan.`);
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  const handleImportAllAssigned = () => {
    const currentPlan = planRef.current;
    const currentPending = assignedTasks.filter(task =>
      (task.targetSpecialist === 'ALL' ||
        task.targetSpecialist.toLowerCase() === currentPlan.especialista.toLowerCase()) &&
      !currentPlan.tareas.some(item => item.assignedTaskId === task.id)
    );
    if (currentPending.length === 0) return;

    pushHistory(currentPlan);
    const newItems: TareaItem[] = currentPending.map((task, idx) => ({
      id: 't_' + Date.now() + '_' + idx,
      no: currentPlan.tareas.length + idx + 1,
      especialista: currentPlan.especialista,
      proyecto: task.proyecto,
      tarea: task.tarea,
      dia: task.dia,
      dependencia: task.dependencia || 'Ninguna',
      assignedTaskId: task.id
    }));

    updatePlan({ ...currentPlan, tareas: [...currentPlan.tareas, ...newItems] });
    setAutosaveNotice(`¡${currentPending.length} tareas asignadas incorporadas al plan!`);
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  // File IO: New, Open, Save JSON
  const handleNewPlan = () => {
    if (!window.confirm('¿Crear un nuevo plan? Se perderán los cambios no guardados.')) return;
    pushHistory(plan);
    const newPlan: PlanTrabajo = {
      schemaVersion: 1,
      mes: 'Diciembre 2026',
      especialista: plan.especialista,
      tareas: [],
      status: undefined,
      comments: []
    };
    updatePlan(newPlan);
  };

  const handleSaveJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(plan, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    const safeMes = (plan.mes || 'Mes').replace(/[^a-zA-Z0-9-_]/g, '_');
    downloadAnchor.setAttribute("download", `Plan_${safeMes}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleOpenJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed && parsed.tareas && Array.isArray(parsed.tareas)) {
            pushHistory(plan);
            updatePlan(parsed);
            alert('Plan abierto y cargado con éxito.');
          } else {
            alert('El archivo JSON no tiene el formato válido de PlanTrabajo.');
          }
        } catch {
          alert('Error al parsear el archivo JSON.');
        }
      };
    }
  };

  // Send to the server and show success only after SQLite confirms the submission.
  const handleSendToBoss = async () => {
    if (isSendingPlan) return;
    if (!plan.especialista.trim()) {
      alert('Debe especificar el nombre del especialista antes de enviar el plan.');
      return;
    }
    if (plan.tareas.length === 0) {
      alert('El plan debe contener al menos una tarea para ser enviado.');
      return;
    }

    setIsSendingPlan(true);
    setSendStatusMsg(null);
    try {
      const sent = await SharedStorage.sendPlanToSharedFolder(plan);
      updatePlan({ ...plan, status: 'Enviado' });
      setSendStatusMsg({
        type: 'success',
        text: `El servidor confirmó el registro del plan v${sent.version}. Ya está disponible para la Jefatura.`
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Error desconocido de comunicación.';
      setSendStatusMsg({
        type: 'error',
        text: `No se confirmó el envío. El borrador se conserva en este equipo. ${detail}`
      });
    } finally {
      setIsSendingPlan(false);
      setTimeout(() => setSendStatusMsg(null), 7000);
    }
  };

  const totalDays = plan.tareas.reduce((acc, t) => acc + parseDuration(t.dia), 0);

  const getStatusBadge = (st?: PlanStatus) => {
    switch (st) {
      case 'Aprobado':
        return <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Plan Aprobado</span>;
      case 'Con Observaciones':
        return <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Con Observaciones</span>;
      case 'Rechazado':
        return <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1"><XCircle className="w-3.5 h-3.5" /> Rechazado</span>;
      case 'Enviado':
        return <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 text-xs font-bold inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Enviado (Pendiente de Revisión)</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-xs font-medium">Borrador en Edición</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fadeIn">
      
      {/* BOSS DIRECTIVES NOTIFICATION BANNER */}
      {directives.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent rounded-2xl p-4 border border-amber-200 dark:border-amber-900/60 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500 text-white">
                <Megaphone className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Orientaciones Oficiales de la Jefatura ({directives.length})
                </h4>
                <p className="text-[11px] text-slate-500">Indicaciones para la confección del plan de trabajo</p>
              </div>
            </div>

            <button
              onClick={() => setShowDirectives(!showDirectives)}
              className="text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1 hover:underline"
            >
              {showDirectives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {showDirectives && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {directives.map(dir => (
                <div key={dir.id} className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-100 dark:border-amber-950 shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{dir.title}</span>
                    <span className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">{dir.priority}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{dir.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PLAN STATUS & BOSS FEEDBACK ALERT */}
      {plan.status === 'Con Observaciones' && plan.comments && plan.comments.length > 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 rounded-2xl space-y-2 animate-fadeIn">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h4 className="text-sm font-bold">La Jefatura ha solicitado ajustes en su plan de trabajo</h4>
          </div>
          <div className="space-y-1.5 pl-7">
            {plan.comments.map(c => (
              <div key={c.id} className="text-xs text-slate-800 dark:text-slate-200 bg-white/70 dark:bg-slate-900/70 p-2.5 rounded-xl border border-amber-200 dark:border-amber-900">
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">{c.author}: </span>
                <span>"{c.text}"</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{new Date(c.date).toLocaleString()}</span>
              </div>
            ))}
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium pt-1">
              Realice las modificaciones correspondientes y vuelva a presionar "Enviar al Jefe" para remitir una nueva versión.
            </p>
          </div>
        </div>
      )}

      {/* PENDING ASSIGNED TASKS FROM BOSS */}
      {pendingAssignedTasks.length > 0 && (
        <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 rounded-2xl space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-600 text-white">
                <BookmarkCheck className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Tareas Asignadas por la Jefatura ({pendingAssignedTasks.length} pendientes)
                </h4>
                <p className="text-[11px] text-slate-500">La jefatura ha delegado estas tareas institucionales o específicas.</p>
              </div>
            </div>

            <button
              onClick={handleImportAllAssigned}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Check className="w-3.5 h-3.5" /> Incorporar Todas
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {pendingAssignedTasks.map(task => (
              <div key={task.id} className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-indigo-100 dark:border-indigo-950 flex items-center justify-between gap-3 shadow-xs">
                <div>
                  <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide block">
                    {task.proyecto} · {task.dia} días
                  </span>
                  <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200">{task.tarea}</h5>
                </div>
                <button
                  onClick={() => handleImportAssignedTask(task)}
                  className="px-2.5 py-1 bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-900/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold rounded-lg shrink-0 transition-colors"
                >
                  + Agregar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        
        <div className="space-y-4 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold">
                Perfil Especialista
              </span>
              {getStatusBadge(plan.status)}
              <span className="text-xs font-mono text-slate-400">Schema v{plan.schemaVersion || 1}</span>
            </div>

            {currentUser && (
              <div className="flex items-center gap-2 text-xs bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 px-2.5 py-1 rounded-xl">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-slate-600 dark:text-slate-300">
                  Sesión activa: <strong className="text-indigo-700 dark:text-indigo-300">{currentUser.name}</strong>
                </span>
                {onSwitchUser && (
                  <button 
                    onClick={onSwitchUser}
                    className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold ml-1"
                  >
                    (Cambiar)
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-indigo-500" /> Especialista Responsable
                </label>
                {currentUser && plan.especialista !== currentUser.name && (
                  <button
                    type="button"
                    onClick={() => handleHeaderChange('especialista', currentUser.name)}
                    className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                  >
                    Usar mi nombre ({currentUser.name})
                  </button>
                )}
              </div>
              <input
                type="text"
                value={plan.especialista}
                onChange={(e) => handleHeaderChange('especialista', e.target.value)}
                className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                placeholder="Nombre del especialista"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-500" /> Período / Mes del Plan
              </label>
              <input
                type="text"
                value={plan.mes}
                onChange={(e) => handleHeaderChange('mes', e.target.value)}
                className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                placeholder="Ej. Noviembre 2026"
              />
            </div>
          </div>
        </div>

        {/* Quick Stats & Duration */}
        <div className="flex flex-col sm:flex-row md:flex-col gap-3 justify-center border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-6">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">Total Tareas</span>
            <span className="text-xl font-bold text-slate-900 dark:text-white">{plan.tareas.length}</span>
          </div>
          <div className="bg-indigo-50 dark:bg-indigo-950/40 p-3 rounded-xl border border-indigo-100 dark:border-indigo-900 text-center">
            <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 block">Duración Estimada</span>
            <span className="text-xl font-bold text-indigo-700 dark:text-indigo-300">{formatDurationTotal(totalDays)}</span>
          </div>
        </div>

      </div>

      {/* Action Toolbar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        
        <div className="flex flex-wrap items-center gap-2">
          {/* Add Task */}
          <button
            onClick={() => { setEditingTask(null); setIsTaskEditorOpen(true); }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" /> Añadir Tarea
          </button>

          {/* Project Manager */}
          <button
            onClick={() => setIsProjectManagerOpen(true)}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors"
          >
            <FolderKanban className="w-4 h-4 text-indigo-500" /> Proyectos ({projects.length})
          </button>

          {/* Template (uses Boss's template) */}
          <button
            onClick={handleInsertTemplate}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
            title="Insertar Plantilla de Tareas Internas (definida por Jefatura)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Plantilla Interna
          </button>

          {/* Autocomplete */}
          <button
            onClick={handleAutocomplete}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
            title="Completar campos vacíos"
          >
            Autocompletar
          </button>

          {/* Undo */}
          <button
            onClick={handleUndo}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
            title="Deshacer última acción (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5 text-slate-500" /> Deshacer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* New Plan */}
          <button
            onClick={handleNewPlan}
            className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
            title="Nuevo plan (Ctrl+N)"
          >
            <FileSpreadsheet className="w-4 h-4" />
          </button>

          {/* Open JSON */}
          <label className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl cursor-pointer transition-colors" title="Abrir archivo JSON (Ctrl+O)">
            <Upload className="w-4 h-4" />
            <input type="file" accept=".json" onChange={handleOpenJson} className="hidden" />
          </label>

          {/* Save JSON */}
          <button
            onClick={handleSaveJson}
            className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl transition-colors"
            title="Guardar JSON (Ctrl+S)"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Export PDF */}
          <button
            onClick={() => exportPlanToPdf(plan)}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm"
            title="Exportar a PDF (Ctrl+P)"
          >
            <FileText className="w-3.5 h-3.5" /> PDF
          </button>

          {/* Send to Boss */}
          <button
            onClick={handleSendToBoss}
            disabled={isSendingPlan}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-wait text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors shadow-sm"
            title="Enviar plan al servidor para la Jefatura"
          >
            <Send className="w-3.5 h-3.5" /> {isSendingPlan ? 'Enviando…' : 'Enviar al Jefe'}
          </button>
        </div>

      </div>

      {/* Status alerts */}
      {sendStatusMsg && (
        <div className={`p-4 rounded-xl text-xs font-semibold flex items-center gap-2 animate-fadeIn ${
          sendStatusMsg.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900' 
            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
        }`}>
          {sendStatusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {sendStatusMsg.text}
        </div>
      )}

      {autosaveNotice && (
        <div className="text-right text-[11px] font-mono text-slate-400 italic">
          {autosaveNotice}
        </div>
      )}

      {/* Task Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4 w-12 text-center">No</th>
                <th className="py-3 px-4">Especialista</th>
                <th className="py-3 px-4">Proyecto</th>
                <th className="py-3 px-4">Descripción de la Tarea</th>
                <th className="py-3 px-4 w-24 text-center">Días</th>
                <th className="py-3 px-4 w-32">Dependencia</th>
                <th className="py-3 px-4 w-36 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {plan.tareas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <p className="font-medium">No hay tareas registradas en este plan.</p>
                    <p className="text-xs mt-1">Haga clic en "Añadir Tarea" o inserte la plantilla interna para comenzar.</p>
                  </td>
                </tr>
              ) : (
                plan.tareas.map((task, idx) => (
                  <tr 
                    key={task.id}
                    onDoubleClick={() => handleEditTask(task)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group cursor-pointer"
                  >
                    <td className="py-3 px-4 text-center font-mono text-xs text-slate-500 font-semibold">{task.no}</td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">{task.especialista || plan.especialista}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-medium">
                        {task.proyecto}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs truncate">{task.tarea}</td>
                    <td className="py-3 px-4 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">{task.dia}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">{task.dependencia}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleEditTask(task); }}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDuplicateTask(task); }}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                          title="Duplicar"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'up'); }}
                          disabled={idx === 0}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md disabled:opacity-25"
                          title="Subir"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'down'); }}
                          disabled={idx === plan.tareas.length - 1}
                          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md disabled:opacity-25"
                          title="Bajar"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors ml-1"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <ProjectManagerModal
        isOpen={isProjectManagerOpen}
        onClose={() => setIsProjectManagerOpen(false)}
        projects={projects}
        onUpdateProjects={onUpdateProjects}
        currentPlan={plan}
        onUpdatePlan={onUpdatePlan}
      />

      <TaskEditorModal
        isOpen={isTaskEditorOpen}
        onClose={() => setIsTaskEditorOpen(false)}
        onSave={handleAddTaskSubmit}
        editingTask={editingTask}
        projects={projects}
        defaultEspecialista={plan.especialista}
      />

    </div>
  );
};
