"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { mapValuesToBoard } from "@/lib/moveItem";
import type { Board, BoardColumn, BoardGroup, Item } from "@/lib/types";
import type { BoardApi } from "./useBoard";

/** Pick a board, then a group, and move the item there. Fields carry over by matching column name and type. */
export default function MoveToBoardDialog({
  item,
  api,
  onClose,
  onMoved,
}: {
  item: Item;
  api: BoardApi;
  onClose: () => void;
  onMoved?: () => void;
}) {
  const [boards, setBoards] = useState<Board[]>([]);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [groups, setGroups] = useState<BoardGroup[]>([]);
  const [cols, setCols] = useState<BoardColumn[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase()
      .from("boards")
      .select("*")
      .order("position")
      .then(({ data }) => setBoards(((data as Board[]) ?? []).filter((b) => b.id !== item.board_id)));
  }, [item.board_id]);

  useEffect(() => {
    if (!boardId) return;
    const sb = supabase();
    Promise.all([
      sb.from("board_groups").select("*").eq("board_id", boardId).order("position"),
      sb.from("board_columns").select("*").eq("board_id", boardId).order("position"),
    ]).then(([g, c]) => {
      setGroups((g.data as BoardGroup[]) ?? []);
      setCols((c.data as BoardColumn[]) ?? []);
    });
  }, [boardId]);

  const preview = useMemo(
    () => (boardId ? mapValuesToBoard(item.values, api.columns, cols) : null),
    [boardId, item.values, api.columns, cols]
  );

  async function move(groupId: string) {
    if (!boardId) return;
    setBusy(true);
    const res = await api.moveItemToBoard(item.id, boardId, groupId);
    setBusy(false);
    if (res.ok) {
      onMoved?.();
      onClose();
    }
  }

  const target = boards.find((b) => b.id === boardId);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/30 sm:items-center" onMouseDown={(e) => (e.stopPropagation(), onClose())}>
      <div
        className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start gap-2">
          <div className="flex-1">
            <div className="text-xs font-medium uppercase tracking-wide text-slate-400">Move to board</div>
            <div className="mt-0.5 line-clamp-2 font-semibold">{item.name}</div>
          </div>
          <button className="rounded p-1 text-slate-400 hover:bg-slate-100" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {!boardId ? (
          <div className="space-y-1">
            {boards.map((b) => (
              <button
                key={b.id}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-100"
                onClick={() => setBoardId(b.id)}
              >
                <span>{b.icon ?? "📋"}</span>
                <span className="flex-1 truncate">{b.name}</span>
                <ArrowRight size={14} className="text-slate-400" />
              </button>
            ))}
            {boards.length === 0 && <p className="py-4 text-center text-sm text-slate-400">No other boards yet.</p>}
          </div>
        ) : (
          <div>
            <button className="mb-2 text-xs text-indigo-600 hover:underline" onClick={() => setBoardId(null)}>
              ← All boards
            </button>
            <div className="mb-2 text-sm text-slate-500">
              Pick a group on <span className="font-medium text-slate-700">{target?.name}</span>
            </div>
            <div className="space-y-1">
              {groups.map((g) => (
                <button
                  key={g.id}
                  disabled={busy}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-100 disabled:opacity-50"
                  onClick={() => move(g.id)}
                >
                  <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: g.color }} />
                  <span className="flex-1 truncate">{g.name}</span>
                </button>
              ))}
              {groups.length === 0 && (
                <p className="py-4 text-center text-sm text-slate-400">This board has no groups yet.</p>
              )}
            </div>
            {preview && (preview.carried.length > 0 || preview.dropped.length > 0) && (
              <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                {preview.carried.length > 0 && <div>Carries over: {preview.carried.join(", ")}</div>}
                {preview.dropped.length > 0 && (
                  <div className="mt-1 text-amber-700">
                    Not on that board, will be left out: {preview.dropped.join(", ")}
                  </div>
                )}
                <div className="mt-1 text-slate-400">Updates and the CRM link always move with the item.</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
