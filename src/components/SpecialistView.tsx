import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Plus, FileSpreadsheet, Download, Upload, Send, Save, FolderKanban, 
  Sparkles, Undo2, ArrowUp, ArrowDown, Edit2, Copy, Trash2, 
  Calendar, User, Clock, CheckCircle2, AlertCircle, FileText,
  Megaphone, BookmarkCheck, Check, AlertTriangle, XCircle, ChevronDown, ChevronUp, History
} from 'lucide-react';
import { PlanTrabajo, TareaItem, ProjectCatalogItem, BossDirective, AssignedTask, PlanStatus, UserAccount, InternalTaskTemplateItem } from '../types';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';
import { exportPlanToPdf } from '../utils/pdfExporter';
import { SharedStorage } from '../services/sharedStorage';
import { sqliteService, SpecialistPlanOption } from '../services/sqliteService';
import { ProjectManagerModal } from './ProjectManagerModal';
import { TaskEditorModal } from './TaskEditorModal';
import { parseDocxPlan } from '../utils/docxParser';
import { getCurrentMonthLabel, isSameMonthLabel } from '../utils/monthUtils';
import { useFeedback } from './FeedbackProvider';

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

  const { notify, confirm } = useFeedback();
  const [history, setHistory] = useState<PlanTrabajo[]>([]);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isTaskEditorOpen, setIsTaskEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TareaItem | null>(null);
  const [isSendingPlan, setIsSendingPlan] = useState(false);
  const [isSavingChanges, setIsSavingChanges] = useState(false);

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
      notify({
        variant: 'info',
        title: 'Nada para deshacer',
        message: 'No hay más acciones recientes para revertir en esta sesión.',
      });
      return;
    }
    const previous = history[0];
    setHistory(prev => prev.slice(1));
    updatePlan(previous);
    notify({
      variant: 'success',
      title: 'Acción revertida',
      message: 'Se restauró el estado anterior del plan.',
    });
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

  const handleDeleteTask = async (id: string) => {
    const targetTask = plan.tareas.find(t => t.id === id);
    const confirmed = await confirm({
      variant: 'danger',
      title: 'Eliminar tarea',
      message: targetTask
        ? `¿Está seguro de eliminar la tarea "${targetTask.tarea}"?`
        : '¿Está seguro de eliminar esta tarea?',
      detail: 'Esta acción quitará la fila del plan actual (puedes revertirla con Deshacer).',
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
    });
    if (!confirmed) return;
    pushHistory(plan);
    const updatedTareas = plan.tareas.filter(t => t.id !== id).map((t, idx) => ({ ...t, no: idx + 1 }));
    updatePlan({ ...plan, tareas: updatedTareas });
    notify({
      variant: 'info',
      title: 'Tarea eliminada',
      message: 'La tarea fue eliminada del plan actual.',
    });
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

  // Template insertion: Uses the Boss's configured template and skips tasks already present
  const handleInsertTemplate = () => {
    const currentPlan = planRef.current;
    const bossTemplate = SharedStorage.getInternalTaskTemplate();

    const normalizeText = (value: string) =>
      (value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();

    const existingKeys = new Set(
      currentPlan.tareas.map(t => `${normalizeText(t.proyecto)}::${normalizeText(t.tarea)}`)
    );
    const existingEmptyProjTasks = new Set(
      currentPlan.tareas
        .filter(t => !t.proyecto.trim())
        .map(t => normalizeText(t.tarea))
    );

    const uniqueTemplateSeen = new Set<string>();
    const missingItems: InternalTaskTemplateItem[] = [];

    for (const item of bossTemplate) {
      const normProj = normalizeText(item.proyecto);
      const normTarea = normalizeText(item.tarea);
      if (!normTarea) continue;

      const key = `${normProj}::${normTarea}`;
      if (uniqueTemplateSeen.has(key)) continue;
      uniqueTemplateSeen.add(key);

      if (existingKeys.has(key) || existingEmptyProjTasks.has(normTarea)) {
        continue;
      }
      missingItems.push(item);
    }

    if (missingItems.length === 0) {
      notify({
        variant: 'info',
        title: 'Plantilla ya completa',
        message: 'Todas las tareas de la plantilla interna ya están incluidas en este plan.',
      });
      return;
    }

    pushHistory(currentPlan);

    // Ensure all projects for missing template items exist in catalog
    const missingProjects = missingItems.filter(
      tmpl => !projects.some(p => p.name.toLowerCase() === tmpl.proyecto.toLowerCase())
    );
    if (missingProjects.length > 0) {
      const uniqueMissingProjectNames = Array.from(new Set(missingProjects.map(m => m.proyecto)));
      const newProjs = uniqueMissingProjectNames.map((name, idx) => ({
        id: 'p_' + Date.now() + '_' + idx,
        name,
      }));
      onUpdateProjects([...projects, ...newProjs]);
    }

    const newItems: TareaItem[] = missingItems.map((item, idx) => ({
      id: 't_' + Date.now() + '_' + idx,
      no: currentPlan.tareas.length + idx + 1,
      especialista: currentPlan.especialista,
      proyecto: item.proyecto,
      tarea: item.tarea,
      dia: item.dia,
      dependencia: item.dependencia || 'Ninguna'
    }));

    updatePlan({ ...currentPlan, tareas: [...currentPlan.tareas, ...newItems] });

    const skippedCount = uniqueTemplateSeen.size - missingItems.length;
    notify({
      variant: 'success',
      title: 'Plantilla incorporada',
      message: skippedCount > 0
        ? `Se ${missingItems.length === 1 ? 'agregó 1 tarea faltante' : `agregaron ${missingItems.length} tareas faltantes`} (${skippedCount} ya ${skippedCount === 1 ? 'existía' : 'existían'} en el plan).`
        : `Se agregaron ${missingItems.length} ${missingItems.length === 1 ? 'tarea institucional' : 'tareas institucionales'} al plan.`,
    });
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
    notify({
      variant: 'success',
      title: 'Campos completados',
      message: 'Autocompletado aplicado correctamente en las tareas.',
    });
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
    notify({
      variant: 'success',
      title: 'Tarea asignada incorporada',
      message: `Se agregó "${task.tarea}" a su plan actual.`,
    });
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
    notify({
      variant: 'success',
      title: 'Tareas incorporadas',
      message: `Se agregaron ${currentPending.length} tareas asignadas al plan.`,
    });
  };

  // Switch between saved/previous plans or current month plan
  const handleSelectPlanMonth = async (targetMes: string) => {
    if (!targetMes.trim() || isSameMonthLabel(targetMes, plan.mes)) return;
    if (hasUnsavedChanges) {
      const confirmed = await confirm({
        variant: 'warning',
        title: 'Cambios sin guardar',
        message: 'Tienes modificaciones pendientes en el plan actual.',
        detail: `Si cambias ahora a "${targetMes}", se descartarán los cambios no guardados.`,
        confirmLabel: 'Descartar y cambiar',
        cancelLabel: 'Seguir editando',
      });
      if (!confirmed) return;
    }
    const loadedPlan = SharedStorage.getCurrentPlan(specialistOwner, targetMes);
    setHistory([]);
    selectPlan(loadedPlan);

    const isBlankNew = loadedPlan.tareas.length === 0 && !loadedPlan.status;
    notify({
      variant: 'info',
      title: isBlankNew ? 'Plan nuevo cargado' : 'Plan cargado',
      message: isBlankNew
        ? `No había registros previos; se preparó un plan nuevo para ${loadedPlan.mes}.`
        : `Se abrió el plan correspondiente a ${loadedPlan.mes}.`,
    });
  };

  // File IO: New, Open, Save JSON
  const handleNewPlan = async () => {
    const confirmed = await confirm({
      variant: 'warning',
      title: 'Crear plan nuevo',
      message: '¿Deseas iniciar un nuevo plan en blanco para el mes actual?',
      detail: hasUnsavedChanges
        ? 'Se perderán los cambios no guardados del plan actual.'
        : 'La tabla actual se limpiará para confeccionar un nuevo plan.',
      confirmLabel: 'Crear plan nuevo',
      cancelLabel: 'Cancelar',
    });
    if (!confirmed) return;

    const currentMonth = getCurrentMonthLabel();
    setHistory([]);
    const newPlan: PlanTrabajo = {
      schemaVersion: 1,
      mes: currentMonth,
      especialista: currentUser?.name || plan.especialista,
      tareas: [],
      status: undefined,
      comments: []
    };
    selectPlan(newPlan);
    notify({
      variant: 'info',
      title: 'Plan nuevo iniciado',
      message: `Plan en blanco listo para ${currentMonth}.`,
    });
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
    notify({
      variant: 'success',
      title: 'Respaldo exportado',
      message: `Se descargó el archivo Plan_${safeMes}.json.`,
    });
  };

  const handleOpenJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileReader = new FileReader();
    fileReader.readAsText(file, "UTF-8");
    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && parsed.tareas && Array.isArray(parsed.tareas)) {
          pushHistory(plan);
          updatePlan(parsed);
          notify({
            variant: 'success',
            title: 'Plan JSON cargado',
            message: `Se importaron ${parsed.tareas.length} tareas desde el archivo JSON.`,
          });
        } else {
          notify({
            variant: 'error',
            title: 'Formato inválido',
            message: 'El archivo JSON no tiene el formato válido de PlanTrabajo.',
          });
        }
      } catch {
        notify({
          variant: 'error',
          title: 'Error de lectura',
          message: 'No se pudo interpretar el archivo JSON seleccionado.',
        });
      }
    };
    e.target.value = '';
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
        notify({
          variant: 'success',
          title: 'Documento Word importado',
          message: `Se cargaron ${parsed.tareas.length} tareas desde "${file.name}".`,
        });
      } else {
        notify({
          variant: 'warning',
          title: 'Sin tareas detectadas',
          message: 'No se pudieron extraer tareas del documento Word. Verifique que contenga la tabla de tareas.',
        });
      }
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Error al importar Word',
        message: err instanceof Error ? err.message : 'Error desconocido al procesar el archivo .docx.',
      });
    } finally {
      e.target.value = '';
    }
  };

  // Persist only after an explicit click. Edits remain in React state until then.
  const handleSavePlan = async () => {
    if (isSavingChanges || isSendingPlan) return;
    const specialistName = (currentUser?.name || plan.especialista).trim();
    if (!specialistName || !plan.mes.trim()) {
      notify({
        variant: 'warning',
        title: 'Datos incompletos',
        message: 'Debe indicar el especialista y el mes antes de guardar.',
      });
      return;
    }
    setIsSavingChanges(true);
    try {
      const planToSave = { ...plan, especialista: specialistName };
      await SharedStorage.saveCurrentPlan(planToSave);
      window.dispatchEvent(new CustomEvent('plantrabajo:plan-saved'));
      notify({
        variant: 'success',
        title: 'Borrador guardado',
        message: `Los cambios de ${planToSave.mes} se guardaron correctamente en el servidor.`,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Error desconocido.';
      notify({
        variant: 'error',
        title: 'Error al guardar',
        message: `No se pudo guardar en el servidor. ${detail}`,
      });
    } finally {
      setIsSavingChanges(false);
    }
  };

  // Send to the server and show success only after SQLite confirms the submission.
  const handleSendToBoss = async () => {
    if (isSendingPlan) return;
    const specialistName = (currentUser?.name || plan.especialista).trim();
    if (!specialistName) {
      notify({
        variant: 'warning',
        title: 'Especialista requerido',
        message: 'Debe especificar el nombre del especialista antes de enviar el plan.',
      });
      return;
    }
    if (plan.tareas.length === 0) {
      notify({
        variant: 'warning',
        title: 'Plan sin tareas',
        message: 'El plan debe contener al menos una tarea para ser enviado a la Jefatura.',
      });
      return;
    }

    setIsSendingPlan(true);
    try {
      const planToSend = { ...plan, especialista: specialistName };
      const sent = await SharedStorage.sendPlanToSharedFolder(planToSend);
      updatePlan({ ...planToSend, status: 'Enviado' });
      notify({
        variant: 'success',
        title: 'Plan enviado a Jefatura',
        message: `El servidor confirmó el registro de la versión v${sent.version}. Ya está disponible para revisión.`,
        durationMs: 6000,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Error desconocido de comunicación.';
      notify({
        variant: 'error',
        title: 'Envío no confirmado',
        message: `No se confirmó el envío. ${detail}`,
      });
    } finally {
      setIsSendingPlan(false);
    }
  };

  const totalDays = plan.tareas.reduce((acc, t) => acc + parseDuration(t.dia), 0);

  const getStatusBadge = (st?: PlanStatus) => {
    switch (st) {
      case 'Aprobado':
        return (
          <span className="label-mono text-emerald-600 dark:text-emerald-400 font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <Check className="w-3.5 h-3.5 shrink-0" /> Plan Aprobado
          </span>
        );
      case 'Con Observaciones':
        return (
          <span className="label-mono text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Con Observaciones
          </span>
        );
      case 'Rechazado':
        return (
          <span className="label-mono text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5 shrink-0" /> Rechazado
          </span>
        );
      case 'Enviado':
        return (
          <span className="label-mono text-blue-600 dark:text-blue-400 font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0" /> Enviado · En Revisión
          </span>
        );
      default:
        return hasUnsavedChanges ? (
          <span className="label-mono text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Sin guardar
          </span>
        ) : (
          <span className="label-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Borrador
          </span>
        );
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] xl:grid-cols-[360px_1fr] gap-6 items-start">

        {/* LEFT SIDEBAR: PLAN CONFIGURATION & METRICS */}
        <aside className="space-y-5 lg:sticky lg:top-20">
          <section className="bg-white dark:bg-[#1a1d23] border-[1.5px] border-slate-200 dark:border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
              <span className="label-mono text-slate-500 dark:text-slate-400 font-bold">
                Configuración del Plan
              </span>
              {getStatusBadge(plan.status)}
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="specialist-fullname-input"
                  className="label-mono text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5"
                >
                  <User className="w-3 h-3 text-slate-400" /> Nombre del especialista
                </label>
                <input
                  id="specialist-fullname-input"
                  type="text"
                  value={currentUser?.name || plan.especialista}
                  readOnly
                  aria-readonly="true"
                  className="w-full px-3 py-2.5 text-sm font-medium bg-slate-100 dark:bg-[#0f1115] border border-slate-300 dark:border-white/10 rounded text-slate-600 dark:text-slate-300 cursor-not-allowed"
                  title="El nombre del especialista se carga automáticamente desde su perfil."
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="specialist-plan-selector"
                    className="label-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5"
                  >
                    <History className="w-3 h-3 text-blue-500" /> Selector de Plan
                  </label>
                  {!isSameMonthLabel(plan.mes, getCurrentMonthLabel()) && (
                    <button
                      type="button"
                      onClick={() => void handleSelectPlanMonth(getCurrentMonthLabel())}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Ir al mes actual
                    </button>
                  )}
                </div>
                <select
                  id="specialist-plan-selector"
                  value={planOptions.find(opt => isSameMonthLabel(opt.mes, plan.mes))?.mes || plan.mes}
                  onChange={(e) => {
                    const nextMes = e.target.value;
                    const currentOptionValue = planOptions.find(opt => isSameMonthLabel(opt.mes, plan.mes))?.mes || plan.mes;
                    e.currentTarget.value = currentOptionValue;
                    void handleSelectPlanMonth(nextMes);
                  }}
                  className="w-full px-3 py-2.5 text-sm font-medium bg-slate-50 dark:bg-[#0f1115] border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-[#e2e8f0] transition-colors cursor-pointer"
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
                <label className="label-mono text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-blue-500" /> Período / Mes
                </label>
                <input
                  type="text"
                  value={plan.mes}
                  onChange={(e) => handleHeaderChange('mes', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm font-medium bg-slate-50 dark:bg-[#0f1115] border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-[#e2e8f0] transition-colors"
                  placeholder={`Ej. ${getCurrentMonthLabel()}`}
                />
              </div>
            </div>

            {currentUser && onSwitchUser && (
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">
                  Sesión: <strong className="font-semibold text-slate-800 dark:text-slate-200">{currentUser.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={onSwitchUser}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer shrink-0"
                >
                  Cambiar cuenta
                </button>
              </div>
            )}
          </section>

          {/* 2-CELL SYSTEMATIC STATS GRID */}
          <section className="grid grid-cols-2 gap-[1.5px] bg-slate-200 dark:bg-white/10 border-[1.5px] border-slate-200 dark:border-white/10 rounded-lg overflow-hidden">
            <div className="bg-white dark:bg-[#1a1d23] p-4">
              <span className="label-mono text-slate-500 dark:text-slate-400 block">
                Total Tareas
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white block mt-1">
                {plan.tareas.length}
              </span>
            </div>

            <div className="bg-white dark:bg-[#1a1d23] p-4">
              <span className="label-mono text-slate-500 dark:text-slate-400 block">
                Duración
              </span>
              <span className="font-mono tabular-nums text-2xl font-bold text-blue-600 dark:text-blue-500 block mt-1">
                {formatDurationTotal(totalDays)}
              </span>
            </div>
          </section>
        </aside>

        {/* RIGHT CONTENT AREA: DIRECTIVES, TOOLBAR & DATA TABLE */}
        <div className="min-w-0 space-y-5">

          {/* BOSS DIRECTIVES BANNER */}
          {directives.length > 0 && (
            <section className="bg-white dark:bg-[#1a1d23] rounded-lg border-[1.5px] border-amber-300/80 dark:border-amber-500/30 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Megaphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-display text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      Orientaciones de Jefatura
                      <span className="ml-2 text-xs font-mono font-medium text-amber-600 dark:text-amber-400 tabular-nums">
                        ({directives.length})
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Indicaciones vigentes para la confección del plan mensual
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setShowDirectives(!showDirectives)}
                  className="px-2.5 py-1.5 rounded text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{showDirectives ? 'Ocultar' : 'Mostrar'}</span>
                  {showDirectives ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {showDirectives && (
                <div className="border-t border-slate-200 dark:border-white/10 divide-y md:divide-y-0 md:grid md:grid-cols-2 md:divide-x divide-slate-200 dark:divide-white/10 bg-amber-50/30 dark:bg-amber-500/[0.04]">
                  {directives.map(dir => (
                    <div key={dir.id} className="px-4 py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{dir.title}</span>
                        <span className={`label-mono font-bold shrink-0 ${
                          dir.priority === 'urgente'
                            ? 'text-rose-600 dark:text-rose-400'
                            : dir.priority === 'alta'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }`}>
                          {dir.priority}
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
            <section className="bg-white dark:bg-[#1a1d23] border-[1.5px] border-amber-300 dark:border-amber-500/40 rounded-lg p-4 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                <h4 className="font-display text-sm font-bold">La Jefatura ha solicitado ajustes en su plan de trabajo</h4>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-white/10 pl-6">
                {plan.comments.map(c => (
                  <div key={c.id} className="py-2 first:pt-0 last:pb-0 text-xs text-slate-800 dark:text-slate-200">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">{c.author}</span>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400">{new Date(c.date).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">"{c.text}"</p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium pl-6">
                Realice las modificaciones correspondientes y vuelva a presionar «Enviar al Jefe» para remitir una nueva versión.
              </p>
            </section>
          )}

          {/* PENDING ASSIGNED TASKS FROM BOSS */}
          {pendingAssignedTasks.length > 0 && (
            <section className="bg-white dark:bg-[#1a1d23] border-[1.5px] border-blue-300 dark:border-blue-500/35 rounded-lg overflow-hidden animate-fadeIn">
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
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
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Incorporar Todas
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-white/10">
                {pendingAssignedTasks.map(task => (
                  <div key={task.id} className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                        <span>{task.proyecto}</span>
                        <span className="text-slate-300 dark:text-white/20">·</span>
                        <span className="font-mono tabular-nums">{task.dia} días</span>
                      </div>
                      <h5 className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{task.tarea}</h5>
                    </div>
                    <button
                      onClick={() => handleImportAssignedTask(task)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/15 dark:hover:bg-blue-500/25 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 text-xs font-semibold rounded shrink-0 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      + Agregar
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ACTION TOOLBAR */}
          <section className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => { setEditingTask(null); setIsTaskEditorOpen(true); }}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Añadir Tarea
              </button>

              <button
                onClick={() => setIsProjectManagerOpen(true)}
                className="px-3 py-2 bg-white hover:bg-slate-100 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#e2e8f0] border border-slate-300 dark:border-white/10 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderKanban className="w-3.5 h-3.5 text-blue-500" />
                <span>Proyectos</span>
                <span className="font-mono tabular-nums text-slate-400">({projects.length})</span>
              </button>

              <button
                onClick={handleInsertTemplate}
                className="px-3 py-2 bg-white hover:bg-slate-100 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#e2e8f0] border border-slate-300 dark:border-white/10 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Insertar Plantilla de Tareas Internas (definida por Jefatura)"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Plantilla Interna
              </button>

              <button
                onClick={handleAutocomplete}
                className="px-3 py-2 bg-white hover:bg-slate-100 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#e2e8f0] border border-slate-300 dark:border-white/10 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Completar campos vacíos"
              >
                Autocompletar
              </button>

              <button
                onClick={handleUndo}
                className="px-3 py-2 bg-white hover:bg-slate-100 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#e2e8f0] border border-slate-300 dark:border-white/10 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Deshacer última acción (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5 text-slate-400" /> Deshacer
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/10 rounded p-0.5">
                <button
                  onClick={() => void handleNewPlan()}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 rounded transition-colors cursor-pointer"
                  title="Nuevo plan (Ctrl+N)"
                  aria-label="Nuevo plan"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                </button>

                <label
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 rounded cursor-pointer transition-colors"
                  title="Abrir archivo JSON (Ctrl+O)"
                  aria-label="Abrir archivo JSON"
                >
                  <Upload className="w-4 h-4" />
                  <input type="file" accept=".json" onChange={handleOpenJson} className="hidden" />
                </label>

                <label
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 text-emerald-600 dark:text-emerald-400 rounded cursor-pointer transition-colors"
                  title="Importar desde documento Word (.docx)"
                  aria-label="Importar desde Word .docx"
                >
                  <FileText className="w-4 h-4" />
                  <input type="file" accept=".docx" onChange={handleOpenDocx} className="hidden" />
                </label>

                <button
                  onClick={handleSaveJson}
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 rounded transition-colors cursor-pointer"
                  title="Guardar JSON (Ctrl+S)"
                  aria-label="Guardar JSON"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => exportPlanToPdf(plan)}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Exportar a PDF (Ctrl+P)"
              >
                <FileText className="w-3.5 h-3.5" /> PDF
              </button>

              <button
                onClick={handleSavePlan}
                disabled={isSavingChanges || isSendingPlan}
                className="px-3.5 py-2 bg-white hover:bg-slate-100 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-900 dark:text-white border border-slate-300 dark:border-white/15 disabled:opacity-60 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Guardar cambios en el servidor"
              >
                <Save className="w-3.5 h-3.5" /> {isSavingChanges ? 'Guardando…' : 'Guardar'}
              </button>

              <button
                onClick={handleSendToBoss}
                disabled={isSendingPlan}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-wait text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Enviar plan al servidor para la Jefatura"
              >
                <Send className="w-3.5 h-3.5" /> {isSendingPlan ? 'Enviando…' : 'Enviar al Jefe'}
              </button>
            </div>
          </section>

          {/* TASK DATA TABLE CONTAINER */}
          <section className="bg-white dark:bg-[#1a1d23] rounded-lg border-[1.5px] border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] min-h-[380px] flex flex-col">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#13161b] border-b-[1.5px] border-slate-200 dark:border-white/10">
                  <tr className="text-slate-500 dark:text-slate-400">
                    <th className="label-mono py-3.5 px-4 w-12 text-center">No</th>
                    <th className="label-mono py-3.5 px-4">Proyecto</th>
                    <th className="label-mono py-3.5 px-4">Descripción</th>
                    <th className="label-mono py-3.5 px-4 w-24 text-right">Días</th>
                    <th className="label-mono py-3.5 px-4 w-32">Dependencia</th>
                    <th className="label-mono py-3.5 px-4 w-36 text-right">Acciones</th>
                  </tr>
                </thead>
                {plan.tareas.length > 0 && (
                  <tbody className="divide-y divide-slate-200 dark:divide-white/[0.07] text-sm">
                    {plan.tareas.map((task, idx) => (
                      <tr
                        key={task.id}
                        onDoubleClick={() => handleEditTask(task)}
                        className="hover:bg-blue-500/[0.05] dark:hover:bg-blue-500/[0.08] transition-colors group cursor-pointer"
                      >
                        <td className="py-3 px-4 text-center font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 font-bold">
                          {task.no}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold text-blue-600 dark:text-blue-400">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                            <span>{task.proyecto}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 max-w-md">
                          {task.tarea}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {task.dia}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                          {task.dependencia}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleEditTask(task); }}
                              className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/10 rounded transition-colors cursor-pointer"
                              title="Editar"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDuplicateTask(task); }}
                              className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/10 rounded transition-colors cursor-pointer"
                              title="Duplicar"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'up'); }}
                              disabled={idx === 0}
                              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 rounded disabled:opacity-25 cursor-pointer disabled:cursor-default"
                              title="Subir"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleMoveTask(idx, 'down'); }}
                              disabled={idx === plan.tareas.length - 1}
                              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 rounded disabled:opacity-25 cursor-pointer disabled:cursor-default"
                              title="Bajar"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); void handleDeleteTask(task.id); }}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded transition-colors ml-0.5 cursor-pointer"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>

              {plan.tareas.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="max-w-sm space-y-3">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Sin tareas registradas
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Agregue actividades manualmente o inserte la plantilla institucional definida por la Jefatura.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => { setEditingTask(null); setIsTaskEditorOpen(true); }}
                        className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Añadir primera tarea
                      </button>
                      <button
                        onClick={handleInsertTemplate}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-[#e2e8f0] border border-slate-300 dark:border-white/10 text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Usar plantilla
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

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
        defaultEspecialista={currentUser?.name || plan.especialista}
      />

    </div>
  );
};
