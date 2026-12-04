const SPANISH_MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const SPANISH_MONTH_INDEX: Record<string, number> = {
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

export function getCurrentMonthLabel(date: Date = new Date()): string {
  const monthName = SPANISH_MONTH_NAMES[date.getMonth()] || 'Enero';
  return `${monthName} ${date.getFullYear()}`;
}

export function normalizeMonthLabel(label: string): string {
  return (label || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isSameMonthLabel(a: string, b: string): boolean {
  return normalizeMonthLabel(a) === normalizeMonthLabel(b);
}

export function parseSpanishMonthSortValue(label: string): number {
  const normalized = normalizeMonthLabel(label);
  if (!normalized) return 0;

  const yearMatch = normalized.match(/\b(20\d{2}|19\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 0;

  let month = 0;
  for (const [name, num] of Object.entries(SPANISH_MONTH_INDEX)) {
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
