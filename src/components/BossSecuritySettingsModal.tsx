import React, { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, Check, X, AlertCircle, Lock, Download, RefreshCw } from 'lucide-react';
import { AccessSecurity } from '../services/accessSecurity';
import { apiFetch } from '../services/apiClient';

interface BossSecuritySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLockSession: () => void;
}

interface TlsPushInfo {
  enabled: boolean;
  httpsActive: boolean;
  primaryIsHttps: boolean;
  httpsPort: number | null;
  caAvailable: boolean;
  lanHosts: string[];
}

export const BossSecuritySettingsModal: React.FC<BossSecuritySettingsModalProps> = ({
  isOpen,
  onClose,
  onLockSession
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [tlsInfo, setTlsInfo] = useState<TlsPushInfo | null>(null);
  const [customHost, setCustomHost] = useState('');
  const [tlsBusy, setTlsBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    void apiFetch('/api/push/config')
      .then(res => res.json())
      .then(data => setTlsInfo(data))
      .catch(() => undefined);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!AccessSecurity.verifyPassword(currentPassword)) {
      setStatusMsg({ type: 'error', text: 'La contraseña actual no es correcta.' });
      return;
    }
    if (newPassword.trim().length < 3) {
      setStatusMsg({ type: 'error', text: 'La nueva contraseña debe tener al menos 3 caracteres.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'error', text: 'La nueva contraseña y su confirmación no coinciden.' });
      return;
    }

    AccessSecurity.setPassword(newPassword);
    setStatusMsg({ type: 'success', text: '¡Contraseña actualizada exitosamente!' });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => {
      setStatusMsg(null);
      onClose();
    }, 1200);
  };

  const handleDownloadCa = async () => {
    try {
      const res = await apiFetch('/api/tls/ca-cert');
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: 'No hay certificado CA disponible para descargar.' });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantrabajo-ca.crt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setStatusMsg({ type: 'error', text: 'No se pudo descargar el certificado CA.' });
    }
  };

  const handleRegenerateCerts = async () => {
    setTlsBusy(true);
    try {
      const hosts = customHost
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);
      const res = await apiFetch('/api/tls/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hosts }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al regenerar certificados.');
      setTlsInfo(prev => prev ? { ...prev, lanHosts: data.lanHosts || prev.lanHosts, caAvailable: Boolean(data.caAvailable) } : prev);
      setCustomHost('');
      setStatusMsg({ type: 'success', text: 'Certificados HTTPS actualizados correctamente.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err instanceof Error ? err.message : 'Error al actualizar certificados.' });
    } finally {
      setTlsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-md overflow-hidden border-[1.5px] border-slate-200 dark:border-white/10 flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#13161b] flex items-center justify-between border-b border-slate-200 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-teal-50 dark:bg-teal-500/10 border border-teal-200/80 dark:border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-400">
              <ShieldCheck className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white tracking-tight">Seguridad de Jefatura</h2>
              <p className="label-mono mt-0.5">Acceso, HTTPS y notificaciones Push</p>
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

        <div className="overflow-y-auto">
          {/* Form */}
          <form onSubmit={handleChangePassword} className="p-6 space-y-4">

            {statusMsg && (
              <div className={`p-3 rounded text-xs flex items-center gap-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
              }`}>
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div>
              <label className="label-mono mb-1.5 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Contraseña Actual
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Ingrese clave actual"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 rounded focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 text-slate-900 dark:text-white transition-colors"
              />
            </div>

            <div>
              <label className="label-mono block mb-1.5">
                Nueva Contraseña
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nueva clave"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 rounded focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 text-slate-900 dark:text-white transition-colors"
              />
            </div>

            <div>
              <label className="label-mono block mb-1.5">
                Confirmar Nueva Contraseña
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita la nueva clave"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 rounded focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 text-slate-900 dark:text-white transition-colors"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onLockSession();
                  onClose();
                }}
                className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-semibold transition-colors cursor-pointer"
              >
                Bloquear sesión ahora
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-100 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded hover:bg-slate-200 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" /> Guardar
                </button>
              </div>
            </div>

          </form>

          {tlsInfo && (
            <div className="px-6 pb-6 pt-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#13161b] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Lock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>HTTPS y Push en Red Local</span>
                </div>
                <span className={`label-mono px-2 py-0.5 rounded border ${
                  tlsInfo.httpsActive
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300'
                    : 'bg-slate-200 border-slate-300 text-slate-600 dark:bg-[#0f1115] dark:border-white/10 dark:text-slate-400'
                }`}>
                  {tlsInfo.httpsActive ? `HTTPS :${tlsInfo.httpsPort}` : 'Solo HTTP'}
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Web Push requiere HTTPS confiable. Instala <span className="font-mono text-slate-700 dark:text-slate-300">plantrabajo-ca.crt</span> como entidad raíz de confianza en los dispositivos de la red local.
              </p>

              {tlsInfo.caAvailable && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customHost}
                      onChange={(e) => setCustomHost(e.target.value)}
                      placeholder="IP o dominio extra (ej. 192.168.1.50)"
                      className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 rounded focus:outline-none focus:ring-2 focus:ring-teal-500/30 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={tlsBusy}
                      onClick={handleRegenerateCerts}
                      className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0f1115] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                      title="Incluir IP o dominio adicional en el certificado HTTPS"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${tlsBusy ? 'animate-spin' : ''}`} />
                      Actualizar
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadCa}
                    className="w-full px-3 py-2 rounded bg-teal-600/10 hover:bg-teal-600/20 text-teal-700 dark:text-teal-300 border border-teal-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Descargar Certificado CA (plantrabajo-ca.crt)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
