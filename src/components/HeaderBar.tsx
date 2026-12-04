import React from 'react';
import {
  Briefcase, ShieldCheck, Command, Sun, Moon,
  Bell, Lock, Unlock, LogOut, LogIn
} from 'lucide-react';
import { UserAccount } from '../types';

interface HeaderBarProps {
  activeProfile: 'especialista' | 'jefe';
  onSelectProfile: (profile: 'especialista' | 'jefe') => void;
  sharedFolderPath: string;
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
  const isBoss = currentUser?.role === 'jefe';

  return (
    <header className="bg-white/95 dark:bg-[#1a1d23]/95 backdrop-blur-md border-b-[1.5px] border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#e2e8f0] sticky top-0 z-40">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        
        {/* Brand Zone */}
        <div className="flex items-center gap-3 shrink-0">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none" className="shrink-0" aria-hidden="true">
            <rect width="32" height="32" rx="6" className="fill-blue-600 dark:fill-blue-500" />
            <path d="M8 10h16M8 16h16M8 22h8" stroke="white" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <span className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.04em] text-slate-900 dark:text-white whitespace-nowrap">
            PlanTrabajo
          </span>
        </div>

        {/* Profile Switcher Tabs */}
        <div className="flex items-center bg-slate-100 dark:bg-[#0f1115] p-1 rounded border border-slate-200 dark:border-white/10 shrink-0">
          <button
            onClick={() => onSelectProfile('especialista')}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeProfile === 'especialista'
                ? 'bg-blue-600 dark:bg-blue-500 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Perfil</span> Especialista
          </button>

          {isBoss && (
            <button
              onClick={() => onSelectProfile('jefe')}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeProfile === 'jefe'
                  ? 'bg-emerald-600 dark:bg-emerald-500 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Perfil</span> Jefe
              {isBossUnlocked ? (
                <Unlock className={`w-3 h-3 shrink-0 ${activeProfile === 'jefe' ? 'text-emerald-100' : 'text-emerald-500'}`} />
              ) : (
                <Lock className="w-3 h-3 shrink-0 text-amber-500" />
              )}
            </button>
          )}
        </div>

        {/* Right Controls & User Account */}
        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-2 bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 pl-2 pr-1.5 py-1 rounded">
              <div
                className={`w-5 h-5 rounded text-white flex items-center justify-center font-mono font-bold text-[10px] shrink-0 ${
                  isBoss ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-blue-600 dark:bg-blue-500'
                }`}
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden md:flex items-center gap-1.5 max-w-[220px] truncate">
                <span className="label-mono text-slate-800 dark:text-slate-200 truncate">
                  {currentUser.name}
                </span>
                <span className="text-slate-400 dark:text-white/30 text-[10px]">—</span>
                <span className="label-mono text-slate-500 dark:text-slate-400 truncate">
                  {isBoss ? 'Jefatura' : (currentUser.title || 'Especialista')}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Cerrar Sesión"
                aria-label="Cerrar Sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Acceder</span>
            </button>
          )}

          {/* Notifications */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title="Centro de Notificaciones"
            aria-label="Centro de Notificaciones"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-mono font-bold tabular-nums rounded flex items-center justify-center border border-white dark:border-[#1a1d23]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Keyboard Shortcuts */}
          <button
            onClick={onOpenShortcuts}
            className="p-2 rounded border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors hidden sm:flex items-center justify-center cursor-pointer"
            title="Atajos de teclado"
            aria-label="Atajos de teclado"
          >
            <Command className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label="Cambiar tema"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>
        </div>

      </div>
    </header>
  );
};
