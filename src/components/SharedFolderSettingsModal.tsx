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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-md overflow-hidden border-[1.5px] border-slate-200 dark:border-white/10 flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#13161b] border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Folder className="w-4 h-4" />
            </div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Carpeta Compartida</h2>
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
        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3 bg-blue-50/60 dark:bg-blue-500/10 rounded border border-blue-200 dark:border-blue-500/30 text-xs text-blue-800 dark:text-blue-300">
            <HardDrive className="w-5 h-5 shrink-0 text-blue-600 dark:text-blue-400" />
            <p>
              La carpeta compartida permite el intercambio automático de planes entre los perfiles de Especialista y Jefe.
            </p>
          </div>

          <div>
            <label className="label-mono block mb-1.5">
              Ruta de la Carpeta Compartida (Red / Local)
            </label>
            <input
              type="text"
              value={folderPath}
              onChange={(e) => setFolderPath(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0f1115] border border-slate-300 dark:border-white/10 rounded focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono text-slate-800 dark:text-slate-100"
              placeholder="Ej. C:\SharedPlans\PlanTrabajo o \\Servidor\Planes"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-medium pt-1">
            <ShieldCheck className="w-4 h-4" /> Permisos de Lectura, Escritura y Eliminación activos.
          </div>

          {successMsg && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded text-xs font-semibold text-center animate-fadeIn">
              ¡Ruta actualizada correctamente!
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-[#0f1115] hover:bg-slate-200 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" /> Guardar Ruta
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
