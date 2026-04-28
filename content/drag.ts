/* ═══════════════════════════════════════════════════
   Video Speed Controller — Drag Utility
   ═══════════════════════════════════════════════════ */

export interface VSCDragOptions {
  onClick?: (() => void) | null;
  excludeSelector?: string;
  /** Fires once after a real drag ends (not on simple clicks). */
  onDragEnd?: ((pos: { left: number; top: number }) => void) | null;
}

/**
 * Make `el` draggable via `handle`. A mousedown on `handle` that moves
 * more than DRAG_THRESHOLD pixels starts a drag; a shorter press is
 * treated as a click and dispatched to `opts.onClick` (if provided).
 *
 *   opts.onClick          — click-vs-drag fallback callback (optional)
 *   opts.excludeSelector  — mousedowns whose target matches this
 *                           selector are ignored (e.g. close button)
 */
export function makeDraggable(
  el: HTMLElement,
  handle: HTMLElement,
  opts: VSCDragOptions
): void {
  const DRAG_THRESHOLD = 4;
  const excludeSelector = opts.excludeSelector || ".vsc-close-btn";

  let offsetX = 0, offsetY = 0;
  let startX = 0, startY = 0;
  let hasDragged = false;

  handle.addEventListener("mousedown", (e: MouseEvent) => {
    const target = e.target as Element | null;
    if (e.button !== 0 || (target && target.closest(excludeSelector))) return;
    e.preventDefault();

    startX = e.clientX;
    startY = e.clientY;
    hasDragged = false;

    const rect = el.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;

    // Switch from bottom/right to top/left positioning for the drag
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.bottom = "auto";
    el.style.right = "auto";

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  });

  function onMove(e: MouseEvent): void {
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!hasDragged && Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
    hasDragged = true;

    let newX = e.clientX - offsetX;
    let newY = e.clientY - offsetY;

    const rect = el.getBoundingClientRect();
    newX = Math.max(0, Math.min(window.innerWidth - rect.width, newX));
    newY = Math.max(0, Math.min(window.innerHeight - rect.height, newY));

    el.style.left = newX + "px";
    el.style.top = newY + "px";
  }

  function onUp(): void {
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
    if (hasDragged) {
      if (opts.onDragEnd) {
        const rect = el.getBoundingClientRect();
        opts.onDragEnd({ left: rect.left, top: rect.top });
      }
    } else if (opts.onClick) {
      opts.onClick();
    }
  }
}
