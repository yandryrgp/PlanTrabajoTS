import React, { useState } from 'react';
import { 
  Megaphone, Plus, Trash2, Edit3, BookmarkCheck, Users, 
  Sparkles, CheckCircle2, Clock, AlertTriangle, Layers, Briefcase, FileText, Send 
} from 'lucide-react';
import { BossDirective, AssignedTask, InternalTaskTemplateItem, ProjectCatalogItem } from '../types';
import { SharedStorage } from '../services/sharedStorage';

interface BossDashboardViewProps {
  directives: BossDirective[];
  onDirectivesChange: (newDirectives: BossDirective[]) => void;
  assignedTasks: AssignedTask[];
  onAssignedTasksChange: (newTasks: AssignedTask[]) => void;
  templateTasks: InternalTaskTemplateItem[];
  onTemplateTasksChange: (newTemplate: InternalTaskTemplateItem[]) => void;
  projects: ProjectCatalogItem[];
  knownSpecialists: string[];
}

export const BossDashboardView: React.FC<BossDashboardViewProps> = ({
  directives,
  onDirectivesChange,
  assignedTasks,
  onAssignedTasksChange,
  templateTasks,
  onTemplateTasksChange,
  projects,
  knownSpecialists
}) => {
  // Directives Form State
  const [showDirectiveForm, setShowDirectiveForm] = useState(false);
  const [newDirTitle, setNewDirTitle] = useState('');
  const [newDirContent, setNewDirContent] = useState('');
  const [newDirPriority, setNewDirPriority] = useState<'normal' | 'alta' | 'urgente'>('alta');

  // Assigned Tasks Form State
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [targetSpecialist, setTargetSpecialist] = useState('ALL');
  const [customSpecialist, setCustomSpecialist] = useState('');
  const [taskProject, setTaskProject] = useState(projects[0]?.name || 'Optimización de Procesos');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDuration, setTaskDuration] = useState('1');
  const [taskDep, setTaskDep] = useState('Ninguna');
  const [taskPriority, setTaskPriority] = useState<'normal' | 'alta'>('normal');

  // Internal Template Form State
  const [showTemplateAdd, setShowTemplateAdd] = useState(false);
  const [newTmplTask, setNewTmplTask] = useState('');
  const [newTmplDuration, setNewTmplDuration] = useState('1/2');
  const [newTmplDep, setNewTmplDep] = useState('Ninguna');

  // Feedback banner
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const showBanner = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), 3500);
  };

  // Directives Handlers
  const handleAddDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDirTitle.trim() || !newDirContent.trim()) return;
    const added = SharedStorage.addDirective(newDirTitle, newDirContent, newDirPriority);
    onDirectivesChange([added, ...directives]);
    setNewDirTitle('');
    setNewDirContent('');
    setShowDirectiveForm(false);
    showBanner('¡Indicación publicada con éxito y notificada a los especialistas!');
  };

  const handleDeleteDirective = (id: string) => {
    SharedStorage.deleteDirective(id);
    onDirectivesChange(directives.filter(d => d.id !== id));
    showBanner('Indicación retirada.');
  };

  // Assigned Tasks Handlers
  const handleAssignTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskDesc.trim()) return;

    const finalTarget = targetSpecialist === 'CUSTOM' ? (customSpecialist.trim() || 'Especialista') : targetSpecialist;

    const added = SharedStorage.addAssignedTask({
      targetSpecialist: finalTarget,
      proyecto: taskProject,
      tarea: taskDesc.trim(),
      dia: taskDuration.trim() || '1',
      dependencia: taskDep.trim() || 'Ninguna',
      assignedBy: 'Jefatura de Operaciones',
      priority: taskPriority
    });

    onAssignedTasksChange([added, ...assignedTasks]);
    setTaskDesc('');
    setShowTaskForm(false);
    showBanner(`¡Tarea asignada con éxito a ${finalTarget === 'ALL' ? 'todos los especialistas' : finalTarget}!`);
  };

  const handleDeleteAssignedTask = (id: string) => {
    SharedStorage.deleteAssignedTask(id);
    onAssignedTasksChange(assignedTasks.filter(t => t.id !== id));
    showBanner('Tarea asignada eliminada.');
  };

  // Template Handlers
  const handleAddTemplateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTmplTask.trim()) return;
    const newItem: InternalTaskTemplateItem = {
      id: 'tmpl_' + Date.now(),
      proyecto: 'Tareas Internas',
      tarea: newTmplTask.trim(),
      dia: newTmplDuration.trim() || '1/2',
      dependencia: newTmplDep.trim() || 'Ninguna'
    };
    const updated = [...templateTasks, newItem];
    SharedStorage.saveInternalTaskTemplate(updated);
    onTemplateTasksChange(updated);
    setNewTmplTask('');
    setShowTemplateAdd(false);
    showBanner('Elemento añadido a la plantilla de tareas internas.');
  };

  const handleDeleteTemplateItem = (id: string) => {
    const updated = templateTasks.filter(t => t.id !== id);
    SharedStorage.saveInternalTaskTemplate(updated);
    onTemplateTasksChange(updated);
    showBanner('Elemento eliminado de la plantilla.');
  };

  return (
    <div className="space-y-6 animate-fadeIn">

      {/* Banner message */}
      {actionSuccess && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 border-l-4 border-l-emerald-600 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2.5 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* SECTION 1: Orientaciones e Indicaciones */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Orientaciones e Indicaciones Oficiales
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Publique circulares, prioridades estratégicas y avisos visibles inmediatamente para los especialistas.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowDirectiveForm(!showDirectiveForm)}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nueva Indicación
          </button>
        </div>

        {showDirectiveForm && (
          <form onSubmit={handleAddDirective} className="p-5 bg-amber-50/40 dark:bg-amber-950/15 border-b border-slate-200 dark:border-slate-800 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Redactar Indicación Oficial</h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  placeholder="Título o Asunto de la Orientación..."
                  value={newDirTitle}
                  onChange={(e) => setNewDirTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 font-medium"
                />
              </div>

              <div>
                <select
                  value={newDirPriority}
                  onChange={(e) => setNewDirPriority(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 font-semibold"
                >
                  <option value="normal">Prioridad Normal</option>
                  <option value="alta">Prioridad Alta</option>
                  <option value="urgente">Prioridad Urgente</option>
                </select>
              </div>
            </div>

            <textarea
              required
              rows={3}
              placeholder="Escriba aquí los detalles, lineamientos de cumplimiento o plazos de entrega..."
              value={newDirContent}
              onChange={(e) => setNewDirContent(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/25 resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDirectiveForm(false)}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> Publicar Indicación
              </button>
            </div>
          </form>
        )}

        <div className="divide-y md:divide-y-0 md:grid md:grid-cols-2 md:divide-x divide-slate-200/80 dark:divide-slate-800">
          {directives.length === 0 ? (
            <div className="col-span-2 text-center py-8 text-xs text-slate-400">
              No hay indicaciones activas publicadas.
            </div>
          ) : (
            directives.map(dir => (
              <div key={dir.id} className="p-5 flex flex-col justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[11px] uppercase font-bold tracking-wider inline-flex items-center gap-1.5 ${
                      dir.priority === 'urgente'
                        ? 'text-rose-600 dark:text-rose-400'
                        : dir.priority === 'alta'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        dir.priority === 'urgente'
                          ? 'bg-rose-500'
                          : dir.priority === 'alta'
                          ? 'bg-amber-500'
                          : 'bg-blue-500'
                      }`} />
                      Prioridad {dir.priority}
                    </span>

                    <button
                      onClick={() => handleDeleteDirective(dir.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Eliminar indicación"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{dir.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{dir.content}</p>
                </div>
                <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <span className="font-mono tabular-nums">Publicado: {new Date(dir.date).toLocaleDateString()}</span>
                  <span className="text-teal-600 dark:text-teal-400 font-medium">Visible para Especialistas</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* SECTION 2: Asignación Directa de Tareas */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <BookmarkCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Asignación Directa de Tareas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Asigne tareas generales obligatorias o encomiendas específicas por especialista.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowTaskForm(!showTaskForm)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Asignar Tarea
          </button>
        </div>

        {showTaskForm && (
          <form onSubmit={handleAssignTask} className="p-5 bg-blue-50/40 dark:bg-blue-950/15 border-b border-slate-200 dark:border-slate-800 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Definir Tarea Asignada</h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Destinatario</label>
                <select
                  value={targetSpecialist}
                  onChange={(e) => setTargetSpecialist(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 font-semibold"
                >
                  <option value="ALL">Todos los Especialistas (General)</option>
                  {knownSpecialists.map(sp => (
                    <option key={sp} value={sp}>{sp}</option>
                  ))}
                  <option value="CUSTOM">Otro Especialista...</option>
                </select>
              </div>

              {targetSpecialist === 'CUSTOM' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Nombre Especialista</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Ing. Juan Pérez"
                    value={customSpecialist}
                    onChange={(e) => setCustomSpecialist(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Proyecto</label>
                <select
                  value={taskProject}
                  onChange={(e) => setTaskProject(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Duración (Días)</label>
                <input
                  type="text"
                  placeholder="Ej. 2, 1/2, 3"
                  value={taskDuration}
                  onChange={(e) => setTaskDuration(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Descripción de la Tarea</label>
              <input
                type="text"
                required
                placeholder="Describa la tarea o encomienda..."
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowTaskForm(false)}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar Asignación
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0E1420] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-5">Destinatario</th>
                <th className="py-2.5 px-4">Proyecto</th>
                <th className="py-2.5 px-4">Descripción de la Tarea</th>
                <th className="py-2.5 px-4 text-right">Duración</th>
                <th className="py-2.5 px-5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {assignedTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No hay tareas asignadas actualmente por la Jefatura.
                  </td>
                </tr>
              ) : (
                assignedTasks.map(task => (
                  <tr key={task.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-5">
                      <span className={`font-semibold inline-flex items-center gap-1.5 ${
                        task.targetSpecialist === 'ALL'
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-teal-700 dark:text-teal-400'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          task.targetSpecialist === 'ALL' ? 'bg-blue-500' : 'bg-teal-500'
                        }`} />
                        {task.targetSpecialist === 'ALL' ? 'Todos los Especialistas' : task.targetSpecialist}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">{task.proyecto}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{task.tarea}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {task.dia} días
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        onClick={() => handleDeleteAssignedTask(task.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        title="Eliminar asignación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: Plantilla de Tareas Internas */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Plantilla de Tareas Internas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Actividades institucionales estándar que los especialistas insertan desde su barra de herramientas.
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowTemplateAdd(!showTemplateAdd)}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Añadir a la Plantilla
          </button>
        </div>

        {showTemplateAdd && (
          <form onSubmit={handleAddTemplateItem} className="p-5 bg-teal-50/40 dark:bg-teal-950/15 border-b border-slate-200 dark:border-slate-800 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Añadir Actividad Institucional</h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Descripción de la Actividad</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Matutino técnico, Consejo de dirección..."
                  value={newTmplTask}
                  onChange={(e) => setNewTmplTask(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Duración (fracción o días)</label>
                <input
                  type="text"
                  placeholder="Ej. 1/2 o 1"
                  value={newTmplDuration}
                  onChange={(e) => setNewTmplDuration(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono tabular-nums focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowTemplateAdd(false)}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Guardar en Plantilla
              </button>
            </div>
          </form>
        )}

        <div className="divide-y sm:divide-y-0 sm:grid sm:grid-cols-2 sm:divide-x divide-slate-200/80 dark:divide-slate-800">
          {templateTasks.map((item, idx) => (
            <div
              key={item.id}
              className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 text-teal-700 dark:text-teal-300 flex items-center justify-center font-mono tabular-nums font-bold text-xs shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <h5 className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{item.tarea}</h5>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {item.proyecto} · {item.dia} días
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleDeleteTemplateItem(item.id)}
                className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0 cursor-pointer"
                title="Eliminar de la plantilla"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};
