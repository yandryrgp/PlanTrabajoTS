import React, { useState } from 'react';
import { 
  BarChart3, PieChart, Users, TrendingUp, CheckCircle, Clock, 
  AlertTriangle, XCircle, Briefcase, Calendar 
} from 'lucide-react';
import { SentPlan } from '../types';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';

interface BossAnalyticsViewProps {
  plans: SentPlan[];
}

export const BossAnalyticsView: React.FC<BossAnalyticsViewProps> = ({ plans }) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');

  // Extract unique months
  const months = Array.from(new Set(plans.map(p => p.plan.mes)));

  // Filter plans based on selected month (using latest version per specialist)
  const latestMap = new Map<string, SentPlan>();
  plans.forEach(sp => {
    if (selectedMonth !== 'ALL' && sp.plan.mes !== selectedMonth) return;
    const key = `${sp.sentBy}_${sp.plan.mes}`;
    if (!latestMap.has(key)) {
      latestMap.set(key, sp);
    } else {
      const existing = latestMap.get(key)!;
      if (new Date(sp.sentAt).getTime() > new Date(existing.sentAt).getTime()) {
        latestMap.set(key, sp);
      }
    }
  });

  const activePlans = Array.from(latestMap.values());

  // Metrics calculation
  const totalPlansCount = activePlans.length;
  let totalWorkDays = 0;
  let totalTasksCount = 0;
  
  const statusCounts = {
    Aprobado: 0,
    'Con Observaciones': 0,
    Enviado: 0,
    Rechazado: 0
  };

  const projectDurationMap: Record<string, number> = {};
  const specialistMetricsMap: Record<string, { days: number; tasks: number; projects: Set<string> }> = {};

  activePlans.forEach(sp => {
    const st = sp.status || 'Enviado';
    if (statusCounts[st] !== undefined) {
      statusCounts[st]++;
    } else {
      statusCounts.Enviado++;
    }

    if (!specialistMetricsMap[sp.sentBy]) {
      specialistMetricsMap[sp.sentBy] = { days: 0, tasks: 0, projects: new Set() };
    }

    sp.plan.tareas.forEach(t => {
      const d = parseDuration(t.dia);
      totalWorkDays += d;
      totalTasksCount++;

      // Project aggregation
      const projName = t.proyecto || 'Sin Proyecto';
      projectDurationMap[projName] = (projectDurationMap[projName] || 0) + d;

      // Specialist aggregation
      specialistMetricsMap[sp.sentBy].days += d;
      specialistMetricsMap[sp.sentBy].tasks += 1;
      specialistMetricsMap[sp.sentBy].projects.add(projName);
    });
  });

  const approvalRate = totalPlansCount > 0 
    ? Math.round((statusCounts.Aprobado / totalPlansCount) * 100) 
    : 0;

  const avgDaysPerPlan = totalPlansCount > 0 
    ? (totalWorkDays / totalPlansCount).toFixed(1) 
    : '0';

  // Sort projects by duration descending
  const sortedProjects = Object.entries(projectDurationMap).sort((a, b) => b[1] - a[1]);
  const maxProjectDays = sortedProjects[0]?.[1] || 1;

  // Specialists sorted by workload days
  const sortedSpecialists = Object.entries(specialistMetricsMap).sort((a, b) => b[1].days - a[1].days);
  const maxSpecialistDays = sortedSpecialists[0]?.[1]?.days || 1;

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* Month Selector Bar */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Analítica y Estadísticas Gerenciales
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Métricas de carga laboral, tiempo invertido por proyectos y cumplimiento de aprobación.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Calendar className="w-4 h-4 text-slate-400" />
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
          >
            <option value="ALL">Histórico Global (Todos los meses)</option>
            {months.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Planes Auditados
            </span>
            <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {totalPlansCount}
            </h4>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {totalTasksCount} tareas totales
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/70 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Tiempo Consolidado
            </span>
            <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {formatDurationTotal(totalWorkDays)}
            </h4>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              Promedio: {avgDaysPerPlan} d/plan
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Tasa de Aprobación
            </span>
            <h4 className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {approvalRate}%
            </h4>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {statusCounts.Aprobado} de {totalPlansCount} aprobados
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Especialistas Activos
            </span>
            <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {sortedSpecialists.length}
            </h4>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {sortedProjects.length} proyectos cubiertos
            </span>
          </div>
        </div>
      </section>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Project Distribution */}
        <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Distribución de Tiempo por Proyecto
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-400">{sortedProjects.length} proyectos</span>
          </div>

          <div className="space-y-3.5 pt-1">
            {sortedProjects.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No hay datos de proyectos para este período.</p>
            ) : (
              sortedProjects.map(([proj, days]) => {
                const pct = totalWorkDays > 0 ? Math.round((days / totalWorkDays) * 100) : 0;
                const barWidth = Math.max(4, Math.round((days / maxProjectDays) * 100));

                return (
                  <div key={proj} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{proj}</span>
                      <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                        <span className="text-blue-600 dark:text-blue-400 font-semibold">{formatDurationTotal(days)}</span>
                        <span className="text-[11px] text-slate-400">({pct}%)</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Workload by Specialist */}
        <section className="bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-3">
            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Carga Laboral por Especialista
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-400">{sortedSpecialists.length} especialistas</span>
          </div>

          <div className="space-y-3.5 pt-1">
            {sortedSpecialists.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No hay planes registrados para este período.</p>
            ) : (
              sortedSpecialists.map(([esp, data]) => {
                const barWidth = Math.max(4, Math.round((data.days / maxSpecialistDays) * 100));

                return (
                  <div key={esp} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-teal-600 dark:bg-teal-400 shrink-0" />
                        <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">{esp}</span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          · {data.tasks} tareas · {data.projects.size} proy.
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-teal-600 dark:text-teal-400 font-semibold shrink-0">
                        {formatDurationTotal(data.days)}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-teal-600 dark:bg-teal-500 h-full rounded-full transition-all duration-300"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

      </div>

      {/* Approval Status Compliance Distribution */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Estado de Cumplimiento y Aprobación
          </h4>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800">
          <div className="p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Aprobados</span>
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {statusCounts.Aprobado}
            </div>
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
              {totalPlansCount > 0 ? Math.round((statusCounts.Aprobado / totalPlansCount) * 100) : 0}% de los planes
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Con Observaciones</span>
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {statusCounts['Con Observaciones']}
            </div>
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
              {totalPlansCount > 0 ? Math.round((statusCounts['Con Observaciones'] / totalPlansCount) * 100) : 0}% requieren ajustes
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">Pendientes / Enviados</span>
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {statusCounts.Enviado}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              En espera de revisión
            </p>
          </div>

          <div className="p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">Rechazados</span>
              <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
              {statusCounts.Rechazado}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Requieren reenvío completo
            </p>
          </div>
        </div>
      </section>

    </div>
  );
};
