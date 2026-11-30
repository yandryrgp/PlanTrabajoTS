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
    <div className="space-y-8 animate-fadeIn">
      
      {/* Banner message */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {actionSuccess}
        </div>
      )}

      {/* SECTION 1: Indicaciones & Directivas del Jefe */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Megaphone className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Orientaciones e Indicaciones Oficiales del Jefe
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Publique circulares, prioridades estratégicas y avisos que verán inmediatamente los especialistas al abrir sus planes.
            </p>
          </div>

          <button
            onClick={() => setShowDirectiveForm(!showDirectiveForm)}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" /> Nueva Indicación
          </button>
        </div>

        {/* Form Modal / Accordion */}
        {showDirectiveForm && (
          <form onSubmit={handleAddDirective} className="p-4 bg-amber-50/50 dark:bg-slate-800/80 rounded-xl border border-amber-200 dark:border-slate-700 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Redactar Indicación Oficial</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  placeholder="Título o Asunto de la Orientación..."
                  value={newDirTitle}
                  onChange={(e) => setNewDirTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                />
              </div>

              <div>
                <select
                  value={newDirPriority}
                  onChange={(e) => setNewDirPriority(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold"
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
              placeholder="Escriba aquí los detalles, directrices, lineamientos de cumplimiento o plazos de entrega..."
              value={newDirContent}
              onChange={(e) => setNewDirContent(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDirectiveForm(false)}
                className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" /> Publicar Indicación
              </button>
            </div>
          </form>
        )}

        {/* Directives List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {directives.length === 0 ? (
            <div className="col-span-2 text-center py-6 text-xs text-slate-400">
              No hay indicaciones activas publicadas.
            </div>
          ) : (
            directives.map(dir => (
              <div 
                key={dir.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full ${
                      dir.priority === 'urgente' 
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        : dir.priority === 'alta'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    }`}>
                      {dir.priority}
                    </span>
                    <button
                      onClick={() => handleDeleteDirective(dir.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                      title="Eliminar indicación"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{dir.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">{dir.content}</p>
                </div>
                <div className="text-[10px] text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span>Publicado: {new Date(dir.date).toLocaleDateString()}</span>
                  <span className="text-indigo-500 font-medium">Visible para Especialistas</span>
                </div>
              </div>
            ))
          )}
        </div>

      </div>

      {/* SECTION 2: Asignación de Tareas Generales y Específicas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <BookmarkCheck className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Asignación Directa de Tareas a Especialistas
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Asigne tareas generales obligatorias (a todos) o específicas para un especialista determinado.
            </p>
          </div>

          <button
            onClick={() => setShowTaskForm(!showTaskForm)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" /> Asignar Tarea
          </button>
        </div>

        {/* Task Assignment Form */}
        {showTaskForm && (
          <form onSubmit={handleAssignTask} className="p-4 bg-indigo-50/50 dark:bg-slate-800/80 rounded-xl border border-indigo-200 dark:border-slate-700 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Definir Tarea Asignada</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Target Specialist */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Destinatario</label>
                <select
                  value={targetSpecialist}
                  onChange={(e) => setTargetSpecialist(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="ALL">🌐 Todos los Especialistas (General)</option>
                  {knownSpecialists.map(sp => (
                    <option key={sp} value={sp}>👤 {sp}</option>
                  ))}
                  <option value="CUSTOM">➕ Otro Especialista...</option>
                </select>
              </div>

              {targetSpecialist === 'CUSTOM' && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Nombre Especialista</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Ing. Juan Pérez"
                    value={customSpecialist}
                    onChange={(e) => setCustomSpecialist(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              )}

              {/* Project */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Proyecto</label>
                <select
                  value={taskProject}
                  onChange={(e) => setTaskProject(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none"
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Duration */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Duración (Días)</label>
                <input
                  type="text"
                  placeholder="Ej. 2, 1/2, 3"
                  value={taskDuration}
                  onChange={(e) => setTaskDuration(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Descripción de la Tarea</label>
              <input
                type="text"
                required
                placeholder="Describa la tarea o encomienda..."
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowTaskForm(false)}
                className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmar Asignación
              </button>
            </div>
          </form>
        )}

        {/* Assigned Tasks Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-2.5 px-3">Destinatario</th>
                <th className="py-2.5 px-3">Proyecto</th>
                <th className="py-2.5 px-3">Descripción de la Tarea</th>
                <th className="py-2.5 px-3 text-center">Duración</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {assignedTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No hay tareas asignadas actualmente por la Jefatura.
                  </td>
                </tr>
              ) : (
                assignedTasks.map(task => (
                  <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${
                        task.targetSpecialist === 'ALL'
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                          : 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                      }`}>
                        {task.targetSpecialist === 'ALL' ? '🌐 Todos los Especialistas' : `👤 ${task.targetSpecialist}`}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">{task.proyecto}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{task.tarea}</td>
                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">{task.dia} días</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleDeleteAssignedTask(task.id)}
                        className="text-slate-400 hover:text-rose-500 p-1"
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

      </div>

      {/* SECTION 3: Modificación de Plantilla de Tareas Internas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Sparkles className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Configuración de la Plantilla de Tareas Internas
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Personalice las actividades institucionales estándar que los especialistas insertan con el botón "Plantilla Interna".
            </p>
          </div>

          <button
            onClick={() => setShowTemplateAdd(!showTemplateAdd)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" /> Añadir a la Plantilla
          </button>
        </div>

        {/* Add Template Item Form */}
        {showTemplateAdd && (
          <form onSubmit={handleAddTemplateItem} className="p-4 bg-emerald-50/50 dark:bg-slate-800/80 rounded-xl border border-emerald-200 dark:border-slate-700 space-y-3 animate-fadeIn">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">Añadir Actividad Institucional</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Descripción de la Actividad</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Matutino técnico, Consejo de dirección..."
                  value={newTmplTask}
                  onChange={(e) => setNewTmplTask(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Duración (fracción o días)</label>
                <input
                  type="text"
                  placeholder="Ej. 1/2 o 1"
                  value={newTmplDuration}
                  onChange={(e) => setNewTmplDuration(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowTemplateAdd(false)}
                className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Guardar en Plantilla
              </button>
            </div>
          </form>
        )}

        {/* Template List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {templateTasks.map((item, idx) => (
            <div 
              key={item.id}
              className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-xs">
                  {idx + 1}
                </span>
                <div>
                  <h5 className="text-xs font-semibold text-slate-800 dark:text-slate-200">{item.tarea}</h5>
                  <span className="text-[10px] text-slate-500 font-mono">Proyecto: {item.proyecto} · {item.dia} días</span>
                </div>
              </div>

              <button
                onClick={() => handleDeleteTemplateItem(item.id)}
                className="text-slate-400 hover:text-rose-500 p-1 transition-colors"
                title="Eliminar de la plantilla"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

      </div>

    </div>
  );
};
