import type { ColumnType, Label } from "./types";

export const STATUS_LABELS: Label[] = [
  { id: "todo", label: "Not started", color: "#c4c4c4" },
  { id: "working", label: "Working on it", color: "#fdab3d" },
  { id: "stuck", label: "Stuck", color: "#e2445c" },
  { id: "done", label: "Done", color: "#00c875" },
];

export const PRIORITY_LABELS: Label[] = [
  { id: "low", label: "Low", color: "#579bfc" },
  { id: "medium", label: "Medium", color: "#5559df" },
  { id: "high", label: "High", color: "#401694" },
  { id: "critical", label: "Critical ⚠️", color: "#333333" },
];

export const GROUP_COLORS = [
  "#579bfc",
  "#a25ddc",
  "#00c875",
  "#fdab3d",
  "#e2445c",
  "#037f4c",
  "#ff642e",
  "#9cd326",
];

export const COLUMN_TYPES: { type: ColumnType; label: string }[] = [
  { type: "status", label: "Status" },
  { type: "person", label: "Person" },
  { type: "date", label: "Date" },
  { type: "priority", label: "Priority" },
  { type: "text", label: "Text" },
  { type: "number", label: "Numbers" },
  { type: "link", label: "Link" },
  { type: "checkbox", label: "Checkbox" },
];

export function defaultSettings(type: ColumnType) {
  if (type === "status") return { labels: STATUS_LABELS };
  if (type === "priority") return { labels: PRIORITY_LABELS };
  return {};
}

export const BOARD_TEMPLATES: Record<
  string,
  { label: string; groups: string[]; columns: { name: string; type: ColumnType }[] }
> = {
  project: {
    label: "Project",
    groups: ["This week", "Next week", "Backlog"],
    columns: [
      { name: "Owner", type: "person" },
      { name: "Status", type: "status" },
      { name: "Due date", type: "date" },
      { name: "Priority", type: "priority" },
      { name: "Notes", type: "text" },
    ],
  },
  content: {
    label: "Content calendar",
    groups: ["Ideas", "In production", "Published"],
    columns: [
      { name: "Owner", type: "person" },
      { name: "Status", type: "status" },
      { name: "Publish date", type: "date" },
      { name: "Channel", type: "text" },
      { name: "Link", type: "link" },
    ],
  },
  blank: {
    label: "Blank",
    groups: ["Group 1"],
    columns: [{ name: "Status", type: "status" }],
  },
};

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function formatMoney(value: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value || 0);
  } catch {
    return `${currency} ${Math.round(value || 0).toLocaleString()}`;
  }
}
