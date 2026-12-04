import React, { useState, useEffect } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { SpecialistView } from './components/SpecialistView';
import { BossView } from './components/BossView';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { BossPasswordModal } from './components/BossPasswordModal';
import { NotificationsModal } from './components/NotificationsModal';
import { AuthModal } from './components/AuthModal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { SharedStorage } from './services/sharedStorage';
import { AuthService } from './services/authService';
import { sqliteService } from './services/sqliteService';
import { PlanTrabajo, ProjectCatalogItem, AppNotification, UserAccount } from './types';
import { exportPlanToPdf } from './utils/pdfExporter';
import { BrowserNotificationControls } from './components/BrowserNotificationControls';
import { apiFetch } from './services/apiClient';
import { getCurrentMonthLabel } from './utils/monthUtils';
import { FeedbackProvider, useFeedback } from './components/FeedbackProvider';

function AppContent() {
  const { notify } = useFeedback();
  // Current authenticated user session (default to stored or first demo user)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    return AuthService.getCurrentUser();
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [registrationStatus, setRegistrationStatus] = useState<'checking' | 'empty' | 'has-users'>('checking');
  const [isPasswordChangeRequired, setIsPasswordChangeRequired] = useState(() => Boolean(AuthService.getCurrentUser()?.mustChangePassword));

  const [activeProfile, setActiveProfile] = useState<'especialista' | 'jefe'>(() => {
    const user = AuthService.getCurrentUser();
    return user?.role === 'jefe' ? 'jefe' : 'especialista';
  });

  const [isBossUnlocked, setIsBossUnlocked] = useState<boolean>(() => {
    const user = AuthService.getCurrentUser();
    return user?.role === 'jefe';
  });
  const [isBossPasswordModalOpen, setIsBossPasswordModalOpen] = useState<boolean>(false);

  const [hasUnsavedPlanChanges, setHasUnsavedPlanChanges] = useState(false);

  const [currentPlan, setCurrentPlan] = useState<PlanTrabajo>(() => {
    const user = AuthService.getCurrentUser();
    const currentMonth = getCurrentMonthLabel();
    const plan = SharedStorage.getCurrentPlan(user?.name || '', currentMonth);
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

  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);

  useEffect(() => {
    const handleExpiredSession = () => {
      AuthService.logout();
      setCurrentUser(null);
      setIsPasswordChangeRequired(false);
      setIsBossUnlocked(false);
      setIsAuthModalOpen(false);
    };
    const handleUserUpdated = (event: Event) => {
      const updatedUser = (event as CustomEvent<UserAccount>).detail;
      if (updatedUser) {
        setCurrentUser(updatedUser);
      }
    };
    window.addEventListener('plantrabajo:auth-expired', handleExpiredSession);
    window.addEventListener('plantrabajo:user-updated', handleUserUpdated);
    return () => {
      window.removeEventListener('plantrabajo:auth-expired', handleExpiredSession);
      window.removeEventListener('plantrabajo:user-updated', handleUserUpdated);
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      setRegistrationStatus('has-users');
      return;
    }
    let active = true;
    fetch('/api/auth/status')
      .then(async (response) => {
        if (!response.ok) throw new Error('No se pudo consultar el estado del sistema.');
        return response.json();
      })
      .then((status) => {
        if (!active) return;
        const hasUsers = Number(status.userCount || 0) > 0;
        setRegistrationStatus(hasUsers ? 'has-users' : 'empty');
        setIsAuthModalOpen(false);
      })
      .catch(() => {
        if (!active) return;
        setRegistrationStatus('has-users');
        setIsAuthModalOpen(false);
      });
    return () => { active = false; };
  }, [currentUser?.id]);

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
    if (!currentUser || currentUser.mustChangePassword) return;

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
    if (!currentUser || currentUser.mustChangePassword) return;

    let active = true;
    const hydrateSpecialistPlan = () => {
      if (!active) return;
      setProjects(SharedStorage.getProjects());
      setNotifications(SharedStorage.getNotificationsForUser(currentUser));
      if (currentUser.role === 'especialista' && !hasUnsavedPlanChanges) {
        setCurrentPlan((current) => SharedStorage.getCurrentPlan(currentUser.name, current.mes));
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
  }, [currentUser?.id, currentUser?.name, currentUser?.role, hasUnsavedPlanChanges]);

  useEffect(() => {
    const handlePlanSaved = () => {
      setHasUnsavedPlanChanges(false);
      void sqliteService.syncFromServer();
    };
    window.addEventListener('plantrabajo:plan-saved', handlePlanSaved);
    return () => window.removeEventListener('plantrabajo:plan-saved', handlePlanSaved);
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
    setHasUnsavedPlanChanges(true);
  };

  const handleSelectPlan = (selectedPlan: PlanTrabajo) => {
    setCurrentPlan(selectedPlan);
    setHasUnsavedPlanChanges(false);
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
      if (currentUser && !hasUnsavedPlanChanges) {
        setCurrentPlan(SharedStorage.getCurrentPlan(currentUser.name, getCurrentMonthLabel()));
      }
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
    try {
      if (user.mustChangePassword) {
        setHasUnsavedPlanChanges(false);
        setCurrentUser(user);
        setIsPasswordChangeRequired(true);
        setIsAuthModalOpen(false);
        setIsBossUnlocked(user.role === 'jefe');
        setActiveProfile(user.role === 'jefe' ? 'jefe' : 'especialista');
        return;
      }

      // Wait for any bootstrap started by the previous session, then fetch
      // the snapshot using the newly authenticated user's token.
      await sqliteService.refreshForCurrentUser();

      setRegistrationStatus('has-users');
      setHasUnsavedPlanChanges(false);
      setCurrentPlan(SharedStorage.getCurrentPlan(user.name, getCurrentMonthLabel()));
      setProjects(SharedStorage.getProjects());
      setNotifications(SharedStorage.getNotificationsForUser(user));
      setCurrentUser(user);
      setIsPasswordChangeRequired(false);
      setIsAuthModalOpen(false);

      if (user.role === 'jefe') {
        setIsBossUnlocked(true);
        setActiveProfile('jefe');
      } else {
        setIsBossUnlocked(false);
        setActiveProfile('especialista');
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Error desconocido.';
      AuthService.logout();
      setCurrentUser(null);
      setIsPasswordChangeRequired(false);
      setHasUnsavedPlanChanges(false);
      setIsBossUnlocked(false);
      setIsAuthModalOpen(false);
      notify({
        variant: 'error',
        title: 'Error al iniciar sesión',
        message: `No se pudieron cargar los datos de esta cuenta. ${detail}`,
      });
    }
  };

  const handlePasswordChanged = async () => {
    try {
      await sqliteService.refreshForCurrentUser();
      if (currentUser) {
        const updatedUser = { ...currentUser, mustChangePassword: false };
        AuthService.setCurrentUser(updatedUser);
        setCurrentUser(updatedUser);
        setProjects(SharedStorage.getProjects());
        setHasUnsavedPlanChanges(false);
        setCurrentPlan(SharedStorage.getCurrentPlan(updatedUser.name, getCurrentMonthLabel()));
        setNotifications(SharedStorage.getNotificationsForUser(updatedUser));
      }
      setIsPasswordChangeRequired(false);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Error desconocido.';
      notify({
        variant: 'error',
        title: 'Error de sincronización',
        message: `No se pudieron cargar los datos después de cambiar la contraseña. ${detail}`,
      });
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
      notify({
        variant: 'error',
        title: 'Cierre de sesión detenido',
        message: `No se cerró la sesión para proteger tus cambios. ${message}`,
      });
      return;
    }

    try {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const registration = await navigator.serviceWorker.getRegistration('/sw.js');
        const subscription = registration ? await registration.pushManager.getSubscription() : null;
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
    setIsAuthModalOpen(false);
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

  if (!currentUser) {
    return (
      <div className="min-h-screen relative bg-[#f4f6f9] dark:bg-[#0f1115] text-slate-900 dark:text-[#e2e8f0] transition-colors">
        <div className="fixed inset-0 dot-grid pointer-events-none" aria-hidden="true" />
        <div className="relative z-10">
          <AuthModal
            isOpen={true}
            isMandatory={true}
            onSuccess={handleAuthSuccess}
            initialRole={activeProfile}
            initialTab="login"
            isDarkMode={isDarkMode}
            onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-[#f4f6f9] dark:bg-[#0f1115] text-slate-900 dark:text-[#e2e8f0] font-sans transition-colors">
      <div className="fixed inset-0 dot-grid pointer-events-none" aria-hidden="true" />
      <div className="relative z-10 flex flex-col min-h-screen">
      
      <HeaderBar
        activeProfile={activeProfile}
        onSelectProfile={handleSelectProfile}
        sharedFolderPath={sharedFolderPath}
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

      {currentUser && (
        <BrowserNotificationControls
          notifications={notifications}
          currentUser={currentUser}
          activeProfile={activeProfile}
        />
      )}

      <main className="flex-1 pb-12">
        {activeProfile === 'especialista' ? (
          <SpecialistView
            plan={currentPlan}
            hasUnsavedChanges={hasUnsavedPlanChanges}
            onUpdatePlan={handleUpdatePlan}
            onSelectPlan={handleSelectPlan}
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

      <ChangePasswordModal isOpen={isPasswordChangeRequired} onSuccess={handlePasswordChanged} />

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

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      </div>
    </div>
  );
}

export default function App() {
  return (
    <FeedbackProvider>
      <AppContent />
    </FeedbackProvider>
  );
}
