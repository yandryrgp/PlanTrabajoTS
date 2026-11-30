import React from 'react';
import { Bell, X, Check, Trash2, Megaphone, BookmarkCheck, FileText, CheckCircle2 } from 'lucide-react';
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

  const getIconForType = (type: string) => {
    switch (type) {
      case 'plan_sent':
        return <FileText className="w-4 h-4 text-indigo-500" />;
      case 'plan_reviewed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'directive':
        return <Megaphone className="w-4 h-4 text-amber-500" />;
      case 'task_assigned':
        return <BookmarkCheck className="w-4 h-4 text-violet-500" />;
      default:
        return <Bell className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh]">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Notificaciones {currentUser ? `(${currentUser.name})` : ''}
              </h2>
              <p className="text-xs text-slate-400">
                {notifications.filter(n => !n.read).length} no leídas dirigidas a su cuenta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {notifications.length > 0 && (
              <button
                onClick={handleClearAll}
                className="text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors px-2 py-1"
                title="Limpiar todas"
              >
                <Trash2 className="w-3.5 h-3.5" /> Limpiar
              </button>
            )}
            <button 
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1 space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-medium">Bandeja de notificaciones vacía</p>
              <p className="text-xs">Los avisos de envíos, revisiones y asignaciones aparecerán aquí.</p>
            </div>
          ) : (
            notifications.map(notif => (
              <div
                key={notif.id}
                onClick={() => !notif.read && handleMarkAsRead(notif.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  notif.read 
                    ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75' 
                    : 'bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-700 shadow-xs'
                }`}
              >
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-700/60 shrink-0">
                  {getIconForType(notif.type)}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{notif.title}</h4>
                    {!notif.read && (
                      <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"></span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{notif.message}</p>
                  <span className="text-[10px] text-slate-400 block pt-0.5">
                    {new Date(notif.date).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-xl transition-colors"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
