"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { GROUP_COLORS, defaultSettings } from "@/lib/defaults";
import { mapValuesToBoard } from "@/lib/moveItem";
import type { Board, BoardColumn, BoardGroup, CellValue, ColumnType, Item, Label } from "@/lib/types";

export function useBoard(boardId: string) {
  const [board, setBoard] = useState<Board | null>(null);
  const [groups, setGroups] = useState<BoardGroup[]>([]);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(0); // skip realtime refetches while our own writes are in flight

  const load = useCallback(async () => {
    const sb = supabase();
    const [b, g, c, i] = await Promise.all([
      sb.from("boards").select("*").eq("id", boardId).maybeSingle(),
      sb.from("board_groups").select("*").eq("board_id", boardId).order("position"),
      sb.from("board_columns").select("*").eq("board_id", boardId).order("position"),
      sb.from("items").select("*").eq("board_id", boardId).order("position"),
    ]);
    if (b.error || !b.data) setError(b.error?.message ?? "Board not found");
    setBoard(b.data as Board);
    setGroups((g.data as BoardGroup[]) ?? []);
    setColumns((c.data as BoardColumn[]) ?? []);
    setItems((i.data as Item[]) ?? []);
    setLoading(false);
  }, [boardId]);

  useEffect(() => {
    load();
    const sb = supabase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refetch = () => {
      if (pending.current > 0) return;
      clearTimeout(timer);
      timer = setTimeout(load, 250);
    };
    const filter = `board_id=eq.${boardId}`;
    const channel = sb
      .channel(`board-${boardId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "items", filter }, refetch)
      .on("postgres_changes", { event: "*", schema: "public", table: "board_groups", filter }, refetch)
      .on("postgres_changes", { event: "*", schema: "public", table: "board_columns", filter }, refetch)
      .subscribe();
    return () => {
      clearTimeout(timer);
      sb.removeChannel(channel);
    };
  }, [boardId, load]);

  async function run<R extends { error: { message: string } | null }>(p: PromiseLike<R>): Promise<R> {
    pending.current++;
    try {
      const res = await p;
      if (res.error) {
        alert(res.error.message);
        await load();
      }
      return res;
    } finally {
      pending.current--;
    }
  }

  const sb = () => supabase();

  // ── Board ──
  const updateBoard = (patch: Partial<Board>) => {
    setBoard((b) => (b ? { ...b, ...patch } : b));
    return run(sb().from("boards").update(patch).eq("id", boardId)).then(() =>
      window.dispatchEvent(new Event("boards-changed"))
    );
  };

  const deleteBoard = () => run(sb().from("boards").delete().eq("id", boardId));

  // ── Groups ──
  const addGroup = async (name = "New group") => {
    const position = Math.min(0, ...groups.map((g) => g.position)) - 1; // new groups go on top, like Monday
    const color = GROUP_COLORS[groups.length % GROUP_COLORS.length];
    const res = await run(
      sb().from("board_groups").insert({ board_id: boardId, name, color, position }).select().single()
    );
    if (res.data) setGroups((gs) => [res.data as BoardGroup, ...gs]);
  };

  const updateGroup = (id: string, patch: Partial<BoardGroup>) => {
    setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
    return run(sb().from("board_groups").update(patch).eq("id", id));
  };

  const deleteGroup = (id: string) => {
    setGroups((gs) => gs.filter((g) => g.id !== id));
    setItems((is) => is.filter((i) => i.group_id !== id));
    return run(sb().from("board_groups").delete().eq("id", id));
  };

  // ── Columns ──
  const addColumn = async (type: ColumnType, name: string) => {
    const position = Math.max(0, ...columns.map((c) => c.position)) + 1;
    const res = await run(
      sb()
        .from("board_columns")
        .insert({
          board_id: boardId,
          name,
          type,
          settings: defaultSettings(type),
          position,
          width: type === "text" ? 220 : 150,
        })
        .select()
        .single()
    );
    if (res.data) setColumns((cs) => [...cs, res.data as BoardColumn]);
  };

  const updateColumn = (id: string, patch: Partial<BoardColumn>) => {
    setColumns((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    return run(sb().from("board_columns").update(patch).eq("id", id));
  };

  const setColumnLabels = (id: string, labels: Label[]) => {
    const col = columns.find((c) => c.id === id);
    return updateColumn(id, { settings: { ...(col?.settings ?? {}), labels } });
  };

  const deleteColumn = (id: string) => {
    setColumns((cs) => cs.filter((c) => c.id !== id));
    return run(sb().from("board_columns").delete().eq("id", id));
  };

  const moveColumn = (id: string, dir: -1 | 1) => {
    const sorted = [...columns].sort((a, b) => a.position - b.position);
    const idx = sorted.findIndex((c) => c.id === id);
    const other = sorted[idx + dir];
    if (!other) return;
    const a = sorted[idx];
    updateColumn(a.id, { position: other.position });
    updateColumn(other.id, { position: a.position });
  };

  // ── Items ──
  const addItem = async (groupId: string, name: string, values: Record<string, CellValue> = {}) => {
    const inGroup = items.filter((i) => i.group_id === groupId);
    const position = Math.max(0, ...inGroup.map((i) => i.position)) + 1;
    const res = await run(
      sb()
        .from("items")
        .insert({ board_id: boardId, group_id: groupId, name, values, position })
        .select()
        .single()
    );
    if (res.data) setItems((is) => [...is, res.data as Item]);
    return res.data as Item | undefined;
  };

  const updateItem = (id: string, patch: Partial<Item>) => {
    setItems((is) => is.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    return run(sb().from("items").update(patch).eq("id", id));
  };

  const setValue = (itemId: string, columnId: string, value: CellValue) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) return;
    const values = { ...item.values, [columnId]: value };
    return updateItem(itemId, { values });
  };

  const deleteItem = (id: string) => {
    setItems((is) => is.filter((i) => i.id !== id));
    return run(sb().from("items").delete().eq("id", id));
  };

  /** Move an item to another board/group. Updates and the CRM link stay with the item. */
  const moveItemToBoard = async (id: string, targetBoardId: string, targetGroupId: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return { ok: false, dropped: [] as string[] };
    const { data: targetCols, error } = await sb().from("board_columns").select("*").eq("board_id", targetBoardId);
    if (error) {
      alert(error.message);
      return { ok: false, dropped: [] as string[] };
    }
    const mapped = mapValuesToBoard(item.values, columns, (targetCols as BoardColumn[]) ?? []);
    setItems((is) => is.filter((i) => i.id !== id));
    const res = await run(
      sb()
        .from("items")
        .update({ board_id: targetBoardId, group_id: targetGroupId, values: mapped.values, position: Date.now() / 1e6 })
        .eq("id", id)
    );
    return { ok: !res.error, dropped: mapped.dropped };
  };

  const duplicateItem = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) return addItem(item.group_id, `${item.name} (copy)`, item.values);
  };

  return {
    board,
    groups,
    columns: [...columns].sort((a, b) => a.position - b.position),
    items,
    loading,
    error,
    reload: load,
    updateBoard,
    deleteBoard,
    addGroup,
    updateGroup,
    deleteGroup,
    addColumn,
    updateColumn,
    setColumnLabels,
    deleteColumn,
    moveColumn,
    addItem,
    updateItem,
    setValue,
    deleteItem,
    duplicateItem,
    moveItemToBoard,
  };
}

export type BoardApi = ReturnType<typeof useBoard>;
