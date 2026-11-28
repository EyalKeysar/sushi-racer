/** Y axis from 0 with a gridline every `step`, widening the step only when it would crowd. */
export function niceAxis(max: number, step = 20, maxSteps = 12) {
  const size = step * Math.max(1, Math.ceil(max / (step * maxSteps)));
  const top = Math.max(size, Math.ceil(max / size) * size);
  return { top, ticks: Array.from({ length: top / size + 1 }, (_, i) => i * size) };
}
