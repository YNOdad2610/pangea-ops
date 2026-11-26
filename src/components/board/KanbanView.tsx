"use client";

import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Avatar, useTeam } from "@/lib/team";
import type { BoardColumn, Item, Label } from "@/lib/types";
import type { BoardApi } from "./useBoard";

const NONE = "__none__";

export default function KanbanView({
  api,
  items,
  column,
  onOpenItem,
}: {
  api: BoardApi;
  items: Item[];
  column: BoardColumn;
  onOpenItem: (id: string) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const labels: Label[] = [...(column.settings.labels ?? []), { id: NONE, label: "No value", color: "#94a3b8" }];
  const personCol = api.columns.find((c) => c.type === "person");
  const dateCol = api.columns.find((c) => c.type === "date");

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const target = String(e.over.id);
    api.setValue(String(e.active.id), column.id, target === NONE ? null : target);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {labels.map((l) => {
          const laneItems = items.filter((i) =>
            l.id === NONE ? !labels.some((x) => x.id === i.values[column.id]) : i.values[column.id] === l.id
          );
          return (
            <Lane key={l.id} label={l} count={laneItems.length}>
              {laneItems.map((i) => (
                <Card
                  key={i.id}
                  item={i}
                  groupColor={api.groups.find((g) => g.id === i.group_id)?.color}
                  personIds={personCol ? (i.values[personCol.id] as string[] | null) : null}
                  date={dateCol ? (i.values[dateCol.id] as string | null) : null}
                  onOpen={() => onOpenItem(i.id)}
                />
              ))}
            </Lane>
          );
        })}
      </div>
    </DndContext>
  );
}

function Lane({ label, count, children }: { label: Label; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: label.id });
  return (
    <div
      ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-lg bg-slate-100 ${isOver ? "ring-2 ring-indigo-400" : ""}`}
    >
      <div className="rounded-t-lg px-3 py-2 text-sm font-medium text-white" style={{ background: label.color }}>
        {label.label} <span className="opacity-75">/ {count}</span>
      </div>
      <div className="min-h-24 space-y-2 p-2">{children}</div>
    </div>
  );
}

function Card({
  item,
  groupColor,
  personIds,
  date,
  onOpen,
}: {
  item: Item;
  groupColor?: string;
  personIds: string[] | null;
  date: string | null;
  onOpen: () => void;
}) {
  const { byId } = useTeam();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onOpen}
      style={{
        transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
        borderLeftColor: groupColor,
      }}
      className={`cursor-grab rounded-md border-l-4 bg-white p-3 text-sm shadow-sm ${isDragging ? "z-50 opacity-80 shadow-lg" : ""}`}
    >
      <div className="font-medium">{item.name}</div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex -space-x-1.5">
          {(personIds ?? []).map((id) => (
            <Avatar key={id} profile={byId[id]} size={20} />
          ))}
        </div>
        {date && <span className="text-xs text-slate-500">{new Date(date + "T00:00").toLocaleDateString()}</span>}
      </div>
    </div>
  );
}
