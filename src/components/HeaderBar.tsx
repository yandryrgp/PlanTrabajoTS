import React from 'react';
import { Briefcase, ShieldCheck, Folder, Command, Sun, Moon, Bell, Lock, Unlock } from 'lucide-react';

interface HeaderBarProps {
  activeProfile: 'especialista' | 'jefe';
  onSelectProfile: (profile: 'especialista' | 'jefe') => void;
  sharedFolderPath: string;
  onOpenSharedSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenNotifications: () => void;
  unreadCount: number;
  isBossUnlocked: boolean;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeProfile,
  onSelectProfile,
  sharedFolderPath,
  onOpenSharedSettings,
  onOpenShortcuts,
  onOpenNotifications,
  unreadCount,
  isBossUnlocked,
  isDarkMode,
  onToggleDarkMode
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Briefcase className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">PlanTrabajo</h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                v1.0 .NET 8 WPF
              </span>
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">Gestión, Envío y Supervisión de Planes de Trabajo</p>
          </div>
        </div>

        {/* Profile Switcher Tabs */}
        <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 shadow-inner">
          <button
            onClick={() => onSelectProfile('especialista')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeProfile === 'especialista'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Perfil Especialista</span>
          </button>
          <button
            onClick={() => onSelectProfile('jefe')}
            className={`px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
              activeProfile === 'jefe'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Perfil Jefe</span>
            {isBossUnlocked ? (
              <Unlock className="w-3 h-3 text-emerald-400 opacity-80" />
            ) : (
              <Lock className="w-3 h-3 text-amber-400 opacity-80" />
            )}
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          
          {/* Notifications button */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Centro de Notificaciones"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-slate-900 animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Shared folder indicator */}
          <button
            onClick={onOpenSharedSettings}
            className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 transition-colors max-w-[200px] truncate"
            title={`Carpeta compartida: ${sharedFolderPath}`}
          >
            <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate font-mono">{sharedFolderPath}</span>
          </button>

          {/* Shortcuts Help */}
          <button
            onClick={onOpenShortcuts}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            title="Atajos de teclado"
          >
            <Command className="w-4 h-4" />
          </button>

          {/* Dark Mode toggle */}
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
            title="Cambiar tema"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-300" />}
          </button>

        </div>

      </div>
    </header>
  );
};
