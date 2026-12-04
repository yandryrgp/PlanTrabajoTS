import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Plus, FileSpreadsheet, Download, Upload, Send, Save, FolderKanban, 
  Sparkles, Undo2, ArrowUp, ArrowDown, Edit2, Copy, Trash2, 
  Calendar, User, Clock, CheckCircle2, AlertCircle, FileText,
  Megaphone, BookmarkCheck, Check, AlertTriangle, XCircle, ChevronDown, ChevronUp, History
} from 'lucide-react';
import { PlanTrabajo, TareaItem, ProjectCatalogItem, BossDirective, AssignedTask, PlanStatus, UserAccount } from '../types';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';
import { exportPlanToPdf } from '../utils/pdfExporter';
import { SharedStorage } from '../services/sharedStorage';
import { sqliteService, SpecialistPlanOption } from '../services/sqliteService';
import { ProjectManagerModal } from './ProjectManagerModal';
import { TaskEditorModal } from './TaskEditorModal';
import { parseDocxPlan } from '../utils/docxParser';
import { getCurrentMonthLabel, isSameMonthLabel } from '../utils/monthUtils';

interface SpecialistViewProps {
  plan: PlanTrabajo;
  hasUnsavedChanges: boolean;
  onUpdatePlan: (newPlan: PlanTrabajo) => void;
  onSelectPlan?: (newPlan: PlanTrabajo) => void;
  projects: ProjectCatalogItem[];
  onUpdateProjects: (newProjects: ProjectCatalogItem[]) => void;
  sharedFolderPath: string;
  currentUser?: UserAccount | null;
  onSwitchUser?: () => void;
}

export const SpecialistView: React.FC<SpecialistViewProps> = ({
  plan,
  hasUnsavedChanges,
  onUpdatePlan,
  onSelectPlan,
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
  const onSelectPlanRef = useRef(onSelectPlan);
  onSelectPlanRef.current = onSelectPlan;
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  hasUnsavedChangesRef.current = hasUnsavedChanges;

  const updatePlan = (nextPlan: PlanTrabajo) => {
    planRef.current = nextPlan;
    onUpdatePlanRef.current(nextPlan);
  };
  const selectPlan = (nextPlan: PlanTrabajo) => {
    planRef.current = nextPlan;
    (onSelectPlanRef.current || onUpdatePlanRef.current)(nextPlan);
  };

  const [history, setHistory] = useState<PlanTrabajo[]>([]);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isTaskEditorOpen, setIsTaskEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TareaItem | null>(null);
  const [sendStatusMsg, setSendStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSendingPlan, setIsSendingPlan] = useState(false);
  const [isSavingChanges, setIsSavingChanges] = useState(false);
  const [autosaveNotice, setAutosaveNotice] = useState<string | null>(null);

  const specialistOwner = (currentUser?.name || plan.especialista || '').trim();
  const [planOptions, setPlanOptions] = useState<SpecialistPlanOption[]>(() =>
    SharedStorage.getSpecialistPlanOptions(specialistOwner)
  );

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

  // Sync directives, assigned tasks & saved plans on mount and periodically
  const refreshBossData = () => {
    setDirectives(SharedStorage.getDirectives().filter(d => d.active));
    setAssignedTasks(SharedStorage.getAssignedTasks());

    const currentPlan = planRef.current;
    const owner = (currentUser?.name || currentPlan.especialista || '').trim();
    setPlanOptions(SharedStorage.getSpecialistPlanOptions(owner));

    // Always merge review metadata into the latest plan, never into a stale
    // plan captured by the polling subscription (which could erase edited tasks).
    const sentList = SharedStorage.getSentPlans();
    const mySentPlan = sentList.find(
      sp => sp.sentBy.toLowerCase() === currentPlan.especialista.toLowerCase() &&
            isSameMonthLabel(sp.plan.mes, currentPlan.mes)
    );
    if (mySentPlan && (
      mySentPlan.status !== currentPlan.status ||
      (mySentPlan.comments?.length || 0) !== (currentPlan.comments?.length || 0)
    )) {
      const merged = {
        ...currentPlan,
        status: mySentPlan.status,
        comments: mySentPlan.comments
      };
      if (hasUnsavedChangesRef.current) {
        updatePlan(merged);
      } else {
        selectPlan(merged);
      }
    }
  };

  useEffect(() => {
    refreshBossData();
    // Server polling updates the shared cache; subscribe to those changes.
    return sqliteService.subscribe(refreshBossData);
  }, [currentUser?.name, plan.especialista, plan.mes]);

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

  // Switch between saved/previous plans or current month plan
  const handleSelectPlanMonth = (targetMes: string) => {
    if (!targetMes.trim() || isSameMonthLabel(targetMes, plan.mes)) return;
    if (hasUnsavedChanges) {
      if (!window.confirm('Tienes cambios sin guardar en el plan actual. ¿Deseas cambiar de plan y descartarlos?')) {
        return;
      }
    }
    const loadedPlan = SharedStorage.getCurrentPlan(specialistOwner, targetMes);
    setHistory([]);
    setSendStatusMsg(null);
    selectPlan(loadedPlan);

    const isBlankNew = loadedPlan.tareas.length === 0 && !loadedPlan.status;
    setAutosaveNotice(
      isBlankNew
        ? `Nuevo plan listo para ${loadedPlan.mes}.`
        : `Plan de ${loadedPlan.mes} cargado.`
    );
    setTimeout(() => setAutosaveNotice(null), 3000);
  };

  // File IO: New, Open, Save JSON
  const handleNewPlan = () => {
    if (!window.confirm('¿Crear un nuevo plan para el mes actual? Se perderán los cambios no guardados.')) return;
    const currentMonth = getCurrentMonthLabel();
    setHistory([]);
    setSendStatusMsg(null);
    const newPlan: PlanTrabajo = {
      schemaVersion: 1,
      mes: currentMonth,
      especialista: currentUser?.name || plan.especialista,
      tareas: [],
      status: undefined,
      comments: []
    };
    selectPlan(newPlan);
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

  const handleOpenDocx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseDocxPlan(file);
      if (parsed && parsed.tareas && parsed.tareas.length > 0) {
        pushHistory(plan);
        // Ensure projects in parsed plan exist in catalog
        const missing = parsed.tareas.filter(
          t => !projects.some(p => p.name.toLowerCase() === t.proyecto.toLowerCase())
        );
        if (missing.length > 0) {
          const newProjs = Array.from(new Set(missing.map(m => m.proyecto))).map((name, idx) => ({
            id: 'p_docx_' + Date.now() + '_' + idx,
            name,
          }));
          onUpdateProjects([...projects, ...newProjs]);
        }
        updatePlan({
          ...plan,
          mes: parsed.mes || plan.mes,
          especialista: currentUser?.name || parsed.especialista || plan.especialista,
          tareas: parsed.tareas,
        });
        alert(`¡Plan importado con éxito desde Word! Se cargaron ${parsed.tareas.length} tareas.`);
      } else {
        alert('No se pudieron extraer tareas del documento Word. Verifique que contenga la estructura y tabla de tareas.');
      }
    } catch (err) {
      alert('Error al procesar el archivo Word (.docx): ' + (err instanceof Error ? err.message : 'Error desconocido'));
    } finally {
      e.target.value = '';
    }
  };

  // Persist only after an explicit click. Edits remain in React state until then.
  const handleSavePlan = async () => {
    if (isSavingChanges || isSendingPlan) return;
    if (!plan.especialista.trim() || !plan.mes.trim()) {
      alert('Debe indicar el especialista y el mes antes de guardar.');
      return;
    }
    setIsSavingChanges(true);
    setSendStatusMsg(null);
    try {
      await SharedStorage.saveCurrentPlan(plan);
      window.dispatchEvent(new CustomEvent('plantrabajo:plan-saved'));
      setSendStatusMsg({ type: 'success', text: 'Cambios guardados correctamente.' });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Error desconocido.';
      setSendStatusMsg({ type: 'error', text: 'No se pudo guardar en SQLite. ' + detail });
    } finally {
      setIsSavingChanges(false);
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
        text: `No se confirmó el envío. ${detail}`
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
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
            <Check className="w-3.5 h-3.5 shrink-0" /> Plan Aprobado
          </span>
        );
      case 'Con Observaciones':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Con Observaciones
          </span>
        );
      case 'Rechazado':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5 shrink-0" /> Rechazado
          </span>
        );
      case 'Enviado':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0" /> Enviado · Pendiente de Revisión
          </span>
        );
      default:
        return hasUnsavedChanges ? (
          <span className="text-xs font-medium text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Cambios sin guardar
          </span>
        ) : (
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Borrador
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-fadeIn">

      {/* BOSS DIRECTIVES BANNER */}
      {directives.length > 0 && (
        <section className="bg-white dark:bg-[#111827] rounded-2xl border border-amber-200/90 dark:border-amber-900/60 border-l-4 border-l-amber-500 overflow-hidden">
          <div className="px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Orientaciones Oficiales de la Jefatura
                  <span className="ml-2 text-xs font-mono font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                    ({directives.length})
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Indicaciones vigentes para la confección del plan mensual
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowDirectives(!showDirectives)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{showDirectives ? 'Ocultar' : 'Mostrar'}</span>
              {showDirectives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {showDirectives && (
            <div className="border-t border-amber-100 dark:border-amber-900/40 divide-y md:divide-y-0 md:grid md:grid-cols-2 md:divide-x divide-slate-200/80 dark:divide-slate-800/80 bg-amber-50/25 dark:bg-amber-950/10">
              {directives.map(dir => (
                <div key={dir.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{dir.title}</span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      dir.priority === 'urgente'
                        ? 'text-rose-600 dark:text-rose-400'
                        : dir.priority === 'alta'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}>
                      Prioridad {dir.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{dir.content}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PLAN STATUS & BOSS FEEDBACK ALERT */}
      {plan.status === 'Con Observaciones' && plan.comments && plan.comments.length > 0 && (
        <section className="bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-800/80 border-l-4 border-l-amber-500 rounded-2xl p-5 space-y-3 animate-fadeIn">
          <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <h4 className="font-display text-sm font-bold">La Jefatura ha solicitado ajustes en su plan de trabajo</h4>
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800 pl-7">
            {plan.comments.map(c => (
              <div key={c.id} className="py-2.5 first:pt-0 last:pb-0 text-xs text-slate-800 dark:text-slate-200">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="font-semibold text-teal-700 dark:text-teal-400">{c.author}</span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">{new Date(c.date).toLocaleString()}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">"{c.text}"</p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium pl-7">
            Realice las modificaciones correspondientes y vuelva a presionar «Enviar al Jefe» para remitir una nueva versión.
          </p>
        </section>
      )}

      {/* PENDING ASSIGNED TASKS FROM BOSS */}
      {pendingAssignedTasks.length > 0 && (
        <section className="bg-white dark:bg-[#111827] border border-blue-200 dark:border-blue-900/60 border-l-4 border-l-blue-600 rounded-2xl overflow-hidden animate-fadeIn">
          <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookmarkCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Tareas Asignadas por la Jefatura
                  <span className="ml-2 font-mono text-xs text-blue-600 dark:text-blue-400 tabular-nums">
                    ({pendingAssignedTasks.length} pendientes)
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Incorpore estas actividades delegadas directamente a su plan actual
                </p>
              </div>
            </div>

            <button
              onClick={handleImportAllAssigned}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" /> Incorporar Todas
            </button>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {pendingAssignedTasks.map(task => (
              <div key={task.id} className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                    <span>{task.proyecto}</span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono tabular-nums">{task.dia} días</span>
                  </div>
                  <h5 className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{task.tarea}</h5>
                </div>
                <button
                  onClick={() => handleImportAssignedTask(task)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 text-xs font-semibold rounded-lg shrink-0 transition-colors whitespace-nowrap cursor-pointer"
                >
                  + Agregar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TOP PLAN OVERVIEW & METADATA */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Espacio del Especialista
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                {getStatusBadge(plan.status)}
              </div>

              {currentUser && (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Cuenta: <strong className="font-semibold text-slate-800 dark:text-slate-200">{currentUser.name}</strong>
                  </span>
                  {onSwitchUser && (
                    <button
                      onClick={onSwitchUser}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                    >
                      Cambiar
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" /> Especialista Responsable
                </label>
                <input
                  type="text"
                  value={currentUser?.name || plan.especialista}
                  readOnly
                  aria-readonly="true"
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 rounded-xl text-slate-600 dark:text-slate-300 cursor-not-allowed"
                  title="El responsable corresponde a la cuenta autenticada y no se puede modificar."
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="specialist-plan-selector"
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5"
                  >
                    <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Selector de Plan
                  </label>
                  {!isSameMonthLabel(plan.mes, getCurrentMonthLabel()) && (
                    <button
                      type="button"
                      onClick={() => handleSelectPlanMonth(getCurrentMonthLabel())}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Ir al mes actual
                    </button>
                  )}
                </div>
                <select
                  id="specialist-plan-selector"
                  value={planOptions.find(opt => isSameMonthLabel(opt.mes, plan.mes))?.mes || plan.mes}
                  onChange={(e) => handleSelectPlanMonth(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white transition-colors cursor-pointer"
                  title="Seleccione un plan de trabajo guardado o vuelva al plan del mes actual"
                >
                  {planOptions.map(opt => {
                    const taskLabel = opt.taskCount === 1 ? '1 tarea' : `${opt.taskCount} tareas`;
                    const statusLabel = opt.source === 'new'
                      ? 'Nuevo'
                      : opt.source === 'draft'
                      ? `Borrador · ${taskLabel}`
                      : `${opt.status || 'Enviado'}${opt.version ? ` v${opt.version}` : ''} · ${taskLabel}`;
                    const prefix = opt.isCurrentMonth ? 'Mes actual · ' : '';
                    return (
                      <option key={opt.mes} value={opt.mes}>
                        {opt.mes} ({prefix}{statusLabel})
                      </option>
                    );
                  })}
                  {plan.mes.trim() && !planOptions.some(opt => isSameMonthLabel(opt.mes, plan.mes)) && (
                    <option value={plan.mes}>
                      {plan.mes} (En edición · Sin guardar)
                    </option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Período / Mes del Plan
                </label>
                <input
                  type="text"
                  value={plan.mes}
                  onChange={(e) => handleHeaderChange('mes', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white transition-colors"
                  placeholder={`Ej. ${getCurrentMonthLabel()}`}
                />
              </div>
            </div>
          </div>

          {/* Clean Hairline-Divided Metrics Strip */}
          <div className="grid grid-cols-2 lg:flex lg:items-center border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6 gap-6 shrink-0">
            <div className="lg:min-w-[100px]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Total Tareas
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {plan.tareas.length}
              </span>
            </div>

            <div className="border-l border-slate-200 dark:border-slate-800 pl-6 lg:min-w-[130px]">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Duración Total
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-blue-600 dark:text-blue-400">
                {formatDurationTotal(totalDays)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ACTION TOOLBAR */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl px-4 py-3 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setEditingTask(null); setIsTaskEditorOpen(true); }}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Añadir Tarea
          </button>

          <button
            onClick={() => setIsProjectManagerOpen(true)}
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Proyectos</span>
            <span className="font-mono tabular-nums text-slate-400">({projects.length})</span>
          </button>

          <button
            onClick={handleInsertTemplate}
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Insertar Plantilla de Tareas Internas (definida por Jefatura)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Plantilla Interna
          </button>

          <button
            onClick={handleAutocomplete}
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Completar campos vacíos"
          >
            Autocompletar
          </button>

          <button
            onClick={handleUndo}
            className="px-3 py-2 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Deshacer última acción (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5 text-slate-400" /> Deshacer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-0.5">
            <button
              onClick={handleNewPlan}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Nuevo plan (Ctrl+N)"
              aria-label="Nuevo plan"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>

            <label
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg cursor-pointer transition-colors"
              title="Abrir archivo JSON (Ctrl+O)"
              aria-label="Abrir archivo JSON"
            >
              <Upload className="w-4 h-4" />
              <input type="file" accept=".json" onChange={handleOpenJson} className="hidden" />
            </label>

            <label
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 rounded-lg cursor-pointer transition-colors"
              title="Importar desde documento Word (.docx)"
              aria-label="Importar desde Word .docx"
            >
              <FileText className="w-4 h-4" />
              <input type="file" accept=".docx" onChange={handleOpenDocx} className="hidden" />
            </label>

            <button
              onClick={handleSaveJson}
              className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg transition-colors cursor-pointer"
              title="Guardar JSON (Ctrl+S)"
              aria-label="Guardar JSON"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => exportPlanToPdf(plan)}
            className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/70 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Exportar a PDF (Ctrl+P)"
          >
            <FileText className="w-3.5 h-3.5" /> PDF
          </button>

          <button
            onClick={handleSavePlan}
            disabled={isSavingChanges || isSendingPlan}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-60 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Guardar cambios en el servidor"
          >
            <Save className="w-3.5 h-3.5" /> {isSavingChanges ? 'Guardando…' : 'Guardar'}
          </button>

          <button
            onClick={handleSendToBoss}
            disabled={isSendingPlan}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-wait text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Enviar plan al servidor para la Jefatura"
          >
            <Send className="w-3.5 h-3.5" /> {isSendingPlan ? 'Enviando…' : 'Enviar al Jefe'}
          </button>
        </div>
      </section>

      {/* STATUS ALERTS */}
      {sendStatusMsg && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2.5 animate-fadeIn border border-l-4 ${
            sendStatusMsg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-900/70 border-l-emerald-600'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-900/70 border-l-rose-600'
          }`}
        >
          {sendStatusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span>{sendStatusMsg.text}</span>
        </div>
      )}

      {autosaveNotice && (
        <div className="text-right text-xs font-medium text-slate-500 dark:text-slate-400">
          {autosaveNotice}
        </div>
      )}

      {/* TASK DATA TABLE */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0E1420] text-slate-500 dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-4 w-12 text-center">No</th>
                <th className="py-3 px-4">Especialista</th>
                <th className="py-3 px-4">Proyecto</th>
                <th className="py-3 px-4">Descripción de la Tarea</th>
                <th className="py-3 px-4 w-24 text-right">Días</th>
                <th className="py-3 px-4 w-32">Dependencia</th>
                <th className="py-3 px-4 w-36 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80 text-sm">
              {plan.tareas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 px-4 text-center">
                    <div className="max-w-sm mx-auto space-y-3">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Este plan aún no tiene tareas registradas
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Agregue actividades manualmente o inserte la plantilla institucional definida por la Jefatura.
                      </p>
                      <div className="pt-1 flex items-center justify-center gap-2">
                        <button
                          onClick={() => { setEditingTask(null); setIsTaskEditorOpen(true); }}
                          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Añadir primera tarea
                        </button>
                        <button
                          onClick={handleInsertTemplate}
                          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Usar plantilla
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                plan.tareas.map((task, idx) => (
                  <tr
                    key={task.id}
                    onDoubleClick={() => handleEditTask(task)}
                    className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors group cursor-pointer"
                  >
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 font-semibold">
                      {task.no}
                    </td>
                    <td className="py-3 px-4 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {task.especialista || plan.especialista}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-blue-700 dark:text-blue-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                        <span>{task.proyecto}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 max-w-md">
                      {task.tarea}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                      {task.dia}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {task.dependencia}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleEditTask(task); }}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDuplicateTask(task); }}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                          title="Duplicar"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'up'); }}
                          disabled={idx === 0}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-25 cursor-pointer disabled:cursor-default"
                          title="Subir"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'down'); }}
                          disabled={idx === plan.tareas.length - 1}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-25 cursor-pointer disabled:cursor-default"
                          title="Bajar"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id); }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors ml-0.5 cursor-pointer"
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
      </section>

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
