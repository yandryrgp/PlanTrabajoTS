import React from 'react';
import { Bell, BellRing, X, Trash2, Megaphone, BookmarkCheck, FileText, CheckCircle2 } from 'lucide-react';
import { AppNotification, UserAccount } from '../types';
import { SharedStorage } from '../services/sharedStorage';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onNotificationsChange: (notifs: AppNotification[]) => void;
  currentUser?: UserAccount | null;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onNotificationsChange,
  currentUser
}) => {
  if (!isOpen) return null;

  const handleMarkAsRead = (id: string) => {
    SharedStorage.markNotificationAsRead(id);
    onNotificationsChange(notifications.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleClearAll = () => {
    if (currentUser) {
      SharedStorage.clearNotificationsForUser(currentUser);
    } else {
      SharedStorage.clearAllNotifications();
    }
    onNotificationsChange([]);
  };

  const handleOpenPushGuide = () => {
    onClose();
    window.dispatchEvent(new Event('plantrabajo:open-push-guide'));
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case 'plan_sent':
        return <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case 'plan_reviewed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'directive':
        return <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'task_assigned':
        return <BookmarkCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
      default:
        return <Bell className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-[#1a1d23] rounded-lg shadow-2xl w-full max-w-lg overflow-hidden border-[1.5px] border-slate-200 dark:border-white/10 flex flex-col max-h-[85vh]">

        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/90 dark:bg-[#13161b] flex items-center justify-between border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-blue-50 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Bell className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white tracking-tight">
                Notificaciones {currentUser ? `(${currentUser.name})` : ''}
              </h2>
              <p className="label-mono mt-0.5 tabular-nums">
                {notifications.filter(n => !n.read).length} no leídas dirigidas a su cuenta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {notifications.length > 0 && (
              <button
                onClick={handleClearAll}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 transition-colors px-2.5 py-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold cursor-pointer"
                title="Limpiar todas"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpiar
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded hover:bg-slate-200/70 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Push quick-access bar */}
        <div className="px-4 py-2.5 bg-blue-500/[0.06] dark:bg-blue-500/[0.07] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-600 dark:text-slate-300">
            Recibe avisos en tiempo real sobre cambios de estado aunque minimices la app.
          </span>
          <button
            onClick={handleOpenPushGuide}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" /> Configurar Push
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 space-y-2">
              <div className="w-11 h-11 rounded bg-slate-100 dark:bg-[#0f1115] border border-slate-200 dark:border-white/10 mx-auto flex items-center justify-center text-slate-400">
                <Bell className="w-5 h-5" />
              </div>
              <p className="font-display text-sm font-bold text-slate-700 dark:text-slate-200">Bandeja de notificaciones vacía</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Los avisos de envíos, revisiones y asignaciones aparecerán aquí.</p>
            </div>
          ) : (
            notifications.map(notif => (
              <div
                key={notif.id}
                onClick={() => !notif.read && handleMarkAsRead(notif.id)}
                className={`p-3.5 rounded border transition-all cursor-pointer flex items-start gap-3 ${
                  notif.read
                    ? 'bg-slate-50/70 dark:bg-[#0f1115]/60 border-slate-200 dark:border-white/10 opacity-75'
                    : 'bg-blue-50/50 dark:bg-blue-500/[0.08] border-blue-300 dark:border-blue-500/40'
                }`}
              >
                <div className="p-2 rounded bg-slate-100 dark:bg-[#0f1115] border border-slate-200/70 dark:border-white/10 shrink-0">
                  {getIconForType(notif.type)}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{notif.title}</h4>
                    {!notif.read && (
                      <span className="label-mono inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                        Nuevo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{notif.message}</p>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 block pt-0.5">
                    {new Date(notif.date).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50/90 dark:bg-[#13161b] border-t border-slate-200 dark:border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 dark:bg-[#0f1115] dark:hover:bg-white/[0.06] border border-transparent dark:border-white/10 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
