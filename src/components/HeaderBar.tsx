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
    <header className="bg-white/95 dark:bg-[#0E1420]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90 text-slate-900 dark:text-slate-100 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        
        {/* Brand Zone */}
        <div className="flex items-center gap-2.5 shrink-0">
          <svg viewBox="0 0 32 32" fill="none" className="w-7 h-7 shrink-0" aria-hidden="true">
            <rect width="32" height="32" rx="8" className="fill-blue-600" />
            <rect x="7" y="8" width="10" height="4" rx="1.5" className="fill-white" />
            <rect x="7" y="14" width="18" height="4" rx="1.5" className="fill-teal-300" />
            <rect x="7" y="20" width="13" height="4" rx="1.5" className="fill-white/85" />
          </svg>
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            PlanTrabajo
          </span>
        </div>

        {/* Profile Switcher Tabs */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/70 shrink-0">
          <button
            onClick={() => onSelectProfile('especialista')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeProfile === 'especialista'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Perfil</span> Especialista
          </button>

          {isBoss && (
            <button
              onClick={() => onSelectProfile('jefe')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeProfile === 'jefe'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Perfil</span> Jefe
              {isBossUnlocked ? (
                <Unlock className={`w-3 h-3 shrink-0 ${activeProfile === 'jefe' ? 'text-teal-100' : 'text-emerald-500'}`} />
              ) : (
                <Lock className="w-3 h-3 shrink-0 text-amber-500" />
              )}
            </button>
          )}
        </div>

        {/* Right Controls & User Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 pl-2 pr-1 py-1 rounded-xl">
              <div
                className={`w-6 h-6 rounded-lg text-white flex items-center justify-center font-bold text-[11px] shrink-0 ${
                  isBoss ? 'bg-teal-600' : 'bg-blue-600'
                }`}
              >
                {currentUser.name.charAt(0).toUpperCase()}
              </div>
              <div className="hidden md:block text-left leading-tight max-w-[140px] lg:max-w-[180px] truncate">
                <span className="text-xs font-semibold text-slate-900 dark:text-white block truncate">
                  {currentUser.name}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                  {isBoss ? 'Jefatura' : (currentUser.title || 'Especialista')}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
                title="Cerrar Sesión"
                aria-label="Cerrar Sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Acceder</span>
            </button>
          )}

          {/* Notifications */}
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title="Centro de Notificaciones"
            aria-label="Centro de Notificaciones"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-bold tabular-nums rounded-full flex items-center justify-center border-2 border-white dark:border-[#0E1420]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Keyboard Shortcuts */}
          <button
            onClick={onOpenShortcuts}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors hidden sm:flex items-center justify-center cursor-pointer"
            title="Atajos de teclado"
            aria-label="Atajos de teclado"
          >
            <Command className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={onToggleDarkMode}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label="Cambiar tema"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-blue-600" />}
          </button>
        </div>

      </div>
    </header>
  );
};
