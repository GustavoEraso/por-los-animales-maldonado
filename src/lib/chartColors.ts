/**
 * Brand colors for D3 charts.
 *
 * Charts need raw hex values because D3 writes them into SVG attributes, so
 * this module mirrors the Tailwind tokens in `globals.css`. Keep both files in
 * sync when the palette changes.
 */
export const CHART_COLORS = {
  ink: '#241f19',
  paper: '#f6efd8',
  paperLight: '#fffdf7',
  signal: '#e23a2e',
  sun: '#ffd21e',
  pink: '#ff9eb5',
  greenForest: '#3f7d2e',
  greenDark: '#28551f',
} as const;

/** Default palette used by line, bar and pie charts. */
export const CHART_PALETTE: string[] = [
  CHART_COLORS.greenForest,
  CHART_COLORS.greenDark,
  CHART_COLORS.sun,
  CHART_COLORS.signal,
  CHART_COLORS.paper,
  CHART_COLORS.pink,
];
