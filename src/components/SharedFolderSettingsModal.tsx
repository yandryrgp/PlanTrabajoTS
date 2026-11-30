import React, { useState } from 'react';
import { X, Folder, Check, ShieldCheck, HardDrive } from 'lucide-react';
import { SharedStorage } from '../services/sharedStorage';

interface SharedFolderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPathUpdated: (newPath: string) => void;
}

export const SharedFolderSettingsModal: React.FC<SharedFolderSettingsModalProps> = ({
  isOpen,
  onClose,
  onPathUpdated
}) => {
  const [folderPath, setFolderPath] = useState(SharedStorage.getSharedFolderPath());
  const [successMsg, setSuccessMsg] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = folderPath.trim();
    if (!trimmed) return;
    SharedStorage.saveSharedFolderPath(trimmed);
    onPathUpdated(trimmed);
    setSuccessMsg(true);
    setTimeout(() => {
      setSuccessMsg(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Folder className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold">Carpeta Compartida</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-950/50 rounded-xl border border-indigo-100 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-300">
            <HardDrive className="w-6 h-6 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <p>
              La carpeta compartida permite el intercambio automático de planes JSON entre los perfiles de Especialista y Jefe.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Ruta de la Carpeta Compartida (Red / Local)
            </label>
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-slate-800 dark:text-slate-100"
              placeholder="Ej. C:\SharedPlans\PlanTrabajo o \\Servidor\Planes"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-1">
            <ShieldCheck className="w-4 h-4" /> Permisos de Lectura, Escritura y Eliminación activos.
          </div>

          {successMsg && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold text-center animate-fadeIn">
              ¡Ruta actualizada correctamente!
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl flex items-center gap-2 transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" /> Guardar Ruta
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
