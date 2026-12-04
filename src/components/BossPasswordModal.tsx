import React, { useState } from 'react';
import { Lock, KeyRound, ShieldAlert, Check, X, Eye, EyeOff } from 'lucide-react';
import { AccessSecurity } from '../services/accessSecurity';

interface BossPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BossPasswordModal: React.FC<BossPasswordModalProps> = ({
  isOpen,
  onClose,
  onSuccess
}) => {
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (AccessSecurity.verifyPassword(password)) {
      setErrorMsg('');
      setPassword('');
      onSuccess();
    } else {
      setErrorMsg('Contraseña incorrecta. Verifique la clave de acceso de Jefatura.');
    }
  };

  const isDefault = AccessSecurity.isDefaultPassword();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-md overflow-hidden border-[1.5px] border-slate-200 dark:border-white/10 flex flex-col">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#13161b] flex items-center justify-between border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-teal-50 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <Lock className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white tracking-tight">Acceso a Jefatura</h2>
              <p className="label-mono mt-0.5">Validación de seguridad requerida</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            El perfil de <strong className="text-slate-900 dark:text-white">Jefe / Supervisor</strong> contiene facultades de supervisión, aprobación de planes, directivas y eliminación de registros. Ingrese su contraseña de autorización.
          </div>

          <div>
            <label className="label-mono mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Contraseña de Jefatura
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErrorMsg(''); }}
                placeholder="Introduzca la contraseña"
                className="w-full px-3.5 py-2.5 pr-10 text-sm bg-slate-50 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 rounded focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 text-slate-900 dark:text-white font-mono transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 rounded text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isDefault && (
            <div className="p-2.5 bg-teal-50/70 dark:bg-teal-500/10 rounded border border-teal-200/80 dark:border-teal-500/30 text-[11px] text-teal-800 dark:text-teal-300 flex items-center justify-between">
              <span>Clave inicial predeterminada: <strong className="font-mono bg-teal-100 dark:bg-teal-900/60 px-1.5 py-0.5 rounded">jefe</strong></span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-[#0f1115] hover:bg-slate-200 dark:hover:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" /> Validar y Entrar
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
