import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';
import {
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  FolderKanban,
  Layers,
  RotateCcw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { SentPlan } from '../types';
import { parseDuration, formatDurationTotal } from '../utils/durationParser';

interface DashboardViewProps {
  plans: SentPlan[];
}

type MonthlyMetric = 'proyectos' | 'dias' | 'tareas';

const SPANISH_MONTHS: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  setiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const SPECIALIST_PALETTE = [
  '#0D9488', // Deep Teal
  '#2563EB', // Cobalt
  '#D97706', // Amber
  '#059669', // Emerald
  '#0284C7', // Sky
  '#E11D48', // Rose
  '#4F46E5', // Indigo
  '#65A30D', // Lime
];

function parseMonthSortValue(label: string): number {
  const normalized = label.trim().toLowerCase();
  const yearMatch = normalized.match(/\b(20\d{2}|19\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 2000;

  let month = 0;
  for (const [name, num] of Object.entries(SPANISH_MONTHS)) {
    if (normalized.includes(name)) {
      month = num;
      break;
    }
  }
  if (month === 0) {
    const numMatch = normalized.match(/\b(1[0-2]|0?[1-9])\b/);
    if (numMatch) month = Number(numMatch[1]);
  }
  return year * 100 + month;
}

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, any>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
  unitLabel?: string;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, unitLabel }) => {
  if (!active || !payload || payload.length === 0) return null;
  const rowMeta = payload[0]?.payload;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0E1420]/95 px-3.5 py-2.5 shadow-lg text-xs max-w-xs">
      <p className="font-display font-bold text-slate-900 dark:text-white mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name || idx}`} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#0D9488' }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
              {entry.value}
              {unitLabel ? ` ${unitLabel}` : ''}
            </span>
          </div>
        ))}
      </div>
      {rowMeta && Array.isArray(rowMeta.projectNames) && rowMeta.projectNames.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Proyectos asignados ({rowMeta.projectNames.length}):
          </span>
          <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
            {rowMeta.projectNames.slice(0, 5).join(' · ')}
            {rowMeta.projectNames.length > 5 ? ` (+${rowMeta.projectNames.length - 5} más)` : ''}
          </p>
        </div>
      )}
      {rowMeta && Array.isArray(rowMeta.specialistNames) && rowMeta.specialistNames.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
            Especialistas participantes ({rowMeta.specialistNames.length}):
          </span>
          <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
            {rowMeta.specialistNames.slice(0, 6).join(' · ')}
            {rowMeta.specialistNames.length > 6 ? ` (+${rowMeta.specialistNames.length - 6} más)` : ''}
          </p>
          {(rowMeta.tareas !== undefined || rowMeta.dias !== undefined) && (
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
              {rowMeta.tareas} tareas · {rowMeta.dias} días
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({ plans }) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL');
  const [selectedSpecialist, setSelectedSpecialist] = useState<string>('ALL');
  const [monthlyMetric, setMonthlyMetric] = useState<MonthlyMetric>('proyectos');
  const [projectMonthOverride, setProjectMonthOverride] = useState<string | null>(null);

  // Keep only the latest submitted version per (specialist, month) pair
  const latestPlans = useMemo(() => {
    const map = new Map<string, SentPlan>();
    plans.forEach((sp) => {
      const key = `${sp.sentBy}__${sp.plan.mes}`;
      const existing = map.get(key);
      if (!existing || new Date(sp.sentAt).getTime() > new Date(existing.sentAt).getTime()) {
        map.set(key, sp);
      }
    });
    return Array.from(map.values());
  }, [plans]);

  const availableMonths = useMemo(() => {
    return Array.from(new Set(latestPlans.map((p) => p.plan.mes))).sort(
      (a, b) => parseMonthSortValue(a) - parseMonthSortValue(b)
    );
  }, [latestPlans]);

  const availableSpecialists = useMemo(() => {
    return Array.from(new Set(latestPlans.map((p) => p.sentBy))).sort((a, b) =>
      a.localeCompare(b, 'es')
    );
  }, [latestPlans]);

  const filteredPlans = useMemo(() => {
    return latestPlans.filter((sp) => {
      if (selectedMonth !== 'ALL' && sp.plan.mes !== selectedMonth) return false;
      if (selectedSpecialist !== 'ALL' && sp.sentBy !== selectedSpecialist) return false;
      return true;
    });
  }, [latestPlans, selectedMonth, selectedSpecialist]);

  // Specialist summary & projects per specialist dataset
  const specialistChartData = useMemo(() => {
    const map = new Map<
      string,
      {
        especialista: string;
        proyectosSet: Set<string>;
        mesesSet: Set<string>;
        tareas: number;
        dias: number;
        aprobados: number;
        planes: number;
      }
    >();

    filteredPlans.forEach((sp) => {
      const entry = map.get(sp.sentBy) || {
        especialista: sp.sentBy,
        proyectosSet: new Set<string>(),
        mesesSet: new Set<string>(),
        tareas: 0,
        dias: 0,
        aprobados: 0,
        planes: 0,
      };

      entry.mesesSet.add(sp.plan.mes);
      entry.planes += 1;
      if (sp.status === 'Aprobado') entry.aprobados += 1;

      sp.plan.tareas.forEach((t) => {
        const projectName = (t.proyecto || 'Sin proyecto').trim() || 'Sin proyecto';
        entry.proyectosSet.add(projectName);
        entry.tareas += 1;
        entry.dias += parseDuration(t.dia);
      });

      map.set(sp.sentBy, entry);
    });

    return Array.from(map.values())
      .map((item) => ({
        especialista: item.especialista,
        shortName:
          item.especialista.length > 18
            ? `${item.especialista.slice(0, 16)}…`
            : item.especialista,
        proyectos: item.proyectosSet.size,
        projectNames: Array.from(item.proyectosSet).sort((a, b) => a.localeCompare(b, 'es')),
        meses: item.mesesSet.size,
        tareas: item.tareas,
        dias: Number(item.dias.toFixed(1)),
        aprobados: item.aprobados,
        planes: item.planes,
        tasaAprobacion: item.planes > 0 ? Math.round((item.aprobados / item.planes) * 100) : 0,
      }))
      .sort((a, b) => b.proyectos - a.proyectos || b.dias - a.dias);
  }, [filteredPlans]);

  // Monthly performance timeline across specialists
  const { monthlyData, activeSeriesSpecialists } = useMemo(() => {
    const monthBuckets = new Map<
      string,
      {
        mes: string;
        totalProyectosSet: Set<string>;
        totalTareas: number;
        totalDias: number;
        aprobados: number;
        planes: number;
        bySpecialist: Record<string, { proyectos: Set<string>; dias: number; tareas: number }>;
      }
    >();

    const specialistsInSeries = new Set<string>();

    filteredPlans.forEach((sp) => {
      specialistsInSeries.add(sp.sentBy);
      const bucket = monthBuckets.get(sp.plan.mes) || {
        mes: sp.plan.mes,
        totalProyectosSet: new Set<string>(),
        totalTareas: 0,
        totalDias: 0,
        aprobados: 0,
        planes: 0,
        bySpecialist: {},
      };

      bucket.planes += 1;
      if (sp.status === 'Aprobado') bucket.aprobados += 1;

      if (!bucket.bySpecialist[sp.sentBy]) {
        bucket.bySpecialist[sp.sentBy] = {
          proyectos: new Set<string>(),
          dias: 0,
          tareas: 0,
        };
      }

      sp.plan.tareas.forEach((t) => {
        const projectName = (t.proyecto || 'Sin proyecto').trim() || 'Sin proyecto';
        const d = parseDuration(t.dia);
        bucket.totalProyectosSet.add(projectName);
        bucket.totalTareas += 1;
        bucket.totalDias += d;

        bucket.bySpecialist[sp.sentBy].proyectos.add(projectName);
        bucket.bySpecialist[sp.sentBy].tareas += 1;
        bucket.bySpecialist[sp.sentBy].dias += d;
      });

      monthBuckets.set(sp.plan.mes, bucket);
    });

    const sortedSpecialists = Array.from(specialistsInSeries).sort((a, b) =>
      a.localeCompare(b, 'es')
    );

    const rows = Array.from(monthBuckets.values())
      .sort((a, b) => parseMonthSortValue(a.mes) - parseMonthSortValue(b.mes))
      .map((bucket) => {
        const row: Record<string, any> = {
          mes: bucket.mes,
          totalProyectos: bucket.totalProyectosSet.size,
          totalTareas: bucket.totalTareas,
          totalDias: Number(bucket.totalDias.toFixed(1)),
          cumplimiento: bucket.planes > 0 ? Math.round((bucket.aprobados / bucket.planes) * 100) : 0,
        };

        sortedSpecialists.forEach((esp) => {
          const espData = bucket.bySpecialist[esp];
          if (!espData) {
            row[esp] = 0;
          } else if (monthlyMetric === 'proyectos') {
            row[esp] = espData.proyectos.size;
          } else if (monthlyMetric === 'dias') {
            row[esp] = Number(espData.dias.toFixed(1));
          } else {
            row[esp] = espData.tareas;
          }
        });

        return row;
      });

    return { monthlyData: rows, activeSeriesSpecialists: sortedSpecialists };
  }, [filteredPlans, monthlyMetric]);

  const effectiveProjectMonth = useMemo(() => {
    if (selectedMonth !== 'ALL') return selectedMonth;
    if (projectMonthOverride && (projectMonthOverride === 'ALL' || availableMonths.includes(projectMonthOverride))) {
      return projectMonthOverride;
    }
    return availableMonths[availableMonths.length - 1] || 'ALL';
  }, [selectedMonth, projectMonthOverride, availableMonths]);

  // Projects ranked by distinct specialist participation for the selected month
  const projectParticipationData = useMemo(() => {
    const map = new Map<
      string,
      {
        proyecto: string;
        especialistasSet: Set<string>;
        tareas: number;
        dias: number;
      }
    >();

    latestPlans.forEach((sp) => {
      if (effectiveProjectMonth !== 'ALL' && sp.plan.mes !== effectiveProjectMonth) return;
      if (selectedSpecialist !== 'ALL' && sp.sentBy !== selectedSpecialist) return;

      sp.plan.tareas.forEach((t) => {
        const projectName = (t.proyecto || 'Sin proyecto').trim() || 'Sin proyecto';
        const entry = map.get(projectName) || {
          proyecto: projectName,
          especialistasSet: new Set<string>(),
          tareas: 0,
          dias: 0,
        };
        entry.especialistasSet.add(sp.sentBy);
        entry.tareas += 1;
        entry.dias += parseDuration(t.dia);
        map.set(projectName, entry);
      });
    });

    return Array.from(map.values())
      .map((item) => ({
        proyecto: item.proyecto,
        shortProject: item.proyecto.length > 26 ? `${item.proyecto.slice(0, 24)}…` : item.proyecto,
        especialistas: item.especialistasSet.size,
        specialistNames: Array.from(item.especialistasSet).sort((a, b) => a.localeCompare(b, 'es')),
        tareas: item.tareas,
        dias: Number(item.dias.toFixed(1)),
      }))
      .sort((a, b) => b.especialistas - a.especialistas || b.tareas - a.tareas || b.dias - a.dias);
  }, [latestPlans, effectiveProjectMonth, selectedSpecialist]);

  // Consolidated KPI figures
  const summaryStats = useMemo(() => {
    const distinctProjects = new Set<string>();
    let totalDays = 0;
    let totalTasks = 0;
    let approvedCount = 0;

    filteredPlans.forEach((sp) => {
      if (sp.status === 'Aprobado') approvedCount += 1;
      sp.plan.tareas.forEach((t) => {
        distinctProjects.add((t.proyecto || 'Sin proyecto').trim() || 'Sin proyecto');
        totalTasks += 1;
        totalDays += parseDuration(t.dia);
      });
    });

    const specialistCount = specialistChartData.length;
    const avgProjects =
      specialistCount > 0
        ? (
            specialistChartData.reduce((acc, s) => acc + s.proyectos, 0) / specialistCount
          ).toFixed(1)
        : '0.0';
    const approvalRate =
      filteredPlans.length > 0 ? Math.round((approvedCount / filteredPlans.length) * 100) : 0;

    return {
      specialistCount,
      distinctProjectsCount: distinctProjects.size,
      avgProjects,
      totalDays,
      totalTasks,
      approvedCount,
      approvalRate,
    };
  }, [filteredPlans, specialistChartData]);

  const metricMeta: Record<MonthlyMetric, { label: string; unit: string; subtitle: string }> = {
    proyectos: {
      label: 'Proyectos',
      unit: 'proy.',
      subtitle: 'Cantidad de proyectos distintos atendidos por especialista cada mes',
    },
    dias: {
      label: 'Días Planificados',
      unit: 'días',
      subtitle: 'Carga de días comprometidos por especialista a lo largo de los meses',
    },
    tareas: {
      label: 'Tareas',
      unit: 'tareas',
      subtitle: 'Volumen mensual de actividades registradas por cada especialista',
    },
  };

  const hasActiveFilters = selectedMonth !== 'ALL' || selectedSpecialist !== 'ALL';

  const resetFilters = () => {
    setSelectedMonth('ALL');
    setSelectedSpecialist('ALL');
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header & Interactive Filters */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Panel de Rendimiento Mensual por Especialista
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Seguimiento visual del número de proyectos por especialista y su evolución mensual.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              aria-label="Filtrar por mes"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
            >
              <option value="ALL">Todos los meses ({availableMonths.length})</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              aria-label="Filtrar por especialista"
              value={selectedSpecialist}
              onChange={(e) => setSelectedSpecialist(e.target.value)}
              className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/25"
            >
              <option value="ALL">Todos los especialistas ({availableSpecialists.length})</option>
              {availableSpecialists.map((esp) => (
                <option key={esp} value={esp}>
                  {esp}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restablecer
            </button>
          )}
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800">
          <div className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200/70 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                Proyectos Activos
              </span>
              <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {summaryStats.distinctProjectsCount}
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                Promedio {summaryStats.avgProjects} por especialista
              </span>
            </div>
          </div>

          <div className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                Especialistas Evaluados
              </span>
              <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {summaryStats.specialistCount}
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {filteredPlans.length} planes recibidos
              </span>
            </div>
          </div>

          <div className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/70 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                Carga Consolidada
              </span>
              <h4 className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {formatDurationTotal(summaryStats.totalDays)}
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {summaryStats.totalTasks} tareas planificadas
              </span>
            </div>
          </div>

          <div className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
                Tasa de Aprobación
              </span>
              <h4 className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {summaryStats.approvalRate}%
              </h4>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {summaryStats.approvedCount} de {filteredPlans.length} aprobados
              </span>
            </div>
          </div>
        </div>
      </section>

      {filteredPlans.length === 0 ? (
        <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 mx-auto flex items-center justify-center text-slate-400">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h4 className="font-display text-sm font-bold text-slate-800 dark:text-slate-200">
            Sin datos de rendimiento para mostrar
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {hasActiveFilters
              ? 'No hay planes enviados que coincidan con los filtros seleccionados.'
              : 'Las gráficas de rendimiento y proyectos por especialista aparecerán aquí cuando los especialistas envíen sus planes mensuales.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ver todos los registros
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Chart 1: Number of Projects per Specialist */}
            <section className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FolderKanban className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                    Número de Proyectos por Especialista
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Proyectos distintos atendidos por cada especialista en el período
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {specialistChartData.length} especialistas
                </span>
              </div>

              <div className="h-[310px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={specialistChartData}
                    margin={{ top: 10, right: 16, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148, 163, 184, 0.22)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      interval={0}
                      angle={specialistChartData.length > 5 ? -20 : 0}
                      textAnchor={specialistChartData.length > 5 ? 'end' : 'middle'}
                      height={specialistChartData.length > 5 ? 54 : 32}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(13, 148, 136, 0.08)' }}
                      content={<ChartTooltip unitLabel="proyectos" />}
                    />
                    <Bar
                      dataKey="proyectos"
                      name="Proyectos"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    >
                      {specialistChartData.map((entry, idx) => (
                        <Cell
                          key={entry.especialista}
                          fill={SPECIALIST_PALETTE[idx % SPECIALIST_PALETTE.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Chart 2: Monthly Performance of Specialists */}
            <section className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    Rendimiento Mensual de Especialistas
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {metricMeta[monthlyMetric].subtitle}
                  </p>
                </div>

                {/* Interactive Segmented Metric Selector */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl shrink-0 self-start">
                  {(['proyectos', 'dias', 'tareas'] as MonthlyMetric[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonthlyMetric(m)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        monthlyMetric === m
                          ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {metricMeta[m].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[310px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  {monthlyData.length > 1 ? (
                    <LineChart
                      data={monthlyData}
                      margin={{ top: 10, right: 16, left: -12, bottom: 12 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="mes"
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      />
                      <YAxis
                        allowDecimals={monthlyMetric === 'dias'}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<ChartTooltip unitLabel={metricMeta[monthlyMetric].unit} />} />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                      {activeSeriesSpecialists.map((esp, idx) => (
                        <Line
                          key={esp}
                          type="monotone"
                          dataKey={esp}
                          name={esp}
                          stroke={SPECIALIST_PALETTE[idx % SPECIALIST_PALETTE.length]}
                          strokeWidth={2.5}
                          dot={{ r: 4, strokeWidth: 2 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  ) : (
                    <BarChart
                      data={monthlyData}
                      margin={{ top: 10, right: 16, left: -12, bottom: 12 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.22)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="mes"
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      />
                      <YAxis
                        allowDecimals={monthlyMetric === 'dias'}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<ChartTooltip unitLabel={metricMeta[monthlyMetric].unit} />} />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                      {activeSeriesSpecialists.map((esp, idx) => (
                        <Bar
                          key={esp}
                          dataKey={esp}
                          name={esp}
                          fill={SPECIALIST_PALETTE[idx % SPECIALIST_PALETTE.length]}
                          radius={[6, 6, 0, 0]}
                          maxBarSize={42}
                        />
                      ))}
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Row 2: Monthly Projects with Highest Specialist Participation + Tasks/Days */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Chart 3 (New): Monthly Projects with Highest Specialist Participation */}
            <section className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                    Proyectos con Mayor Participación de Especialistas
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Ranking del mes según cantidad de especialistas distintos asignados a cada proyecto
                  </p>
                </div>

                {selectedMonth === 'ALL' && availableMonths.length > 0 && (
                  <select
                    aria-label="Mes de participación por proyecto"
                    value={effectiveProjectMonth}
                    onChange={(e) => setProjectMonthOverride(e.target.value)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 shrink-0 self-start"
                  >
                    {availableMonths.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                    <option value="ALL">Todos los meses</option>
                  </select>
                )}
              </div>

              {projectParticipationData.length === 0 ? (
                <div className="h-[280px] flex items-center justify-center text-xs text-slate-400">
                  No hay proyectos registrados para este mes.
                </div>
              ) : (
                <div
                  className="w-full min-w-0"
                  style={{ height: Math.max(280, Math.min(440, projectParticipationData.length * 46 + 44)) }}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={projectParticipationData}
                      layout="vertical"
                      margin={{ top: 6, right: 20, left: 8, bottom: 6 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(148, 163, 184, 0.22)"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortProject"
                        width={160}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(13, 148, 136, 0.08)' }}
                        content={<ChartTooltip unitLabel="especialistas" />}
                      />
                      <Bar
                        dataKey="especialistas"
                        name="Especialistas"
                        radius={[0, 6, 6, 0]}
                        maxBarSize={28}
                      >
                        {projectParticipationData.map((entry, idx) => (
                          <Cell
                            key={entry.proyecto}
                            fill={SPECIALIST_PALETTE[idx % SPECIALIST_PALETTE.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Chart 4: Tasks vs Planned Days per Specialist */}
            <section className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3.5">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    Volumen de Tareas y Días por Especialista
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Comparativa entre actividades asignadas y tiempo invertido
                  </p>
                </div>
              </div>

              <div className="h-[290px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={specialistChartData}
                    margin={{ top: 10, right: 12, left: -14, bottom: 20 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148, 163, 184, 0.22)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(148, 163, 184, 0.3)' }}
                      interval={0}
                      angle={specialistChartData.length > 4 ? -20 : 0}
                      textAnchor={specialistChartData.length > 4 ? 'end' : 'middle'}
                      height={specialistChartData.length > 4 ? 54 : 32}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }} />
                    <Bar
                      dataKey="tareas"
                      name="Tareas"
                      fill="#2563EB"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      dataKey="dias"
                      name="Días"
                      fill="#0D9488"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Detail Table: Specialist Project Coverage */}
          <div>
            <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Detalle de Cobertura por Especialista
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Desglose exacto de proyectos, tareas, días y porcentaje de aprobación
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {specialistChartData.length} registros
                </span>
              </div>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#0E1420] text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-4">Especialista</th>
                      <th className="py-2.5 px-4 text-right">Proyectos</th>
                      <th className="py-2.5 px-4 text-right">Tareas</th>
                      <th className="py-2.5 px-4 text-right">Días</th>
                      <th className="py-2.5 px-4 text-right">Aprobación</th>
                      <th className="py-2.5 px-4">Proyectos Cubiertos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                    {specialistChartData.map((row) => (
                      <tr
                        key={row.especialista}
                        className="hover:bg-teal-50/30 dark:hover:bg-teal-950/15 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.especialista}
                          <span className="block text-[11px] font-normal text-slate-400 font-mono tabular-nums">
                            {row.meses} {row.meses === 1 ? 'mes' : 'meses'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-teal-600 dark:text-teal-400">
                          {row.proyectos}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {row.tareas}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {formatDurationTotal(row.dias)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              row.tasaAprobacion >= 75
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : row.tasaAprobacion > 0
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {row.tasaAprobacion}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">
                          <span className="line-clamp-2 leading-relaxed">
                            {row.projectNames.join(' · ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
