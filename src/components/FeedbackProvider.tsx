import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';
export type ConfirmVariant = 'danger' | 'warning' | 'info';

export interface NotifyOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

interface ToastItem {
  id: string;
  title: string;
  message: string;
  variant: ToastVariant;
  durationMs: number;
}

interface PendingConfirm {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

interface FeedbackContextValue {
  notify: (input: NotifyOptions | string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const DEFAULT_TITLES: Record<ToastVariant, string> = {
  success: 'Operación completada',
  error: 'Error',
  warning: 'Atención',
  info: 'Información',
};

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmQueue, setConfirmQueue] = useState<PendingConfirm[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const scheduleToastDismiss = useCallback((id: string, durationMs: number) => {
    if (durationMs <= 0) return;
    const existing = timersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timer = window.setTimeout(() => {
      dismissToast(id);
    }, durationMs);
    timersRef.current.set(id, timer);
  }, [dismissToast]);

  const pauseToastTimer = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const notify = useCallback((input: NotifyOptions | string) => {
    const normalized: NotifyOptions = typeof input === 'string'
      ? { message: input, variant: 'info' }
      : input;

    const variant: ToastVariant = normalized.variant || 'info';
    const durationMs = normalized.durationMs ?? (variant === 'error' ? 6500 : 4500);
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const toast: ToastItem = {
      id,
      title: normalized.title || DEFAULT_TITLES[variant],
      message: normalized.message,
      variant,
      durationMs,
    };

    setToasts((prev) => {
      const next = [...prev, toast];
      if (next.length > 4) {
        const dropped = next[0];
        const droppedTimer = timersRef.current.get(dropped.id);
        if (droppedTimer !== undefined) {
          window.clearTimeout(droppedTimer);
          timersRef.current.delete(dropped.id);
        }
        return next.slice(next.length - 4);
      }
      return next;
    });

    scheduleToastDismiss(id, durationMs);
  }, [scheduleToastDismiss]);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmQueue((prev) => [...prev, { options, resolve }]);
    });
  }, []);

  const activeConfirm = confirmQueue[0] || null;

  const resolveActiveConfirm = useCallback((confirmed: boolean) => {
    setConfirmQueue((prev) => {
      if (prev.length === 0) return prev;
      const [current, ...rest] = prev;
      current.resolve(confirmed);
      return rest;
    });
  }, []);

  // Listen for global SQLite persistence errors and surface them as custom toasts
  useEffect(() => {
    const handlePersistenceError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) {
        notify({
          variant: 'error',
          title: 'Error de sincronización',
          message: detail,
        });
      }
    };
    window.addEventListener('plantrabajo:persistence-error', handlePersistenceError);
    return () => {
      window.removeEventListener('plantrabajo:persistence-error', handlePersistenceError);
    };
  }, [notify]);

  // Cleanup all toast timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  // Close active confirmation dialog on Escape
  useEffect(() => {
    if (!activeConfirm) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        resolveActiveConfirm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeConfirm, resolveActiveConfirm]);

  const contextValue = useMemo<FeedbackContextValue>(() => ({
    notify,
    confirm,
  }), [notify, confirm]);

  const getToastVisuals = (variant: ToastVariant) => {
    switch (variant) {
      case 'success':
        return {
          icon: <CheckCircle2 className="w-4 h-4" />,
          iconBox: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/70 text-emerald-600 dark:text-emerald-400',
          border: 'border-emerald-200/90 dark:border-emerald-900/70',
        };
      case 'error':
        return {
          icon: <XCircle className="w-4 h-4" />,
          iconBox: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400',
          border: 'border-rose-200/90 dark:border-rose-900/70',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="w-4 h-4" />,
          iconBox: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-600 dark:text-amber-400',
          border: 'border-amber-200/90 dark:border-amber-900/70',
        };
      default:
        return {
          icon: <Info className="w-4 h-4" />,
          iconBox: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400',
          border: 'border-blue-200/90 dark:border-blue-900/70',
        };
    }
  };

  const getConfirmVisuals = (variant: ConfirmVariant = 'warning') => {
    switch (variant) {
      case 'danger':
        return {
          icon: <AlertTriangle className="w-5 h-5" />,
          iconBox: 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400',
          confirmBtn: 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500 text-white',
        };
      case 'info':
        return {
          icon: <Info className="w-5 h-5" />,
          iconBox: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800/70 text-blue-600 dark:text-blue-400',
          confirmBtn: 'bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500 text-white',
        };
      default:
        return {
          icon: <AlertTriangle className="w-5 h-5" />,
          iconBox: 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-600 dark:text-amber-400',
          confirmBtn: 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-500 text-white',
        };
    }
  };

  return (
    <FeedbackContext.Provider value={contextValue}>
      {children}

      {/* Custom Toast Stack */}
      <div
        aria-live="polite"
        aria-label="Notificaciones del sistema"
        className="fixed top-4 right-4 z-[80] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => {
          const visuals = getToastVisuals(toast.variant);
          return (
            <div
              key={toast.id}
              role="status"
              onMouseEnter={() => pauseToastTimer(toast.id)}
              onMouseLeave={() => scheduleToastDismiss(toast.id, toast.durationMs)}
              className={`pointer-events-auto bg-white dark:bg-[#1a1d23] border-[1.5px] ${visuals.border} rounded-lg shadow-xl shadow-slate-900/15 dark:shadow-black/50 p-4 flex items-start gap-3 animate-fadeIn`}
            >
              <div className={`w-8 h-8 rounded border flex items-center justify-center shrink-0 ${visuals.iconBox}`}>
                {visuals.icon}
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <h4 className="font-display text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {toast.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed break-words">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1.5 -m-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-label="Cerrar notificación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Confirmation Modal */}
      {activeConfirm && (() => {
        const visuals = getConfirmVisuals(activeConfirm.options.variant);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-message"
            className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn"
            onClick={() => resolveActiveConfirm(false)}
          >
            <div
              className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-md border-[1.5px] border-slate-200 dark:border-white/10 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className={`w-10 h-10 rounded border flex items-center justify-center shrink-0 ${visuals.iconBox}`}>
                    {visuals.icon}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h3
                      id="confirm-dialog-title"
                      className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug"
                    >
                      {activeConfirm.options.title}
                    </h3>
                    <p
                      id="confirm-dialog-message"
                      className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      {activeConfirm.options.message}
                    </p>
                    {activeConfirm.options.detail && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
                        {activeConfirm.options.detail}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 bg-slate-50/90 dark:bg-[#13161b] border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => resolveActiveConfirm(false)}
                  className="px-4 py-2 rounded text-xs font-semibold bg-white dark:bg-[#0f1115] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  {activeConfirm.options.cancelLabel || 'Cancelar'}
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={() => resolveActiveConfirm(true)}
                  className={`px-4 py-2 rounded text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${visuals.confirmBtn}`}
                >
                  {activeConfirm.options.confirmLabel || 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </FeedbackContext.Provider>
  );
};

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback debe usarse dentro de FeedbackProvider.');
  }
  return ctx;
}
