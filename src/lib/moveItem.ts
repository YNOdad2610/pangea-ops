import type { BoardColumn, CellValue } from "./types";

/**
 * Map an item's values from one board's columns to another's.
 * A value carries over when the target board has a column with the same name (case-insensitive)
 * and the same type. Status/priority labels are matched by id first, then by label text.
 * Returns the new values plus the names of source columns whose values could not be carried.
 */
export function mapValuesToBoard(
  values: Record<string, CellValue>,
  from: BoardColumn[],
  to: BoardColumn[]
): { values: Record<string, CellValue>; carried: string[]; dropped: string[] } {
  const out: Record<string, CellValue> = {};
  const carried: string[] = [];
  const dropped: string[] = [];
  const norm = (s: string) => s.trim().toLowerCase();

  for (const src of from) {
    const v = values[src.id];
    if (v == null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    const tgt = to.find((c) => norm(c.name) === norm(src.name) && c.type === src.type);
    if (!tgt) {
      dropped.push(src.name);
      continue;
    }
    if (src.type === "status" || src.type === "priority") {
      const srcLabel = (src.settings.labels ?? []).find((l) => l.id === v);
      const tgtLabels = tgt.settings.labels ?? [];
      const match =
        tgtLabels.find((l) => l.id === v) ??
        (srcLabel ? tgtLabels.find((l) => norm(l.label) === norm(srcLabel.label)) : undefined);
      if (!match) {
        dropped.push(src.name);
        continue;
      }
      out[tgt.id] = match.id;
    } else {
      out[tgt.id] = v;
    }
    carried.push(src.name);
  }
  return { values: out, carried, dropped };
}
