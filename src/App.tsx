import React, { useState, useEffect } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { SpecialistView } from './components/SpecialistView';
import { BossView } from './components/BossView';
import { SqliteDatabaseModal } from './components/SqliteDatabaseModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { BossPasswordModal } from './components/BossPasswordModal';
import { NotificationsModal } from './components/NotificationsModal';
import { AuthModal } from './components/AuthModal';
import { SharedStorage } from './services/sharedStorage';
import { AuthService } from './services/authService';
import { sqliteService } from './services/sqliteService';
import { PlanTrabajo, ProjectCatalogItem, AppNotification, UserAccount } from './types';
import { exportPlanToPdf } from './utils/pdfExporter';
import { BrowserNotificationControls } from './components/BrowserNotificationControls';
import { apiFetch } from './services/apiClient';

export default function App() {
  // Current authenticated user session (default to stored or first demo user)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    return AuthService.getCurrentUser();
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(() => !AuthService.getCurrentUser());

  const [activeProfile, setActiveProfile] = useState<'especialista' | 'jefe'>(() => {
    const user = AuthService.getCurrentUser();
    return user?.role === 'jefe' ? 'jefe' : 'especialista';
  });

  const [isBossUnlocked, setIsBossUnlocked] = useState<boolean>(() => {
    const user = AuthService.getCurrentUser();
    return user?.role === 'jefe';
  });
  const [isBossPasswordModalOpen, setIsBossPasswordModalOpen] = useState<boolean>(false);

  const [currentPlan, setCurrentPlan] = useState<PlanTrabajo>(() => {
    const plan = SharedStorage.getCurrentPlan();
    const user = AuthService.getCurrentUser();
    if (user && user.role === 'especialista' && plan.especialista !== user.name) {
      return { ...plan, especialista: user.name };
    }
    return plan;
  });

  const [projects, setProjects] = useState<ProjectCatalogItem[]>(SharedStorage.getProjects());
  const [sharedFolderPath, setSharedFolderPath] = useState<string>(SharedStorage.getSharedFolderPath());
  
  // Notifications filtered strictly for the authenticated user
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    return SharedStorage.getNotificationsForUser(currentUser);
  });
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);

  const [isSharedSettingsOpen, setIsSharedSettingsOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);

  // Sync dark mode class on html/root
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Background polling: refresh shared server data without reloading the page.
  useEffect(() => {
    if (!currentUser) return;

    let requestInProgress = false;
    const sync = async () => {
      if (document.visibilityState !== 'visible' || requestInProgress) return;
      requestInProgress = true;
      try {
        await sqliteService.syncFromServer();
      } finally {
        requestInProgress = false;
      }
    };

    void sync();
    const timer = window.setInterval(() => void sync(), 5000);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [currentUser?.id]);

  // Apply refreshed server data to top-level React state.
  // IMPORTANT: on reload the initial React plan comes from the browser cache.
  // When /api/bootstrap finishes, hydrate the specialist plan from the server
  // cache as well; otherwise the UI keeps showing the stale initial plan even
  // though SQLite returned the saved draft successfully.
  useEffect(() => {
    if (!currentUser) return;

    let active = true;
    const hydrateSpecialistPlan = () => {
      if (!active) return;
      setProjects(SharedStorage.getProjects());
      setNotifications(SharedStorage.getNotificationsForUser(currentUser));
      if (currentUser.role === 'especialista') {
        setCurrentPlan((current) =>
          SharedStorage.getCurrentPlan(currentUser.name, current.mes)
        );
      }
    };

    // Subscribe BEFORE syncing. sharedStorage starts an async bootstrap during
    // module initialization; it can finish before React installs its listener.
    // In that case the old code missed the only emit and left the specialist
    // viewing the demo/default plan instead of the SQLite draft.
    const unsubscribe = sqliteService.subscribe(hydrateSpecialistPlan);
    hydrateSpecialistPlan();

    void sqliteService.syncFromServer().finally(() => {
      hydrateSpecialistPlan();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [currentUser?.id, currentUser?.name, currentUser?.role]);

  // Surface persistence failures instead of silently presenting local-only changes as saved.
  useEffect(() => {
    const handlePersistenceError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail || 'No se pudo guardar el cambio en SQLite.';
      window.alert(`Error de guardado: ${message}`);
    };
    window.addEventListener('plantrabajo:persistence-error', handlePersistenceError);
    return () => window.removeEventListener('plantrabajo:persistence-error', handlePersistenceError);
  }, []);

  // Periodic refresh for notifications targeted strictly to this user
  useEffect(() => {
    const refreshNotifs = () => {
      setNotifications(SharedStorage.getNotificationsForUser(currentUser));
    };
    refreshNotifs();
    const timer = setInterval(refreshNotifs, 3000);
    return () => clearInterval(timer);
  }, [currentUser]);

  const handleUpdatePlan = (newPlan: PlanTrabajo) => {
    setCurrentPlan(newPlan);
    void SharedStorage.saveCurrentPlan(newPlan).catch((error) => {
      const message = error instanceof Error ? error.message : 'Error desconocido al guardar el borrador.';
      console.error('[PlanTrabajo] No se pudo guardar el borrador en SQLite:', error);
      window.dispatchEvent(new CustomEvent('plantrabajo:draft-save-error', { detail: message }));
    });
  };

  const handleUpdateProjects = (newProjects: ProjectCatalogItem[]) => {
    setProjects(newProjects);
    void SharedStorage.saveProjects(newProjects).catch((error) => {
      const message = error instanceof Error ? error.message : 'No se pudieron guardar los proyectos.';
      window.dispatchEvent(new CustomEvent('plantrabajo:persistence-error', { detail: message }));
    });
  };

  const handleSelectProfile = (profile: 'especialista' | 'jefe') => {
    if (profile === 'jefe') {
      if (currentUser?.role === 'jefe') {
        setIsBossUnlocked(true);
        setActiveProfile('jefe');
      } else {
        // Only Jefe users can switch to Boss profile
        return;
      }
    } else {
      setActiveProfile('especialista');
    }
  };

  const handleBossUnlocked = () => {
    setIsBossUnlocked(true);
    setIsBossPasswordModalOpen(false);
    setActiveProfile('jefe');
  };

  const handleLockBossSession = () => {
    setIsBossUnlocked(false);
    setActiveProfile('especialista');
  };

  const handleAuthSuccess = async (user: UserAccount) => {
    await sqliteService.syncFromServer();
    setCurrentPlan(SharedStorage.getCurrentPlan(user.name));
    setProjects(SharedStorage.getProjects());
    setCurrentUser(user);
    setIsAuthModalOpen(false);
    setNotifications(SharedStorage.getNotificationsForUser(user));

    if (user.role === 'jefe') {
      setIsBossUnlocked(true);
      setActiveProfile('jefe');
    } else {
      setIsBossUnlocked(false);
      setActiveProfile('especialista');
      // Sincronizar el plan actual con el especialista que acaba de iniciar sesión
      if (currentPlan.especialista !== user.name) {
        const updated: PlanTrabajo = {
          ...currentPlan,
          especialista: user.name,
          tareas: currentPlan.tareas.map(t => ({ ...t, especialista: user.name }))
        };
        handleUpdatePlan(updated);
      }
    }
  };

  const handleLogout = async () => {
    // Persist the latest specialist plan and wait for every queued SQLite write
    // before removing the authentication token. If persistence fails, keep the
    // session open so the user can retry instead of losing unsaved work.
    try {
      if (currentUser?.role === 'especialista') {
        await SharedStorage.saveCurrentPlan(currentPlan);
      }
      await sqliteService.flushPendingWrites();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudieron completar los guardados pendientes.';
      window.alert(`No se cerró la sesión para proteger tus cambios. ${message}`);
      return;
    }

    try {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await apiFetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          });
        }
      }
    } catch { /* logout must continue even if push cleanup fails */ }
    AuthService.logout();
    setCurrentUser(null);
    setIsBossUnlocked(false);
    setIsAuthModalOpen(true);
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentPlan, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        const safeMes = (currentPlan.mes || 'Mes').replace(/[^a-zA-Z0-9-_]/g, '_');
        downloadAnchor.setAttribute("download", `Plan_${safeMes}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        exportPlanToPdf(currentPlan);
      } else if (e.key === 'Escape') {
        setIsSharedSettingsOpen(false);
        setIsShortcutsOpen(false);
        setIsBossPasswordModalOpen(false);
        setIsNotificationsOpen(false);
        setIsAuthModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPlan]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans transition-colors">
      
      <HeaderBar
        activeProfile={activeProfile}
        onSelectProfile={handleSelectProfile}
        sharedFolderPath={sharedFolderPath}
        onOpenSharedSettings={() => setIsSharedSettingsOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        unreadCount={unreadCount}
        isBossUnlocked={isBossUnlocked}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onLogout={handleLogout}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      {currentUser && <BrowserNotificationControls notifications={notifications} currentUser={currentUser} />}

      <main className="pb-16">
        {activeProfile === 'especialista' ? (
          <SpecialistView
            plan={currentPlan}
            onUpdatePlan={handleUpdatePlan}
            projects={projects}
            onUpdateProjects={handleUpdateProjects}
            sharedFolderPath={sharedFolderPath}
            currentUser={currentUser}
            onSwitchUser={() => setIsAuthModalOpen(true)}
          />
        ) : (
          <BossView
            sharedFolderPath={sharedFolderPath}
            onLockSession={handleLockBossSession}
            projects={projects}
            currentUser={currentUser}
          />
        )}
      </main>

      {/* Authentication Modal (Login / Register) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        initialRole={activeProfile}
      />

      <BossPasswordModal
        isOpen={isBossPasswordModalOpen}
        onClose={() => setIsBossPasswordModalOpen(false)}
        onSuccess={handleBossUnlocked}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onNotificationsChange={setNotifications}
        currentUser={currentUser}
      />

      <SqliteDatabaseModal
        isOpen={isSharedSettingsOpen}
        onClose={() => setIsSharedSettingsOpen(false)}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

    </div>
  );
}
