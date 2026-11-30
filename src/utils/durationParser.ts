/**
 * Parses duration strings like "1", "0.5", "0,5", "1/2", "3/4", "1 1/2" into numerical values for summation.
 */
export function parseDuration(input: string): number {
  if (!input || typeof input !== 'string') return 0;
  const clean = input.trim().replace(',', '.');
  
  if (clean === '') return 0;

  // Check for mixed number e.g. "1 1/2" or "1 1/4"
  const mixedMatch = clean.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseFloat(mixedMatch[1]);
    const num = parseFloat(mixedMatch[2]);
    const den = parseFloat(mixedMatch[3]);
    if (den !== 0) {
      return whole + (num / den);
    }
  }

  // Check for fraction e.g. "1/2", "3/4"
  const fracMatch = clean.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = parseFloat(fracMatch[1]);
    const den = parseFloat(fracMatch[2]);
    if (den !== 0) {
      return num / den;
    }
  }

  // Standard float
  const val = parseFloat(clean);
  return isNaN(val) ? 0 : val;
}

export function formatDurationTotal(total: number): string {
  if (total === 0) return '0 días';
  // If whole number
  if (Number.isInteger(total)) {
    return `${total} ${total === 1 ? 'día' : 'días'}`;
  }
  // Check common fractions
  const remainder = total % 1;
  const whole = Math.floor(total);
  
  if (Math.abs(remainder - 0.5) < 0.01) {
    return whole > 0 ? `${whole} 1/2 días` : '1/2 día';
  }
  if (Math.abs(remainder - 0.25) < 0.01) {
    return whole > 0 ? `${whole} 1/4 días` : '1/4 día';
  }
  if (Math.abs(remainder - 0.75) < 0.01) {
    return whole > 0 ? `${whole} 3/4 días` : '3/4 día';
  }

  return `${total.toFixed(2)} días`;
}
