import React, { useState } from 'react';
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Cambiar contraseña inicial</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Por seguridad, debe sustituir la contraseña inicial <strong>jefe</strong> antes de utilizar el sistema.</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-950/40 p-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          Nueva contraseña
          <input autoFocus type="password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
          Confirmar contraseña
          <input type="password" minLength={8} required value={confirmation} onChange={event => setConfirmation(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
        </label>
        <button disabled={saving} type="submit" className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {saving ? 'Guardando...' : 'Guardar nueva contraseña'}
        </button>
      </form>
    </div>
  );
};
