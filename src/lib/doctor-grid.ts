/** Grid for the doctor directory, sized to the real team so a small practice looks intentional. */
export function doctorGridClass(count: number): string {
  if (count <= 1) return "max-w-sm";
  if (count === 2) return "sm:grid-cols-2 lg:max-w-3xl";
  if (count === 3) return "sm:grid-cols-2 lg:grid-cols-3";
  return "sm:grid-cols-2 lg:grid-cols-4";
}
