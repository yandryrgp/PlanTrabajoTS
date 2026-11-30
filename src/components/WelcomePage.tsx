import React from 'react';
import { ClipboardList, Users, Send, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react';

interface WelcomePageProps {
  onCreateAccount: () => void;
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ onCreateAccount }) => (
  <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center px-5 py-12">
    <div className="w-full max-w-5xl">
      <div className="flex justify-center mb-10">
        <div className="inline-block rounded-2xl bg-white px-5 py-3 shadow-xl">
          <img src="/plantrabajo-logo.svg" alt="PlanTrabajo — Planes mensuales de trabajo" className="w-full max-w-[650px] h-auto" />
        </div>
      </div>

      <section className="text-center max-w-3xl mx-auto mb-10">
        <p className="text-xs uppercase tracking-[0.28em] text-emerald-400 font-semibold mb-3">Plataforma de gestión organizacional</p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-4">Organiza, ejecuta y supervisa el trabajo</h1>
        <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
          PlanTrabajo centraliza la planificación mensual de los especialistas y facilita a la jefatura
          el seguimiento de las actividades, la revisión de resultados y la coordinación del equipo.
        </p>
      </section>

      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <ClipboardList className="w-7 h-7 text-emerald-400 mb-4" />
          <h2 className="font-semibold mb-2">Planes mensuales</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Crea y organiza tareas, fechas, prioridades y objetivos de cada mes.</p>
        </article>
        <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <Send className="w-7 h-7 text-indigo-400 mb-4" />
          <h2 className="font-semibold mb-2">Envío y revisión</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Envía los planes a la jefatura para su consulta y revisión.</p>
        </article>
        <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <Users className="w-7 h-7 text-sky-400 mb-4" />
          <h2 className="font-semibold mb-2">Trabajo en equipo</h2>
          <p className="text-sm text-slate-400 leading-relaxed">Cada especialista gestiona sus actividades y recibe tareas asignadas.</p>
        </article>
        <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <ShieldCheck className="w-7 h-7 text-violet-400 mb-4" />
          <h2 className="font-semibold mb-2">Supervisión</h2>
          <p className="text-sm text-slate-400 leading-relaxed">La jefatura dispone de una vista centralizada para supervisar el avance.</p>
        </article>
      </section>

      <div className="text-center">
        <button onClick={onCreateAccount} className="inline-flex items-center justify-center gap-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-7 py-3.5 shadow-lg shadow-emerald-950/40 transition-colors">
          Crear la primera cuenta <ArrowRight className="w-5 h-5" />
        </button>
        <p className="mt-4 text-xs text-slate-500 flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" /> El espacio de trabajo todavía no tiene usuarios registrados.</p>
      </div>
      <footer className="mt-12 text-center text-xs text-slate-600">PlanTrabajo · Gestión y supervisión de planes de trabajo</footer>
    </div>
  </main>
);
