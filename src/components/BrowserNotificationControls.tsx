import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  BellOff,
  Download,
  Volume2,
  VolumeX,
  Smartphone,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ChevronUp,
  Send,
  Loader2,
} from 'lucide-react';
import { AppNotification, UserAccount, UserRole } from '../types';
import { apiFetch } from '../services/apiClient';

interface Props {
  notifications: AppNotification[];
  currentUser: UserAccount;
  activeProfile?: UserRole;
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

export const BrowserNotificationControls: React.FC<Props> = ({
  notifications,
  currentUser,
  activeProfile,
}) => {
  const effectiveRole: UserRole = activeProfile || currentUser.role;
  const isBoss = effectiveRole === 'jefe';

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

  const [pushStatus, setPushStatus] = useState('Comprobando notificaciones...');
  const [pushConfig, setPushConfig] = useState<PushConfig | null>(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isTestingOs, setIsTestingOs] = useState(false);
  const [certHintNeeded, setCertHintNeeded] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const isSecure = typeof window !== 'undefined' && window.isSecureContext;
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const supportsPush = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

  useEffect(() => {
    const onOpenGuide = () => setShowGuide(true);
    window.addEventListener('plantrabajo:open-push-guide', onOpenGuide);
    return () => window.removeEventListener('plantrabajo:open-push-guide', onOpenGuide);
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PLANT_PUSH_RECEIVED' && soundEnabled) {
        playAlert();
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [soundEnabled]);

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

  const showNativeOsNotification = async (title: string, body: string, tag?: string) => {
    const options: NotificationOptions & { renotify?: boolean; vibrate?: number[]; timestamp?: number } = {
      body,
      icon: '/pwa-icon-192.png',
      badge: '/pwa-badge-96.png',
      tag: tag || `plantrabajo-${Date.now()}`,
      renotify: true,
      vibrate: [200, 100, 200],
      silent: false,
      timestamp: Date.now(),
      requireInteraction: false,
      data: { url: '/' },
    };

    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      if (registration) {
        await registration.showNotification(title, options);
        return;
      }
    }
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, options);
    }
  };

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
      if (isSecure && permission === 'granted' && !isSubscribed) {
        void showNativeOsNotification(item.title, item.message, item.id).catch(() => undefined);
      }
      if (soundEnabled) playAlert();
    }
  }, [notifications, permission, soundEnabled, isSubscribed, isSecure]);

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

  const uint8ArraysEqual = (a: Uint8Array, b: Uint8Array) => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  };

  const registerPushSubscription = async (existingConfig?: PushConfig, forceRenew = false) => {
    if (!window.isSecureContext) {
      setIsSubscribed(false);
      setPushStatus('Requiere HTTPS para notificaciones en Windows/Android');
      return false;
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setIsSubscribed(false);
      setPushStatus('Push no compatible con este navegador');
      return false;
    }
    const config = existingConfig || await (await apiFetch('/api/push/config')).json();
    setPushConfig(config);
    if (!config.enabled || !config.publicKey) {
      setIsSubscribed(false);
      setPushStatus('Push no configurado en el servidor');
      return false;
    }
    let registration: ServiceWorkerRegistration;
    try {
      registration = await ensureServiceWorkerRegistration();
    } catch {
      setIsSubscribed(false);
      setCertHintNeeded(true);
      setPushStatus('Instala el certificado CA para confiar en HTTPS');
      return false;
    }

    const expectedKey = urlBase64ToUint8Array(config.publicKey);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const existingRawKey = subscription.options?.applicationServerKey;
      const existingKeyBytes = existingRawKey ? new Uint8Array(existingRawKey) : null;
      const keyMismatch = !existingKeyBytes || !uint8ArraysEqual(existingKeyBytes, expectedKey);
      if (forceRenew || keyMismatch) {
        await apiFetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        }).catch(() => undefined);
        await subscription.unsubscribe().catch(() => undefined);
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey,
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
    setIsSubscribed(true);
    setPushStatus('Notificaciones Windows/Android activas');
    return true;
  };

  useEffect(() => {
    let active = true;
    const currentPerm = typeof Notification === 'undefined' ? 'denied' : Notification.permission;
    setPermission(currentPerm);

    void apiFetch('/api/push/config')
      .then(response => response.json())
      .then(async (config: PushConfig) => {
        if (!active) return;
        setPushConfig(config);
        if (!window.isSecureContext) {
          setIsSubscribed(false);
          setPushStatus('Requiere HTTPS para Windows/Android');
          return;
        }
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          setIsSubscribed(false);
          setPushStatus('Push no compatible con este navegador');
          return;
        }
        if (!config.enabled) {
          setIsSubscribed(false);
          setPushStatus('Push no configurado en el servidor');
          return;
        }
        if (currentPerm === 'granted') {
          await registerPushSubscription(config);
        } else if (currentPerm === 'denied') {
          setIsSubscribed(false);
          setPushStatus(
            isInIframe
              ? 'Permiso bloqueado (abre en pestaña nueva de Windows/Android)'
              : 'Permiso bloqueado en Windows/Android'
          );
        } else {
          setIsSubscribed(false);
          setPushStatus('Listo para activar en Windows/Android');
        }
      })
      .catch(() => {
        if (active) {
          setIsSubscribed(false);
          setPushStatus('No se pudo comprobar Push');
        }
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

  const subscribeToPush = async () => {
    if (!window.isSecureContext) {
      setPushStatus('Requiere HTTPS para Windows/Android');
      setShowGuide(true);
      return;
    }
    if (!('Notification' in window) || !supportsPush) {
      setPushStatus('Push no compatible con este navegador');
      return;
    }
    setIsBusy(true);
    try {
      const result = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      setPermission(result);

      if (result === 'granted') {
        const ok = await registerPushSubscription(pushConfig || undefined);
        if (ok) {
          await showNativeOsNotification(
            'PlanTrabajo · Avisos activos',
            isBoss
              ? 'Recibirás notificaciones en Windows/Android cuando los especialistas envíen planes.'
              : 'Recibirás notificaciones en Windows/Android sobre cambios de estado en tus planes.',
            'plantrabajo-welcome',
          );
        }
      } else if (result === 'denied') {
        setIsSubscribed(false);
        setPushStatus(
          isInIframe
            ? 'El navegador bloqueó el permiso dentro de esta vista; ábrelo en una pestaña directa'
            : 'Permiso bloqueado en el navegador'
        );
        setShowGuide(true);
      } else {
        setPushStatus('Permiso pendiente de confirmación');
      }
      if (soundEnabled) playAlert();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error al suscribir Push';
      if (/ssl|cert|security|service worker/i.test(msg)) setCertHintNeeded(true);
      setIsSubscribed(false);
      setPushStatus(msg);
      setShowGuide(true);
    } finally {
      setIsBusy(false);
    }
  };

  const unsubscribeFromPush = async () => {
    setIsBusy(true);
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/sw.js');
        const subscription = registration ? await registration.pushManager.getSubscription() : null;
        if (subscription) {
          await apiFetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          }).catch(() => undefined);
          await subscription.unsubscribe().catch(() => undefined);
        }
      }
      setIsSubscribed(false);
      setPushStatus('Notificaciones Push desactivadas en este dispositivo');
    } finally {
      setIsBusy(false);
    }
  };

  const sendTestOsNotification = async () => {
    if (!isSecure || permission !== 'granted') return;
    setIsTestingOs(true);
    try {
      if (isSubscribed) {
        let res = await apiFetch('/api/push/test', { method: 'POST' });
        let data = await res.json().catch(() => ({}));
        if ((res.status === 404 || data.needsResubscribe) && (await registerPushSubscription(undefined, true))) {
          res = await apiFetch('/api/push/test', { method: 'POST' });
          data = await res.json().catch(() => ({}));
        }
        if (res.ok && Number(data.delivered || 0) > 0) {
          setPushStatus('Aviso enviado al sistema (Windows / Android)');
          if (soundEnabled) playAlert();
          return;
        }
      }
      await showNativeOsNotification(
        'Aviso del sistema · PlanTrabajo',
        isBoss
          ? 'Así aparecerán en Windows/Android los envíos de planes de tus especialistas.'
          : 'Así aparecerán en Windows/Android los cambios de estado (Aprobado, Observaciones, Rechazado).',
        `test-local-${Date.now()}`,
      );
      setPushStatus('Notificación nativa mostrada en Windows/Android');
      if (soundEnabled) playAlert();
    } catch {
      await showNativeOsNotification(
        'Aviso del sistema · PlanTrabajo',
        'Notificación nativa de prueba.',
        `test-fallback-${Date.now()}`,
      ).catch(() => undefined);
    } finally {
      setIsTestingOs(false);
    }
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

  const accentPrimaryBtn = isBoss
    ? 'bg-teal-600 hover:bg-teal-700 text-white'
    : 'bg-blue-600 hover:bg-blue-700 text-white';

  const step1Done = isSecure;
  const step2Done = isSecure && permission === 'granted';
  const step3Done = isSubscribed;

  return (
    <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#0D131F]/90 backdrop-blur-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 mr-auto min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isSubscribed
                ? 'bg-emerald-500'
                : !isSecure || permission === 'denied'
                ? 'bg-amber-500'
                : 'bg-slate-400'
            }`}
          />
          <Smartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
            Avisos Windows / Android
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span
            className={`truncate ${
              isSubscribed
                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
            title={pushStatus}
          >
            {pushStatus}
          </span>
        </div>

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

        {!isSubscribed ? (
          <button
            onClick={subscribeToPush}
            disabled={isBusy || !isSecure || !supportsPush || (pushConfig !== null && !pushConfig.enabled)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:cursor-not-allowed ${accentPrimaryBtn}`}
            title={
              isBoss
                ? 'Activar notificaciones nativas en Windows/Android cuando se envíen planes'
                : 'Activar notificaciones nativas en Windows/Android sobre cambios de estado en tus planes'
            }
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BellRing className="w-3.5 h-3.5" />}
            Suscribirse a Push
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" /> Push activo
            </span>
            <button
              onClick={sendTestOsNotification}
              disabled={isTestingOs}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              title="Enviar una notificación real del sistema operativo a tu Windows o Android"
            >
              {isTestingOs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              Probar en sistema
            </button>
            <button
              onClick={unsubscribeFromPush}
              disabled={isBusy}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer"
              title="Desactivar suscripción Push en este dispositivo"
            >
              <BellOff className="w-3.5 h-3.5" /> Desactivar
            </button>
          </div>
        )}

        <button
          onClick={() => setShowGuide(prev => !prev)}
          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
            showGuide
              ? 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
          title="Ver guía paso a paso para recibir avisos del sistema en Windows y Android"
        >
          {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5 text-slate-400" />}
          Guía Push
        </button>

        <button
          onClick={toggleSound}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
          Sonido {soundEnabled ? 'on' : 'off'}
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

      {/* Interactive Visual Push Subscription Guide */}
      {showGuide && (
        <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B101B]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BellRing className={`w-4 h-4 ${isBoss ? 'text-teal-600 dark:text-teal-400' : 'text-blue-600 dark:text-blue-400'}`} />
                  Notificaciones nativas en Windows y Android ({isBoss ? 'Perfil Jefatura' : 'Perfil Especialista'})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isBoss
                    ? 'Llegarán directamente al Centro de notificaciones de Windows o a la barra de Android cada vez que un especialista envíe o actualice un plan.'
                    : 'Llegarán directamente al Centro de notificaciones de Windows o a la barra de Android cuando Jefatura apruebe, observe o rechace tu plan, o asigne tareas.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {step2Done && (
                  <button
                    onClick={sendTestOsNotification}
                    disabled={isTestingOs}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isTestingOs ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                    Probar aviso en Windows / Android
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Step 1: HTTPS */}
              <div className={`rounded-xl p-3 border ${
                step1Done
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
                  : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
              }`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    1. Entorno seguro (HTTPS)
                  </span>
                  {step1Done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step1Done
                    ? 'Conexión segura activa. Windows y Android permiten registrar el Service Worker en segundo plano.'
                    : 'En red local debes abrir la dirección HTTPS e instalar plantrabajo-ca.crt como certificado de confianza en Windows o Android.'}
                </p>
                {!step1Done && showHttpsSwitch && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      onClick={openHttpsVersion}
                      className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Ir a HTTPS (:{pushConfig?.httpsPort})
                    </button>
                    {pushConfig?.caAvailable && (
                      <button
                        onClick={downloadCaCertificate}
                        className="px-2.5 py-1 rounded-lg border border-teal-300 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-[11px] font-semibold cursor-pointer"
                      >
                        Descargar CA
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Step 2: Browser & OS Permission */}
              <div className={`rounded-xl p-3 border ${
                step2Done
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
                  : permission === 'denied'
                  ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                  : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
              }`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    2. Permiso en Windows / Android
                  </span>
                  {step2Done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : permission === 'denied' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400">Pendiente</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step2Done
                    ? 'Permiso concedido. Si en Windows no suena en segundo plano: entra en Configuración → Sistema → Notificaciones → tu navegador (Chrome/Edge) y activa "Reproducir un sonido" (y desactiva "No molestar").'
                    : permission === 'denied'
                    ? isInIframe
                      ? 'Los avisos del sistema están bloqueados dentro de la vista integrada; abre la URL de PlanTrabajo directamente en Chrome o Edge en Windows/Android.'
                      : 'Bloqueado por el navegador. Toca el candado junto a la URL → Notificaciones → Permitir (y verifica permisos del navegador en Ajustes de Windows/Android).'
                    : 'Pulsa "Suscribirse a Push" y acepta permitir notificaciones en Chrome/Edge (Windows) o Chrome/PWA (Android).'}
                </p>
              </div>

              {/* Step 3: Active Subscription */}
              <div className={`rounded-xl p-3 border ${
                step3Done
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
                  : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
              }`}>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    3. Suscripción del dispositivo
                  </span>
                  {step3Done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400">Sin vincular</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step3Done
                    ? `Dispositivo vinculado a ${currentUser.name}. Recibirás avisos Push nativos en Windows y Android incluso con la pestaña minimizada.`
                    : 'Vincula tu PC Windows o teléfono Android (recomendado: "Instalar app") para recibir avisos reales del sistema operativo.'}
                </p>
                {!step3Done && step1Done && permission !== 'denied' && (
                  <button
                    onClick={subscribeToPush}
                    disabled={isBusy || !supportsPush || (pushConfig !== null && !pushConfig.enabled)}
                    className={`mt-2 px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${accentPrimaryBtn}`}
                  >
                    {isBusy ? <Loader2 className="w-3 h-3 animate-spin" /> : <BellRing className="w-3 h-3" />}
                    Activar en este dispositivo
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};