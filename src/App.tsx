import React, { useState, useEffect } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { SpecialistView } from './components/SpecialistView';
import { BossView } from './components/BossView';
import { SharedFolderSettingsModal } from './components/SharedFolderSettingsModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { BossPasswordModal } from './components/BossPasswordModal';
import { NotificationsModal } from './components/NotificationsModal';
import { SharedStorage } from './services/sharedStorage';
import { PlanTrabajo, ProjectCatalogItem, AppNotification } from './types';
import { exportPlanToPdf } from './utils/pdfExporter';

export default function App() {
  const [activeProfile, setActiveProfile] = useState<'especialista' | 'jefe'>('especialista');
  const [isBossUnlocked, setIsBossUnlocked] = useState<boolean>(false);
  const [isBossPasswordModalOpen, setIsBossPasswordModalOpen] = useState<boolean>(false);

  const [currentPlan, setCurrentPlan] = useState<PlanTrabajo>(SharedStorage.getCurrentPlan());
  const [projects, setProjects] = useState<ProjectCatalogItem[]>(SharedStorage.getProjects());
  const [sharedFolderPath, setSharedFolderPath] = useState<string>(SharedStorage.getSharedFolderPath());
  
  const [notifications, setNotifications] = useState<AppNotification[]>(SharedStorage.getNotifications());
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

  // Periodic refresh for notifications and sent plan updates
  useEffect(() => {
    const timer = setInterval(() => {
      setNotifications(SharedStorage.getNotifications());
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleUpdatePlan = (newPlan: PlanTrabajo) => {
    setCurrentPlan(newPlan);
    SharedStorage.saveCurrentPlan(newPlan);
  };

  const handleUpdateProjects = (newProjects: ProjectCatalogItem[]) => {
    setProjects(newProjects);
    SharedStorage.saveProjects(newProjects);
  };

  const handleSelectProfile = (profile: 'especialista' | 'jefe') => {
    if (profile === 'jefe') {
      if (isBossUnlocked) {
        setActiveProfile('jefe');
      } else {
        setIsBossPasswordModalOpen(true);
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
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
      />

      <main className="pb-16">
        {activeProfile === 'especialista' ? (
          <SpecialistView
            plan={currentPlan}
            onUpdatePlan={handleUpdatePlan}
            projects={projects}
            onUpdateProjects={handleUpdateProjects}
            sharedFolderPath={sharedFolderPath}
          />
        ) : (
          <BossView
            sharedFolderPath={sharedFolderPath}
            onLockSession={handleLockBossSession}
            projects={projects}
          />
        )}
      </main>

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
      />

      <SharedFolderSettingsModal
        isOpen={isSharedSettingsOpen}
        onClose={() => setIsSharedSettingsOpen(false)}
        onPathUpdated={setSharedFolderPath}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

    </div>
  );
}
