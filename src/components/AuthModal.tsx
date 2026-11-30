import React, { useState } from 'react';
import {
  User, Lock, ShieldCheck, Briefcase, Eye, EyeOff,
  ArrowRight, Check, AlertCircle, Building2, CalendarCheck2,
  Send, Sun, Moon, X
} from 'lucide-react';
import { UserAccount, UserRole } from '../types';
import { AuthService } from '../services/authService';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess: (user: UserAccount) => void;
  initialRole?: UserRole;
  isMandatory?: boolean;
  initialTab?: 'login' | 'register';
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

const BrandMark = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-8 h-8 shrink-0" aria-hidden="true">
    <rect width="32" height="32" rx="8" className="fill-blue-600" />
    <rect x="7" y="8" width="10" height="4" rx="1.5" className="fill-white" />
    <rect x="7" y="14" width="18" height="4" rx="1.5" className="fill-teal-300" />
    <rect x="7" y="20" width="13" height="4" rx="1.5" className="fill-white/85" />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialRole = 'especialista',
  isMandatory = false,
  initialTab = 'login',
  isDarkMode,
  onToggleDarkMode
}) => {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [role, setRole] = useState<UserRole>(initialRole);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regTitle, setRegTitle] = useState('');
  const [regDepartment, setRegDepartment] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMsg('Por favor complete su usuario y contraseña.');
      return;
    }

    const res = await AuthService.login(loginEmail, loginPassword);
    if (res.user) {
      setErrorMsg('');
      onSuccess(res.user);
    } else {
      setErrorMsg(res.error || 'Credenciales incorrectas.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regUsername.trim() || (role === 'especialista' && !regPassword.trim())) {
      setErrorMsg('Debe completar el nombre de usuario y la contraseña.');
      return;
    }

    const res = await AuthService.register({
      name: regName,
      username: regUsername,
      password: role === 'jefe' ? 'jefe' : regPassword,
      role,
      title: regTitle || (role === 'especialista' ? 'Especialista' : 'Director'),
      department: regDepartment || 'Área Operativa'
    });

    if (res.user) {
      setErrorMsg('');
      onSuccess(res.user);
    } else {
      setErrorMsg(res.error || 'Error al crear la cuenta.');
    }
  };

  const isBossSelected = role === 'jefe';
  const focusRingClass = isBossSelected
    ? 'focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25'
    : 'focus:border-blue-600 focus:ring-2 focus:ring-blue-500/25';

  const formContent = (
    <div className="space-y-5">
      {/* Segmented Auth Mode */}
      <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/70">
        <button
          type="button"
          onClick={() => { setTab('login'); setErrorMsg(''); }}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'login'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200/70 dark:border-slate-700'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Iniciar Sesión
        </button>
        <button
          type="button"
          onClick={() => { setTab('register'); setRole(initialRole); setErrorMsg(''); }}
          className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'register'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200/70 dark:border-slate-700'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Crear Cuenta
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/70 border-l-4 border-l-rose-600 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-medium flex items-center gap-2.5 animate-fadeIn"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Role Selector */}
      <div>
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Perfil de Acceso
        </span>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setRole('especialista')}
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              role === 'especialista'
                ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600/40'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Briefcase className="w-4 h-4 shrink-0" />
            <span>Especialista</span>
          </button>

          <button
            type="button"
            onClick={() => setRole('jefe')}
            className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
              role === 'jefe'
                ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 ring-1 ring-teal-600/40'
                : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Jefe / Supervisor</span>
          </button>
        </div>
      </div>

      {/* TAB 1: LOGIN */}
      {tab === 'login' && (
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Usuario o nombre completo
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                placeholder="Ej. daniel.h o Ing. Daniel Hernández"
                value={loginEmail}
                onChange={(e) => { setLoginEmail(e.target.value); setErrorMsg(''); }}
                className={`w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors ${focusRingClass}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => { setLoginPassword(e.target.value); setErrorMsg(''); }}
                className={`w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors font-mono ${focusRingClass}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className={`w-full py-2.5 px-4 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer ${
              isBossSelected
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <span>Acceder a PlanTrabajo</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* TAB 2: REGISTER */}
      {tab === 'register' && (
        <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
          {role === 'jefe' && (
            <div className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 border-l-4 border-l-amber-500 rounded-xl p-3 leading-relaxed">
              La cuenta Jefe se creará con la contraseña inicial <strong className="font-mono">jefe</strong> y deberá cambiarla en su primer acceso. Disponible únicamente si aún no existe un Jefe registrado.
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nombre Completo y Título
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Ing. Daniel Hernández"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              className={`w-full px-3.5 py-2 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none ${focusRingClass}`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nombre de Usuario
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9._-]+"
                placeholder="Ej. daniel.h"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                className={`w-full px-3.5 py-2 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none font-mono ${focusRingClass}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required={role === 'especialista'}
                minLength={role === 'especialista' ? 8 : undefined}
                placeholder={role === 'jefe' ? 'Inicial: jefe' : 'Mínimo 8 caracteres'}
                value={role === 'jefe' ? 'jefe' : regPassword}
                disabled={role === 'jefe'}
                onChange={(e) => setRegPassword(e.target.value)}
                className={`w-full px-3.5 py-2 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none font-mono disabled:opacity-60 ${focusRingClass}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cargo Funcional
              </label>
              <input
                type="text"
                placeholder={role === 'jefe' ? 'Director' : 'Ej. Especialista Senior'}
                value={regTitle}
                onChange={(e) => setRegTitle(e.target.value)}
                className={`w-full px-3.5 py-2 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none ${focusRingClass}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Departamento
              </label>
              <div className="relative">
                <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Ej. Operaciones"
                  value={regDepartment}
                  onChange={(e) => setRegDepartment(e.target.value)}
                  className={`w-full pl-8.5 pr-3 py-2 text-sm bg-slate-50/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none ${focusRingClass}`}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={`w-full py-2.5 px-4 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer ${
              isBossSelected
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>Crear Cuenta y Comenzar</span>
          </button>
        </form>
      )}
    </div>
  );

  // Full-screen architectural split entry when authentication is mandatory
  if (isMandatory) {
    return (
      <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-10 relative">
        {/* Top utility header */}
        <div className="max-w-4xl w-full mx-auto flex items-center justify-between pb-4">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              PlanTrabajo
            </span>
          </div>

          {onToggleDarkMode && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Cambiar tema"
              aria-label="Cambiar tema"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-blue-600" />}
            </button>
          )}
        </div>

        {/* Centered 2-column entry surface */}
        <div className="max-w-4xl w-full mx-auto my-auto bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-fadeIn">
          {/* Left Editorial Summary */}
          <div className="md:col-span-5 bg-[#0F172A] dark:bg-[#0D131F] text-white p-7 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2.5">
                <BrandMark />
                <span className="font-display text-lg font-bold tracking-tight">PlanTrabajo</span>
              </div>

              <div className="space-y-2.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-white leading-snug">
                  Planificación y supervisión operativa
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Espacio unificado para la confección mensual de planes de trabajo y su revisión oficial por la Jefatura.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-800/90 space-y-3.5">
                <div className="flex items-start gap-3">
                  <CalendarCheck2 className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-white">Planes por proyectos y días</p>
                    <p className="text-[11px] text-slate-400">Organiza actividades, dependencias y duración estimada.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Send className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-white">Envío versionado a Jefatura</p>
                    <p className="text-[11px] text-slate-400">Tus borradores permanecen privados hasta remitirlos.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-white">Auditoría y retroalimentación</p>
                    <p className="text-[11px] text-slate-400">Aprobación, observaciones y analítica gerencial en tiempo real.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-800/90 text-[11px] text-slate-400">
              Gestión corporativa · Acceso por roles
            </div>
          </div>

          {/* Right Form Surface */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <div className="mb-5">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {tab === 'login' ? 'Bienvenido de nuevo' : 'Registro de usuario'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {tab === 'login'
                  ? 'Ingresa tus credenciales para acceder a tu área de trabajo.'
                  : 'Crea tu perfil de Especialista o configura la cuenta de Jefatura.'}
              </p>
            </div>
            {formContent}
          </div>
        </div>

        <div className="max-w-4xl w-full mx-auto pt-4 text-center text-[11px] text-slate-400 dark:text-slate-500">
          PlanTrabajo · Sistema de Gestión de Planes Mensuales
        </div>
      </div>
    );
  }

  // Modal variant when switching accounts inside an active session
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-[#0E1420]">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Cambiar o Registrar Cuenta
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tab === 'login' ? 'Inicie sesión con otra cuenta' : 'Cree una nueva cuenta de acceso'}
              </p>
            </div>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto">
          {formContent}
        </div>
      </div>
    </div>
  );
};
