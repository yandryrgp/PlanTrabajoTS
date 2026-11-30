import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Download, Volume2, VolumeX, Smartphone } from 'lucide-react';
import { AppNotification, UserAccount } from '../types';
import { apiFetch } from '../services/apiClient';

interface Props {
  notifications: AppNotification[];
  currentUser: UserAccount;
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
  const [pushStatus, setPushStatus] = useState('Push sin configurar');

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
      if (permission === 'granted' && pushStatus !== 'Dispositivo registrado para Push' && 'serviceWorker' in navigator) {
        void navigator.serviceWorker.ready.then(registration =>
          registration.showNotification(item.title, {
            body: item.message,
            icon: '/pwa-icon.svg',
            badge: '/pwa-icon.svg',
            tag: item.id,
            renotify: true,
            silent: false,
            timestamp: Date.now(),
            requireInteraction: false,
            data: { url: '/' },
          })
        ).catch(() => undefined);
      }
      if (soundEnabled) playAlert();
    }
  }, [notifications, permission, soundEnabled, pushStatus]);


  const registerPushSubscription = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('Push no compatible con este navegador');
      return;
    }
    const configResponse = await apiFetch('/api/push/config');
    const config = await configResponse.json();
    if (!config.enabled || !config.publicKey) {
      setPushStatus('Faltan claves VAPID en el servidor');
      return;
    }
    const registration = await navigator.serviceWorker.ready;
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
    setPushStatus('Dispositivo registrado para Push');
  };

  const urlBase64ToUint8Array = (value: string) => {
    const padding = '='.repeat((4 - value.length % 4) % 4);
    const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = window.atob(base64);
    return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
  };

  useEffect(() => {
    if (permission !== 'granted') return;
    void apiFetch('/api/push/config')
      .then(response => response.json())
      .then(config => config.enabled ? registerPushSubscription() : setPushStatus('Faltan claves VAPID en el servidor'))
      .catch(() => setPushStatus('No se pudo comprobar Push'));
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
    if (!('Notification' in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      try {
        await registerPushSubscription();
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification('PlanTrabajo activado', {
          body: 'Recibirás avisos cuando lleguen nuevas notificaciones.',
          icon: '/pwa-icon.svg',
        });
      } catch (error) { setPushStatus(error instanceof Error ? error.message : 'Error al registrar Push'); }
    }
    if (soundEnabled) playAlert();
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

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80">
      <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mr-auto">
        <Smartphone className="w-3.5 h-3.5" /> Aplicación y avisos
      </span>
      <button onClick={enableNotifications} disabled={permission === 'granted'} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium bg-indigo-600 text-white disabled:opacity-60">
        <BellRing className="w-3.5 h-3.5" /> {permission === 'granted' ? 'Avisos permitidos' : 'Activar avisos'}
      </button>
      <span className="text-[10px] text-slate-500" title="Estado de notificaciones Push">{pushStatus}</span>
      <button onClick={toggleSound} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700">
        {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        Sonido {soundEnabled ? 'activado' : 'desactivado'}
      </button>
      <button onClick={playAlert} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700" title="Escuchar el sonido de prueba">
        <Volume2 className="w-3.5 h-3.5" /> Probar sonido
      </button>
      {!installed && installAvailable && (
        <button onClick={installApp} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs bg-emerald-600 text-white">
          <Download className="w-3.5 h-3.5" /> Instalar aplicación
        </button>
      )}
      {!installed && !installAvailable && (
        <span className="text-[10px] text-slate-400">Instalable desde el menú del navegador</span>
      )}
      {installed && <span className="text-[10px] text-emerald-600">Aplicación instalada</span>}
    </div>
  );
};