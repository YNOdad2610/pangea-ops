export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  color: string;
  is_active: boolean;
};

export type ColumnType =
  | "text"
  | "status"
  | "person"
  | "date"
  | "priority"
  | "number"
  | "link"
  | "checkbox";

export type Label = { id: string; label: string; color: string };

export type Board = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  position: number;
  created_at: string;
};

export type BoardGroup = {
  id: string;
  board_id: string;
  name: string;
  color: string;
  position: number;
  collapsed: boolean;
};

export type BoardColumn = {
  id: string;
  board_id: string;
  name: string;
  type: ColumnType;
  settings: { labels?: Label[] };
  position: number;
  width: number;
};

export type CellValue = string | number | boolean | string[] | null;

export type Item = {
  id: string;
  board_id: string;
  group_id: string;
  name: string;
  values: Record<string, CellValue>;
  position: number;
  deal_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ItemUpdate = {
  id: string;
  item_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
};

export type Company = {
  id: string;
  name: string;
  domain: string | null;
  industry: string | null;
  size: string | null;
  notes: string | null;
  owner_id: string | null;
  created_at: string;
};

export type Contact = {
  id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  title: string | null;
  linkedin: string | null;
  company_id: string | null;
  owner_id: string | null;
  notes: string | null;
  created_at: string;
};

export type Stage = {
  id: string;
  name: string;
  color: string;
  position: number;
  is_won: boolean;
  is_lost: boolean;
};

export type Deal = {
  id: string;
  name: string;
  company_id: string | null;
  contact_id: string | null;
  stage_id: string;
  value: number;
  currency: string;
  expected_close: string | null;
  owner_id: string | null;
  position: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ActivityType = "note" | "call" | "email" | "meeting" | "task";

export type Activity = {
  id: string;
  type: ActivityType;
  body: string;
  deal_id: string | null;
  contact_id: string | null;
  company_id: string | null;
  author_id: string | null;
  due_at: string | null;
  done: boolean;
  created_at: string;
};
