import React, { useState } from 'react';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { AuthService } from '../services/authService';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onSuccess: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onSuccess }) => {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirmation) return setError('Las contraseñas no coinciden.');
    setSaving(true);
    const result = await AuthService.changePassword(password);
    setSaving(false);
    if (result.error) return setError(result.error);
    onSuccess();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fadeIn">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-lg border-[1.5px] border-slate-200 dark:border-white/10 bg-white dark:bg-[#1a1d23] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#13161b] flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Cambiar contraseña inicial
            </h2>
            <p className="label-mono mt-0.5">
              Actualización obligatoria de seguridad
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Por seguridad, debe sustituir la contraseña inicial <strong className="font-mono text-slate-900 dark:text-white">jefe</strong> antes de utilizar el sistema.
          </p>

          {error && (
            <div role="alert" className="rounded bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <label className="block">
            <span className="label-mono block">Nueva contraseña</span>
            <input
              autoFocus
              type="password"
              minLength={8}
              required
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#0f1115] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </label>

          <label className="block">
            <span className="label-mono block">Confirmar contraseña</span>
            <input
              type="password"
              minLength={8}
              required
              placeholder="Repita la contraseña"
              value={confirmation}
              onChange={event => setConfirmation(event.target.value)}
              className="mt-1.5 w-full rounded border border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#0f1115] px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </label>

          <button
            disabled={saving}
            type="submit"
            className="w-full rounded bg-teal-600 hover:bg-teal-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Guardando...' : 'Guardar nueva contraseña'}
          </button>
        </div>
      </form>
    </div>
  );
};
