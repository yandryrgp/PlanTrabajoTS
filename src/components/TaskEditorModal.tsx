import React, { useState, useEffect } from 'react';
import { X, Check, FileText, Sparkles, Clock, Layers, User, Briefcase } from 'lucide-react';
import { TareaItem, ProjectCatalogItem } from '../types';

interface TaskEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: Omit<TareaItem, 'id' | 'no'>) => void;
  editingTask: TareaItem | null;
  projects: ProjectCatalogItem[];
  defaultEspecialista: string;
}

export const TaskEditorModal: React.FC<TaskEditorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTask,
  projects,
  defaultEspecialista
}) => {
  const [proyecto, setProyecto] = useState('');
  const [tarea, setTarea] = useState('');
  const [dia, setDia] = useState('1');
  const [dependencia, setDependencia] = useState('Ninguna');
  const [especialista, setEspecialista] = useState(defaultEspecialista);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (editingTask) {
      setProyecto(editingTask.proyecto);
      setTarea(editingTask.tarea);
      setDia(editingTask.dia);
      setDependencia(editingTask.dependencia || 'Ninguna');
      setEspecialista(editingTask.especialista || defaultEspecialista);
    } else {
      setProyecto(projects[0]?.name || 'Tareas Internas');
      setTarea('');
      setDia('1');
      setDependencia('Ninguna');
      setEspecialista(defaultEspecialista);
    }
    setErrorMsg('');
  }, [editingTask, isOpen, projects, defaultEspecialista]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proyecto.trim() || !tarea.trim()) {
      setErrorMsg('Debe completar el proyecto y la descripción de la tarea.');
      return;
    }
    if (!dia.trim()) {
      setErrorMsg('La duración en días es obligatoria.');
      return;
    }

    onSave({
      especialista: especialista.trim() || defaultEspecialista,
      proyecto: proyecto.trim(),
      tarea: tarea.trim(),
      dia: dia.trim(),
      dependencia: dependencia.trim() || 'Ninguna'
    });
    onClose();
  };

  const setPresetDuration = (val: string) => {
    setDia(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/80 dark:bg-[#0E1420] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {editingTask ? 'Editar Tarea' : 'Nueva Tarea'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 border-l-4 border-l-rose-600 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Especialista Responsable
            </label>
            <input
              type="text"
              value={especialista}
              onChange={(e) => setEspecialista(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white"
              placeholder="Nombre del especialista"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Proyecto Asociado
            </label>
            <select
              value={proyecto}
              onChange={(e) => setProyecto(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white"
            >
              {projects.map(p => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
              {!projects.some(p => p.name === proyecto) && proyecto && (
                <option value={proyecto}>{proyecto}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Descripción de la Tarea / Actividad
            </label>
            <textarea
              rows={3}
              value={tarea}
              onChange={(e) => setTarea(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white resize-none"
              placeholder="Describa detalladamente la actividad a realizar..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Duración (días)
              </label>
              <input
                type="text"
                value={dia}
                onChange={(e) => setDia(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white"
                placeholder="Ej. 1, 0.5, 1/2, 1 1/2"
              />
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {['1/2', '1', '1 1/2', '2', '3'].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPresetDuration(preset)}
                    className={`px-2 py-0.5 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                      dia === preset
                        ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/60 dark:border-blue-700 dark:text-blue-300'
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> Dependencia
              </label>
              <input
                type="text"
                value={dependencia}
                onChange={(e) => setDependencia(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25 text-slate-900 dark:text-white"
                placeholder="Ej. Tarea 1 o Ninguna"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800 mt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" /> {editingTask ? 'Guardar Cambios' : 'Añadir Tarea'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
