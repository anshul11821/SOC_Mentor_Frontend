"use client";

/**
 * The shared motion primitives. Only menus move; reduced motion gets a plain fade.
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, type CSSProperties, type ReactNode, type RefObject } from "react";

/**
 * The surface and motion of every menu: an opaque white panel, a hairline and the one floating shadow, opening from
 * its trigger's corner (default top right, since header menus align right). Callers pass only position and width.
 */
const DROPDOWN_EASE = [0.23, 1, 0.32, 1] as const;

// Menus hang from the dark bar: the ink and the scrollbar are set here so nothing is inherited from the stage.
const DROPDOWN_SURFACE = "z-50 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-float [scrollbar-color:auto]";

/**
 * How every header menu closes: a click or tap outside it, Escape, or focus leaving it (tabbing out).
 * `ref` wraps the trigger and the panel together, so a click on the trigger is inside and its own
 * toggle stays in charge.
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const outside = (t: EventTarget | null) => !!ref.current && !ref.current.contains(t as Node);
    const onDown = (e: PointerEvent) => outside(e.target) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onFocus = (e: FocusEvent) => outside(e.target) && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [ref, open, close]);
}

export function DropdownPanel({
  open,
  children,
  className,
  origin = "top right",
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  origin?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={[DROPDOWN_SURFACE, className].filter(Boolean).join(" ")}
          style={{ transformOrigin: origin, willChange: "transform, opacity" }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -4 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -2, transition: { duration: 0.12, ease: DROPDOWN_EASE } }}
          transition={{ duration: 0.18, ease: DROPDOWN_EASE }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Page sections do not animate in (DESIGN.md rule 11): motion only answers an action. These three are kept as plain
 * wrappers so the pages that import them keep working; the motion props are accepted and ignored.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string; delay?: number; y?: number; once?: boolean }) {
  return <div className={className}>{children}</div>;
}

export function Stagger({ children, className }: { children: ReactNode; className?: string; amount?: number; once?: boolean }) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={className} style={style}>{children}</div>;
}
