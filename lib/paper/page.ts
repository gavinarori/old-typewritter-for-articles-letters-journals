/**
 * The sheet of paper, in inches. Every part of the app that touches paper —
 * the machine, the reading view, the printer — works from these numbers, so a
 * line always breaks in the same place wherever you look at it.
 */
export const PAGE = {
  width: 8.5,
  height: 11,
  cols: 52,
  /** Horizontal advance of one character. */
  pitch: 0.14,
  /** Baseline of the first typed row, measured from the top edge. */
  firstBaseline: 1.12,
  /** Baseline of the running head on page two onwards. */
  runningHead: 0.62,
  bottomMargin: 0.8,
} as const;

export const TEXT_WIDTH = PAGE.cols * PAGE.pitch;
export const LEFT_MARGIN = (PAGE.width - TEXT_WIDTH) / 2;

export type Spacing = "single" | "manuscript" | "open";

export const LINE_HEIGHT: Record<Spacing, number> = {
  single: 0.26,
  manuscript: 0.3,
  open: 0.37,
};

export function rowsPerPage(spacing: Spacing): number {
  const usable = PAGE.height - PAGE.bottomMargin - PAGE.firstBaseline;
  return Math.floor(usable / LINE_HEIGHT[spacing]) + 1;
}

export function baselineOf(row: number, spacing: Spacing): number {
  return PAGE.firstBaseline + row * LINE_HEIGHT[spacing];
}
