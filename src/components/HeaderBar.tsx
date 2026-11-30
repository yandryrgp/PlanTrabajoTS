import React from 'react';
import { 
  Briefcase, ShieldCheck, Folder, Command, Sun, Moon, 
  Bell, Lock, Unlock, LogOut, User as UserIcon, LogIn, Database 
} from 'lucide-react';
import { UserAccount } from '../types';

interface HeaderBarProps {
  activeProfile: 'especialista' | 'jefe';
  onSelectProfile: (profile: 'especialista' | 'jefe') => void;
  sharedFolderPath: string;
  onOpenSharedSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenNotifications: () => void;
  unreadCount: number;
  isBossUnlocked: boolean;
  currentUser: UserAccount | null;
  onOpenAuth: () => void;
  onLogout: () => void;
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
  currentUser,
  onOpenAuth,
  onLogout,
  isDarkMode,
  onToggleDarkMode
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        
        {/* Brand / Logo */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <Briefcase className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold tracking-tight text-white">PlanTrabajo</h1>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                .NET 8
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden lg:block">Gestión & Supervisión de Planes</p>
          </div>
        </div>

        {/* Profile Switcher Tabs (Only show Perfil Jefe if user is Jefe) */}
        <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 shadow-inner shrink-0">
          <button
            onClick={() => onSelectProfile('especialista')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeProfile === 'especialista'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Perfil</span> Especialista
          </button>

          {currentUser?.role === 'jefe' && (
            <button
              onClick={() => onSelectProfile('jefe')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeProfile === 'jefe'
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Perfil</span> Jefe
              {isBossUnlocked ? (
                <Unlock className="w-3 h-3 text-emerald-400 opacity-80" />
              ) : (
                <Lock className="w-3 h-3 text-amber-400 opacity-80" />
              )}
            </button>
          )}
        </div>

        {/* Right Actions & User Profile */}
        <div className="flex items-center gap-2">
          
          {/* User Session Info Badge or Login button */}
          {currentUser ? (
            <div className="flex items-center gap-2 bg-slate-800/90 border border-slate-700/80 pl-2.5 pr-1.5 py-1 rounded-xl shadow-xs">
              <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                {currentUser.name.charAt(0)}
              </div>
              <div className="hidden md:block text-left leading-tight max-w-[130px] lg:max-w-[170px] truncate">
                <span className="text-xs font-bold text-white block truncate">{currentUser.name}</span>
                <span className="text-[10px] text-slate-400 capitalize block truncate">
                  {currentUser.role === 'jefe' ? '👑 Jefatura' : `💼 ${currentUser.title || 'Especialista'}`}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700/60 transition-colors ml-1"
                title="Cerrar Sesión / Cambiar de Usuario"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors shadow-sm shadow-indigo-600/30"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Acceder</span>
            </button>
          )}

          {/* Notifications button */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Centro de Notificaciones"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-slate-900 animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* SQLite Database indicator */}
          <button
            onClick={onOpenSharedSettings}
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 transition-colors"
            title="Base de datos SQLite: plantrabajo.db (Haga clic para ver tablas y descargar .db)"
          >
            <Database className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="font-mono text-[11px]">plantrabajo.db</span>
          </button>

          {/* Shortcuts Help */}
          <button
            onClick={onOpenShortcuts}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors hidden sm:block"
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
