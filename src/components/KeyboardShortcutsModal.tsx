import React from 'react';
import { X, Command } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Ctrl + S', desc: 'Guardar plan actual en archivo JSON' },
    { key: 'Ctrl + O', desc: 'Abrir un plan de trabajo desde archivo JSON' },
    { key: 'Ctrl + N', desc: 'Crear un plan de trabajo nuevo' },
    { key: 'Ctrl + P', desc: 'Exportar el plan actual a PDF' },
    { key: 'Ctrl + Z', desc: 'Deshacer la última modificación en tareas (hasta 20 estados)' },
    { key: 'Delete', desc: 'Eliminar la tarea seleccionada (cuando el foco está en la tabla)' },
    { key: 'Esc', desc: 'Cerrar paneles o modales abiertos' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/80 dark:bg-[#0E1420] flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/70 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Command className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white tracking-tight">Atajos de Teclado</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Productividad rápida en Especialista</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Utilice estos atajos rápidos para agilizar la elaboración y gestión de su plan de trabajo en el perfil Especialista.
          </p>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-900/40">
            {shortcuts.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">{item.desc}</span>
                <kbd className="px-2.5 py-1 text-xs font-mono font-semibold bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xs shrink-0">
                  {item.key}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50/60 dark:bg-[#0E1420]/70 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-xs"
          >
            Entendido
          </button>
        </div>

      </div>
    </div>
  );
};
