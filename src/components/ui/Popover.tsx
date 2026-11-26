"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";

/**
 * Anchored popover rendered in a portal (so scroll containers don't clip it).
 * It anchors to its parent element in the DOM.
 */
export default function Popover({
  open,
  onClose,
  children,
  className,
  align = "left",
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
}) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const parent = anchorRef.current?.parentElement;
      const pop = popRef.current;
      if (!parent) return;
      const r = parent.getBoundingClientRect();
      const w = pop?.offsetWidth ?? 200;
      const h = pop?.offsetHeight ?? 0;
      let left = align === "left" ? r.left : align === "right" ? r.right - w : r.left + r.width / 2 - w / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
      let top = r.bottom + 4;
      if (h && top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
      setPos({ top, left });
    };
    place();
    const raf = requestAnimationFrame(place); // re-place once content has measured size
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    // defer so the click that opened us doesn't immediately close us
    const id = setTimeout(() => document.addEventListener("mousedown", onDown), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <>
      <span ref={anchorRef} className="hidden" />
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popRef}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
            className={clsx(
              "fixed z-50 min-w-48 rounded-lg border border-slate-200 bg-white p-2 text-slate-800 shadow-lg",
              className
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>,
          document.body
        )}
    </>
  );
}
