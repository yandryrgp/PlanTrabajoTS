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
    <div className="space-y-6 animate-fadeIn">
      
      {/* Month Selector Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-500" />
            Panel de Analítica y Estadísticas Gerenciales
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Métricas de carga laboral, tiempo invertido por proyectos y cumplimiento de aprobación.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Histórico Global (Todos los meses)</option>
            {months.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Briefcase className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Planes Auditados</span>
            <h4 className="text-2xl font-bold text-slate-900 dark:text-white">{totalPlansCount}</h4>
            <span className="text-[11px] text-slate-400">{totalTasksCount} tareas totales</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Tiempo Consolidado</span>
            <h4 className="text-2xl font-bold text-slate-900 dark:text-white">{formatDurationTotal(totalWorkDays)}</h4>
            <span className="text-[11px] text-slate-400">Promedio: {avgDaysPerPlan} días/plan</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Tasa de Aprobación</span>
            <h4 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{approvalRate}%</h4>
            <span className="text-[11px] text-slate-400">{statusCounts.Aprobado} de {totalPlansCount} aprobados</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Especialistas Activos</span>
            <h4 className="text-2xl font-bold text-slate-900 dark:text-white">{sortedSpecialists.length}</h4>
            <span className="text-[11px] text-slate-400">{sortedProjects.length} proyectos cubiertos</span>
          </div>
        </div>

      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Project Distribution Bar Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-indigo-500" />
              Distribución de Tiempo por Proyecto
            </h4>
            <span className="text-xs text-slate-400">{sortedProjects.length} proyectos</span>
          </div>

          <div className="space-y-3.5 pt-2">
            {sortedProjects.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No hay datos de proyectos para este período.</p>
            ) : (
              sortedProjects.map(([proj, days]) => {
                const pct = totalWorkDays > 0 ? Math.round((days / totalWorkDays) * 100) : 0;
                const barWidth = Math.max(5, Math.round((days / maxProjectDays) * 100));

                return (
                  <div key={proj} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-700 dark:text-slate-300 truncate max-w-[240px]">{proj}</span>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-indigo-600 dark:text-indigo-400 font-bold">{formatDurationTotal(days)}</span>
                        <span className="text-[11px] text-slate-400">({pct}%)</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-indigo-500 to-violet-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Workload by Specialist Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-violet-500" />
              Carga Laboral por Especialista
            </h4>
            <span className="text-xs text-slate-400">{sortedSpecialists.length} especialistas</span>
          </div>

          <div className="space-y-3.5 pt-2">
            {sortedSpecialists.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No hay planes registrados para este período.</p>
            ) : (
              sortedSpecialists.map(([esp, data]) => {
                const barWidth = Math.max(5, Math.round((data.days / maxSpecialistDays) * 100));

                return (
                  <div key={esp} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-violet-500"></span>
                        <span className="text-slate-800 dark:text-slate-200 font-semibold">{esp}</span>
                        <span className="text-[10px] text-slate-400">({data.tasks} tareas · {data.projects.size} proyectos)</span>
                      </div>
                      <span className="font-mono text-violet-600 dark:text-violet-400 font-bold">{formatDurationTotal(data.days)}</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-violet-500 to-fuchsia-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Approval Status Compliance Distribution */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
        <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-500" />
          Estado de Cumplimiento y Aprobación
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Aprobados</span>
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-800 dark:text-emerald-200">{statusCounts.Aprobado}</div>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-1">
              {totalPlansCount > 0 ? Math.round((statusCounts.Aprobado / totalPlansCount) * 100) : 0}% de los planes
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/60">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Con Observaciones</span>
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-800 dark:text-amber-200">{statusCounts['Con Observaciones']}</div>
            <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-1">
              {totalPlansCount > 0 ? Math.round((statusCounts['Con Observaciones'] / totalPlansCount) * 100) : 0}% requieren ajustes
            </p>
          </div>

          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">Pendientes / Enviados</span>
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="text-2xl font-bold text-blue-800 dark:text-blue-200">{statusCounts.Enviado}</div>
            <p className="text-[11px] text-blue-600/80 dark:text-blue-400/80 mt-1">
              En espera de revisión
            </p>
          </div>

          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/60">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">Rechazados</span>
              <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="text-2xl font-bold text-rose-800 dark:text-rose-200">{statusCounts.Rechazado}</div>
            <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1">
              Requieren reenvío completo
            </p>
          </div>

        </div>
      </div>

    </div>
  );
};
