import React, { useState } from 'react';
import { X, Plus, Edit2, Trash2, ArrowUp, ArrowDown, Check, AlertTriangle, FolderKanban } from 'lucide-react';
import { ProjectCatalogItem, PlanTrabajo } from '../types';
import { useFeedback } from './FeedbackProvider';

interface ProjectManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: ProjectCatalogItem[];
  onUpdateProjects: (newProjects: ProjectCatalogItem[]) => void;
  currentPlan: PlanTrabajo;
  onUpdatePlan: (newPlan: PlanTrabajo) => void;
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  isOpen,
  onClose,
  projects,
  onUpdateProjects,
  currentPlan,
  onUpdatePlan
}) => {
  const { notify } = useFeedback();
  const [newProjectName, setNewProjectName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [deleteConfirmProject, setDeleteConfirmProject] = useState<ProjectCatalogItem | null>(null);

  if (!isOpen) return null;

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed) {
      setErrorMsg('El nombre del proyecto no puede estar vacío.');
      return;
    }
    const exists = projects.some(p => p.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      setErrorMsg('Ya existe un proyecto con ese nombre.');
      return;
    }

    const updated = [...projects, { id: 'p_' + Date.now(), name: trimmed }];
    onUpdateProjects(updated);
    setNewProjectName('');
    setErrorMsg('');
  };

  const startRename = (proj: ProjectCatalogItem) => {
    setEditingId(proj.id);
    setEditingName(proj.name);
  };

  const saveRename = (id: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    const exists = projects.some(p => p.id !== id && p.name.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      notify({
        variant: 'warning',
        title: 'Nombre duplicado',
        message: 'Ya existe otro proyecto con ese nombre.',
      });
      return;
    }

    const oldProj = projects.find(p => p.id === id);
    const oldName = oldProj ? oldProj.name : '';

    const updated = projects.map(p => p.id === id ? { ...p, name: trimmed } : p);
    onUpdateProjects(updated);
    setEditingId(null);

    // Propagate rename to current plan tasks
    if (oldName && oldName !== trimmed) {
      const updatedTareas = currentPlan.tareas.map(t => 
        t.proyecto === oldName ? { ...t, proyecto: trimmed } : t
      );
      onUpdatePlan({ ...currentPlan, tareas: updatedTareas });
    }
  };

  const handleDeleteClick = (proj: ProjectCatalogItem) => {
    const usageCount = currentPlan.tareas.filter(t => t.proyecto === proj.name).length;
    if (usageCount > 0) {
      setDeleteConfirmProject(proj);
    } else {
      performDelete(proj.id);
    }
  };

  const performDelete = (id: string) => {
    const updated = projects.filter(p => p.id !== id);
    onUpdateProjects(updated);
    setDeleteConfirmProject(null);
  };

  const moveProject = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= projects.length) return;
    const copy = [...projects];
    const temp = copy[index];
    copy[index] = copy[newIdx];
    copy[newIdx] = temp;
    onUpdateProjects(copy);
  };

  const usageCountFor = (name: string) => {
    return currentPlan.tareas.filter(t => t.proyecto === name).length;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-2xl overflow-hidden border-[1.5px] border-slate-200 dark:border-white/10 flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#13161b] border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Administrador de Proyectos
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-white/[0.06] text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">

          {/* Add Project Form */}
          <form onSubmit={handleAddProject} className="bg-slate-50/80 dark:bg-[#13161b] p-4 rounded-lg border-[1.5px] border-slate-200 dark:border-white/10">
            <label className="label-mono block mb-2">
              Añadir Nuevo Proyecto al Catálogo
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => { setNewProjectName(e.target.value); setErrorMsg(''); }}
                placeholder="Ej. Transformación Digital"
                className="flex-1 px-3.5 py-2 text-sm bg-white dark:bg-[#0f1115] border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Añadir
              </button>
            </div>
            {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1.5 font-medium">{errorMsg}</p>}
          </form>

          {/* Projects List */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="label-mono">
                Catálogo Actual ({projects.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                Al renombrar, se actualizan las tareas del plan actual
              </span>
            </div>

            <div className="border-[1.5px] border-slate-200 dark:border-white/10 rounded-lg divide-y divide-slate-200/80 dark:divide-white/10 overflow-hidden">
              {projects.map((proj, idx) => {
                const count = usageCountFor(proj.name);
                const isEditing = editingId === proj.id;

                return (
                  <div
                    key={proj.id}
                    className="flex items-center justify-between px-4 py-2.5 bg-white dark:bg-[#0f1115]/70 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 mr-4 min-w-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 w-6 text-right shrink-0">
                        {idx + 1}.
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="flex-1 px-2.5 py-1 text-sm bg-slate-50 dark:bg-[#0f1115] border border-blue-500 rounded text-slate-900 dark:text-white focus:outline-none"
                          autoFocus
                          onKeyDown={(e) => { if (e.key === 'Enter') saveRename(proj.id); if (e.key === 'Escape') setEditingId(null); }}
                        />
                      ) : (
                        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                            {proj.name}
                          </span>
                          <span className={`text-xs font-mono tabular-nums shrink-0 ${
                            count > 0 ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-400'
                          }`}>
                            {count} {count === 1 ? 'tarea' : 'tareas'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => saveRename(proj.id)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded transition-colors cursor-pointer"
                            title="Guardar"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded transition-colors cursor-pointer"
                            title="Cancelar"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startRename(proj)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded transition-colors cursor-pointer"
                            title="Renombrar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => moveProject(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            title="Mover arriba"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => moveProject(idx, 'down')}
                            disabled={idx === projects.length - 1}
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded transition-colors disabled:opacity-30 cursor-pointer disabled:cursor-default"
                            title="Mover abajo"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(proj)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded transition-colors ml-0.5 cursor-pointer"
                            title="Eliminar proyecto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50/90 dark:bg-[#13161b] border-t border-slate-200 dark:border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-[#0f1115] dark:hover:bg-white/[0.06] border border-transparent dark:border-white/10 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>

        {/* Delete Confirmation Modal for Projects in use */}
        {deleteConfirmProject && (
          <div className="absolute inset-0 z-60 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1a1d23] rounded-lg p-6 max-w-md w-full border-[1.5px] border-slate-200 dark:border-white/10 shadow-2xl animate-fadeIn space-y-4">
              <div className="flex items-center gap-3 text-amber-500">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">Proyecto en uso</h4>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                El proyecto <strong className="text-blue-600 dark:text-blue-400">"{deleteConfirmProject.name}"</strong> está siendo utilizado por <strong className="font-mono text-slate-900 dark:text-white">{usageCountFor(deleteConfirmProject.name)}</strong> tareas en el plan actual.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Si lo eliminas del catálogo, las tareas conservarán su texto de proyecto pero este dejará de aparecer en las listas de selección.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  onClick={() => setDeleteConfirmProject(null)}
                  className="px-4 py-2 bg-slate-100 dark:bg-[#0f1115] hover:bg-slate-200 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => performDelete(deleteConfirmProject.id)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
                >
                  Sí, eliminar del catálogo
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
