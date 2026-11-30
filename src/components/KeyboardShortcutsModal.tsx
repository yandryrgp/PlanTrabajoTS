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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Command className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold">Atajos de Teclado</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Utilice estos atajos rápidos para agilizar la elaboración y gestión de su plan de trabajo en el perfil Especialista.
          </p>

          <div className="space-y-2">
            {shortcuts.map((item, idx) => (
              <div 
                key={idx}
                className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                <span className="text-sm text-slate-700 dark:text-slate-300">{item.desc}</span>
                <kbd className="px-2.5 py-1 text-xs font-mono font-semibold bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 border border-slate-300 dark:border-slate-700 rounded-lg shadow-xs">
                  {item.key}
                </kbd>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-sm font-medium rounded-xl transition-colors shadow-sm"
          >
            Entendido
          </button>
        </div>

      </div>
    </div>
  );
};
