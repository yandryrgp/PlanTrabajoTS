import React, { useState, useEffect } from 'react';
import { Database, Download, ShieldCheck, CheckCircle2, HardDrive } from 'lucide-react';
import { sqliteService } from '../services/sqliteService';

interface SqliteDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SqliteDatabaseModal: React.FC<SqliteDatabaseModalProps> = ({
  isOpen,
  onClose
}) => {
  const [stats, setStats] = useState({
    dbPath: 'data/plantrabajo.db',
    totalPlans: 0,
    sentPlans: 0,
    totalTasks: 0,
    totalUsers: 0,
    dbSizeBytes: 0
  });
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStats(sqliteService.getDatabaseStats());
      sqliteService.fetchDatabaseStats().then(setStats).catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadDb = async () => {
    try {
      const res = await fetch('/api/db/download');
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `plantrabajo_${new Date().toISOString().slice(0, 10)}.db`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch {
      alert('No se pudo descargar el archivo desde el servidor. Verifique que server.ts esté ejecutándose.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Base de Datos SQLite (plantrabajo.db)</h2>
              <p className="text-xs text-slate-400">Almacenamiento físico en disco del servidor</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          
          {/* Physical Path */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
              <HardDrive className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Ubicación física del archivo SQLite:</span>
            </div>
            <p className="font-mono text-[11px] bg-white dark:bg-slate-950 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-indigo-600 dark:text-indigo-400 break-all">
              {stats.dbPath}
            </p>
          </div>

          {/* Privacy Note */}
          <div className="p-3.5 bg-indigo-50/80 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-900/60 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-indigo-700 dark:text-indigo-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Aislamiento y Privacidad de Planes</span>
            </div>
            <p className="leading-relaxed">
              Los planes en preparación se guardan como borradores privados (<code className="font-mono text-indigo-600 dark:text-indigo-300">is_sent_to_boss = 0</code>). <strong>El Jefe únicamente puede visualizar y auditar los planes una vez que el especialista pulsa "Enviar al Jefe"</strong> (<code className="font-mono text-indigo-600 dark:text-indigo-300">is_sent_to_boss = 1</code>).
            </p>
          </div>

          {/* Database Metrics Grid */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Estado de Tablas en SQLite
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-slate-400 block text-[11px]">Planes en Base de Datos</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalPlans}</span>
                <span className="text-[10px] text-slate-500 block">({stats.sentPlans} enviados al Jefe)</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-slate-400 block text-[11px]">Tareas Registradas</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalTasks}</span>
                <span className="text-[10px] text-slate-500 block">En tabla `tasks`</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-slate-400 block text-[11px]">Usuarios y Cuentas</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalUsers}</span>
                <span className="text-[10px] text-slate-500 block">En tabla `users`</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-slate-400 block text-[11px]">Tamaño de BD</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">
                  {(stats.dbSizeBytes / 1024).toFixed(1)} KB
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold block">Activo & Sincronizado</span>
              </div>
            </div>
          </div>

          {downloadSuccess && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>¡Archivo SQLite (.db) exportado exitosamente!</span>
            </div>
          )}

          {/* Action Export Button */}
          <div className="pt-2">
            <button
              onClick={handleDownloadDb}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/30"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Copia de plantrabajo.db</span>
            </button>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
