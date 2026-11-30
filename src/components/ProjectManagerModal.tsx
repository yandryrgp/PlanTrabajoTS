import React, { useState } from 'react';
import { X, Plus, Edit2, Trash2, ArrowUp, ArrowDown, Check, AlertTriangle, FolderKanban } from 'lucide-react';
import { ProjectCatalogItem, PlanTrabajo } from '../types';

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
      alert('Ya existe otro proyecto con ese nombre.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FolderKanban className="w-6 h-6 text-indigo-400" />
            <h2 className="text-lg font-semibold">Administrador de Proyectos</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* Add Project Form */}
          <form onSubmit={handleAddProject} className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Añadir Nuevo Proyecto al Catálogo
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => { setNewProjectName(e.target.value); setErrorMsg(''); }}
                placeholder="Ej. Transformación Digital"
                className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg flex items-center gap-2 transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" /> Añadir
              </button>
            </div>
            {errorMsg && <p className="text-xs text-rose-500 mt-1.5">{errorMsg}</p>}
          </form>

          {/* Projects List */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 flex items-center justify-between">
              <span>Catálogo Actual de Proyectos ({projects.length})</span>
              <span className="text-xs font-normal text-slate-500">Al renombrar, se actualizan las tareas del plan actual.</span>
            </h3>

            <div className="space-y-2">
              {projects.map((proj, idx) => {
                const count = usageCountFor(proj.name);
                const isEditing = editingId === proj.id;

                return (
                  <div 
                    key={proj.id}
                    className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xs hover:border-slate-300 dark:hover:border-slate-600 transition-all"
                  >
                    <div className="flex items-center gap-3 flex-1 mr-4">
                      <span className="text-xs font-mono text-slate-400 w-6 text-right">#{idx + 1}</span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          className="flex-1 px-2.5 py-1 text-sm bg-slate-100 dark:bg-slate-900 border border-indigo-500 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none"
                          autoFocus
                          onKeyDown={(e) => { if (e.key === 'Enter') saveRename(proj.id); if (e.key === 'Escape') setEditingId(null); }}
                        />
                      ) : (
                        <div className="flex-1 flex items-center justify-between">
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{proj.name}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${count > 0 ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400'}`}>
                            {count} {count === 1 ? 'tarea' : 'tareas'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => saveRename(proj.id)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-md transition-colors"
                            title="Guardar"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                            title="Cancelar"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startRename(proj)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                            title="Renombrar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => moveProject(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors disabled:opacity-30"
                            title="Mover arriba"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => moveProject(idx, 'down')}
                            disabled={idx === projects.length - 1}
                            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors disabled:opacity-30"
                            title="Mover abajo"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteClick(proj)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors ml-1"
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
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
          >
            Cerrar
          </button>
        </div>

        {/* Delete Confirmation Modal for Projects in use */}
        {deleteConfirmProject && (
          <div className="absolute inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl animate-fadeIn space-y-4">
              <div className="flex items-center gap-3 text-amber-500">
                <AlertTriangle className="w-7 h-7 shrink-0" />
                <h4 className="text-base font-bold text-slate-900 dark:text-white">Proyecto en uso</h4>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                El proyecto <strong className="text-indigo-600 dark:text-indigo-400">"{deleteConfirmProject.name}"</strong> está siendo utilizado por <strong className="text-slate-900 dark:text-white">{usageCountFor(deleteConfirmProject.name)}</strong> tareas en el plan actual.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Si lo eliminas del catálogo, las tareas conservarán su texto de proyecto pero este dejará de aparecer en las listas de selección.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setDeleteConfirmProject(null)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => performDelete(deleteConfirmProject.id)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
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
