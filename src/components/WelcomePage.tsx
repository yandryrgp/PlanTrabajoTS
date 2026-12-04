import React from 'react';
import { ClipboardList, Users, Send, ShieldCheck, ArrowRight } from 'lucide-react';

interface WelcomePageProps {
  onLogin: () => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onLogin }) => (
  <main className="min-h-screen bg-[#0f1115] text-[#e2e8f0] flex items-center justify-center px-5 py-12 relative">
    <div className="dot-grid" />
    <div className="w-full max-w-5xl relative z-10">
      <div className="flex justify-center mb-8">
        <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#1a1d23] border-[1.5px] border-white/10">
          <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0" aria-hidden="true">
            <rect width="32" height="32" rx="6" className="fill-blue-600" />
            <rect x="7" y="9" width="12" height="3" rx="1" fill="#FFFFFF" />
            <rect x="7" y="14.5" width="18" height="3" rx="1" fill="#FFFFFF" opacity="0.85" />
            <rect x="7" y="20" width="9" height="3" rx="1" className="fill-teal-300" />
            <circle cx="22.5" cy="21.5" r="2.5" className="fill-teal-300" />
          </svg>
          <span className="font-display font-bold text-lg tracking-tight text-white">PlanTrabajo</span>
        </div>
      </div>

      <section className="text-center max-w-3xl mx-auto mb-10">
        <p className="label-mono text-blue-400 mb-3">Plataforma de gestión organizacional</p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white mb-4">Organiza, ejecuta y supervisa el trabajo</h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
          PlanTrabajo centraliza la planificación mensual de los especialistas y facilita a la jefatura
          el seguimiento de las actividades, la revisión de resultados y la coordinación del equipo.
        </p>
      </section>

      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <article className="rounded-lg border-[1.5px] border-white/10 bg-[#1a1d23] p-5">
          <ClipboardList className="w-6 h-6 text-blue-400 mb-4" />
          <h2 className="font-display font-semibold text-white mb-2">Planes mensuales</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Crea y organiza tareas, fechas, prioridades y objetivos de cada mes.</p>
        </article>
        <article className="rounded-lg border-[1.5px] border-white/10 bg-[#1a1d23] p-5">
          <Send className="w-6 h-6 text-emerald-400 mb-4" />
          <h2 className="font-display font-semibold text-white mb-2">Envío y revisión</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Envía los planes a la jefatura para su consulta y revisión.</p>
        </article>
        <article className="rounded-lg border-[1.5px] border-white/10 bg-[#1a1d23] p-5">
          <Users className="w-6 h-6 text-amber-400 mb-4" />
          <h2 className="font-display font-semibold text-white mb-2">Trabajo en equipo</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Cada especialista gestiona sus actividades y recibe tareas asignadas.</p>
        </article>
        <article className="rounded-lg border-[1.5px] border-white/10 bg-[#1a1d23] p-5">
          <ShieldCheck className="w-6 h-6 text-teal-400 mb-4" />
          <h2 className="font-display font-semibold text-white mb-2">Supervisión</h2>
          <p className="text-sm text-slate-400 leading-relaxed">La jefatura dispone de una vista centralizada para supervisar el avance.</p>
        </article>
      </section>

      <div className="text-center">
        <button onClick={onLogin} className="inline-flex items-center justify-center gap-3 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold px-7 py-3.5 transition-colors cursor-pointer">
          Iniciar sesión <ArrowRight className="w-5 h-5" />
        </button>
        <p className="mt-4 text-xs text-slate-500">Accede con tu cuenta para consultar y gestionar los planes de trabajo.</p>
      </div>
      <footer className="mt-12 text-center text-xs text-slate-600">PlanTrabajo · Gestión y supervisión de planes de trabajo</footer>
    </div>
  </main>
);
