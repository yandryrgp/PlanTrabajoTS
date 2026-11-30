import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Download, Volume2, VolumeX, Smartphone, ShieldCheck, Lock } from 'lucide-react';
import { AppNotification, UserAccount } from '../types';
import { apiFetch } from '../services/apiClient';

interface Props {
  notifications: AppNotification[];
  currentUser: UserAccount;
}

interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
  httpsActive?: boolean;
  primaryIsHttps?: boolean;
  httpsPort?: number | null;
  caAvailable?: boolean;
  lanHosts?: string[];
}

const SOUND_KEY = 'plantrabajo_notification_sound';

declare global {
  interface Window {
    deferredPwaInstallPrompt?: Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
  }
}

export const BrowserNotificationControls: React.FC<Props> = ({ notifications, currentUser }) => {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification === 'undefined' ? 'denied' : Notification.permission
  );
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(SOUND_KEY) === 'true');
  const [installAvailable, setInstallAvailable] = useState(false);
  const [installed, setInstalled] = useState(
    window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true
  );
  const seenIds = useRef<Set<string> | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const [pushStatus, setPushStatus] = useState('Comprobando Push...');
  const [pushConfig, setPushConfig] = useState<PushConfig | null>(null);
  const [certHintNeeded, setCertHintNeeded] = useState(false);

  const isSecure = typeof window !== 'undefined' && window.isSecureContext;

  useEffect(() => {
    const onInstall = (event: Event) => {
      event.preventDefault();
      window.deferredPwaInstallPrompt = event as Window['deferredPwaInstallPrompt'];
      setInstallAvailable(true);
    };
    const onInstalled = () => { setInstalled(true); setInstallAvailable(false); };
    window.addEventListener('beforeinstallprompt', onInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    const current = notifications.filter(item => !item.read);
    if (seenIds.current === null) {
      seenIds.current = new Set(current.map(item => item.id));
      return;
    }

    const fresh = current.filter(item => !seenIds.current!.has(item.id));
    current.forEach(item => seenIds.current!.add(item.id));
    if (!fresh.length) return;

    for (const item of fresh) {
      if (isSecure && permission === 'granted' && pushStatus !== 'Dispositivo registrado para Push' && 'serviceWorker' in navigator) {
        const notificationOptions: NotificationOptions & { renotify?: boolean; timestamp?: number } = {
          body: item.message,
          icon: '/pwa-icon.svg',
          badge: '/pwa-icon.svg',
          tag: item.id,
          renotify: true,
          silent: false,
          timestamp: Date.now(),
          requireInteraction: false,
          data: { url: '/' },
        };
        void navigator.serviceWorker.getRegistration('/sw.js').then(registration => {
          if (registration) {
            return registration.showNotification(item.title, notificationOptions);
          }
          return undefined;
        }).catch(() => undefined);
      }
      if (soundEnabled) playAlert();
    }
  }, [notifications, permission, soundEnabled, pushStatus, isSecure]);

  const urlBase64ToUint8Array = (value: string) => {
    const padding = '='.repeat((4 - value.length % 4) % 4);
    const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = window.atob(base64);
    return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
  };

  const ensureServiceWorkerRegistration = async () => {
    if (!('serviceWorker' in navigator)) {
      throw new Error('Service Worker no compatible en este navegador.');
    }
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (existing) return existing;
    return navigator.serviceWorker.register('/sw.js');
  };

  const registerPushSubscription = async (existingConfig?: PushConfig) => {
    if (!window.isSecureContext) {
      setPushStatus('Requiere HTTPS para Push');
      return;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('Push no compatible con este navegador');
      return;
    }
    const config = existingConfig || await (await apiFetch('/api/push/config')).json();
    setPushConfig(config);
    if (!config.enabled || !config.publicKey) {
      setPushStatus('Faltan claves VAPID en el servidor');
      return;
    }
    let registration: ServiceWorkerRegistration;
    try {
      registration = await ensureServiceWorkerRegistration();
    } catch {
      setCertHintNeeded(true);
      setPushStatus('Instala el certificado CA para confiar en HTTPS');
      return;
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.publicKey),
      });
    }
    const response = await apiFetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.error || 'No se pudo registrar el dispositivo.');
    }
    setCertHintNeeded(false);
    setPushStatus('Dispositivo registrado para Push');
  };

  useEffect(() => {
    let active = true;
    void apiFetch('/api/push/config')
      .then(response => response.json())
      .then(async (config: PushConfig) => {
        if (!active) return;
        setPushConfig(config);
        if (!window.isSecureContext) {
          setPushStatus('Requiere HTTPS para Push');
          return;
        }
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          setPushStatus('Push no compatible con este navegador');
          return;
        }
        if (!config.enabled) {
          setPushStatus('Faltan claves VAPID en el servidor');
          return;
        }
        if (permission === 'granted') {
          await registerPushSubscription(config);
        } else if (permission === 'denied') {
          setPushStatus('Permiso de notificaciones bloqueado');
        } else {
          setPushStatus('Listo para activar avisos Push');
        }
      })
      .catch(() => {
        if (active) setPushStatus('No se pudo comprobar Push');
      });
    return () => { active = false; };
  }, [currentUser.id]);

  // Three-note notification chime with a soft harmonic layer.
  const playAlert = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = audioContext.current || new AudioContextClass();
      audioContext.current = context;
      if (context.state === 'suspended') void context.resume();

      const startAt = context.currentTime + 0.02;
      const notes = [784, 988, 1175];
      notes.forEach((frequency, index) => {
        const start = startAt + index * 0.115;
        const end = start + 0.34;
        const tone = context.createOscillator();
        const harmonic = context.createOscillator();
        const envelope = context.createGain();
        const harmonicGain = context.createGain();

        tone.type = 'sine';
        tone.frequency.setValueAtTime(frequency, start);
        harmonic.type = 'sine';
        harmonic.frequency.setValueAtTime(frequency * 2, start);
        harmonicGain.gain.setValueAtTime(0.22, start);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.exponentialRampToValueAtTime(0.095, start + 0.025);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end);

        tone.connect(envelope);
        harmonic.connect(harmonicGain);
        harmonicGain.connect(envelope);
        envelope.connect(context.destination);
        tone.start(start);
        harmonic.start(start);
        tone.stop(end + 0.02);
        harmonic.stop(end + 0.02);
      });
    } catch { /* audio may be blocked by browser policy */ }
  };

  const enableNotifications = async () => {
    if (!window.isSecureContext) {
      setPushStatus('Requiere HTTPS para Push');
      return;
    }
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      try {
        await registerPushSubscription(pushConfig || undefined);
        const registration = await navigator.serviceWorker.getRegistration('/sw.js');
        if (registration) {
          await registration.showNotification('PlanTrabajo activado', {
            body: 'Recibirás avisos cuando lleguen nuevas notificaciones.',
            icon: '/pwa-icon.svg',
          });
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Error al registrar Push';
        if (/ssl|cert|security|service worker/i.test(msg)) setCertHintNeeded(true);
        setPushStatus(msg);
      }
    } else if (result === 'denied') {
      setPushStatus('Permiso de notificaciones bloqueado');
    }
    if (soundEnabled) playAlert();
  };

  const openHttpsVersion = () => {
    if (!pushConfig?.httpsPort) return;
    const port = Number(pushConfig.httpsPort);
    if (!Number.isFinite(port) || port <= 0) return;
    const targetUrl = `https://${window.location.hostname}:${port}${window.location.pathname}${window.location.search}`;
    window.location.assign(targetUrl);
  };

  const downloadCaCertificate = async () => {
    try {
      const response = await apiFetch('/api/tls/ca-cert');
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'plantrabajo-ca.crt';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch { /* ignore download errors */ }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    localStorage.setItem(SOUND_KEY, String(next));
    if (next) playAlert();
  };

  const installApp = async () => {
    const prompt = window.deferredPwaInstallPrompt;
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    window.deferredPwaInstallPrompt = undefined;
    setInstallAvailable(false);
  };

  const showHttpsSwitch = !isSecure && Boolean(pushConfig?.httpsActive && pushConfig?.httpsPort);
  const showCaDownload = Boolean(pushConfig?.caAvailable && (!isSecure || certHintNeeded));

  return (
    <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/75 dark:bg-[#0D131F]/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-auto">
          <Smartphone className="w-3.5 h-3.5 text-slate-400" />
          <span>Avisos de escritorio</span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400" title="Estado de notificaciones Push">
            {pushStatus}
          </span>
        </span>

        {showHttpsSwitch && (
          <button
            onClick={openHttpsVersion}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white transition-colors whitespace-nowrap cursor-pointer"
            title={`Cambiar a https://${window.location.hostname}:${pushConfig?.httpsPort} para habilitar Push`}
          >
            <Lock className="w-3.5 h-3.5" /> Abrir por HTTPS (:{pushConfig?.httpsPort})
          </button>
        )}

        {showCaDownload && (
          <button
            onClick={downloadCaCertificate}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors whitespace-nowrap cursor-pointer"
            title="Descargar certificado raíz local para instalarlo como entidad de confianza en Windows o Android"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Certificado CA
          </button>
        )}

        <button
          onClick={enableNotifications}
          disabled={!isSecure || permission === 'granted'}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white disabled:bg-slate-200 disabled:text-slate-600 dark:disabled:bg-slate-800 dark:disabled:text-slate-400 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default"
        >
          <BellRing className="w-3.5 h-3.5" />
          {permission === 'granted' ? 'Avisos permitidos' : 'Activar avisos'}
        </button>

        <button
          onClick={toggleSound}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
          Sonido {soundEnabled ? 'activado' : 'desactivado'}
        </button>

        <button
          onClick={playAlert}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          title="Escuchar el sonido de prueba"
        >
          <Volume2 className="w-3.5 h-3.5 text-slate-400" /> Probar
        </button>

        {!installed && installAvailable && (
          <button
            onClick={installApp}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Instalar app
          </button>
        )}

        {installed && (
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            App instalada
          </span>
        )}
      </div>
    </div>
  );
};