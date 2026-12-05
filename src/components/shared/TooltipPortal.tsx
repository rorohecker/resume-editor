import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type TipState = {
  text: string;
  top: number;
  left?: number;
  right?: number;
  transform: string;
};

/**
 * Portals `[data-tooltip]` labels to document.body so they aren't trapped under
 * later stacking contexts (the editor canvas paints over header ::after tips).
 */
export function TooltipPortal() {
  const [tip, setTip] = useState<TipState | null>(null);

  useEffect(() => {
    let hideTimer = 0;
    let active: Element | null = null;
    /** Suppress tips after press until the pointer leaves — avoids focusin
     *  re-showing a tip over an open menu. */
    let suppressUntilLeave = false;

    const clear = () => {
      window.clearTimeout(hideTimer);
      active = null;
      setTip(null);
    };

    const isExpanded = (el: HTMLElement) => el.getAttribute('aria-expanded') === 'true';

    const showFor = (el: HTMLElement) => {
      if (suppressUntilLeave || isExpanded(el)) {
        clear();
        return;
      }
      const text = el.getAttribute('data-tooltip')?.trim();
      if (!text) {
        clear();
        return;
      }
      const align = el.getAttribute('data-tooltip-align');
      const side = el.getAttribute('data-tooltip-side') === 'top' ? 'top' : 'bottom';
      const rect = el.getBoundingClientRect();
      const gap = 8;
      const pad = 8;
      const maxW = Math.min(240, window.innerWidth - pad * 2);
      const estimatedWidth = Math.min(maxW, Math.max(72, text.length * 6.5));

      // Prefer `right` for end-aligned tips so shrink-to-fit uses space to the
      // LEFT of the anchor (Export sits at the trailing edge of the chrome).
      let left: number | undefined;
      let right: number | undefined;
      if (align === 'end') {
        right = Math.max(pad, window.innerWidth - rect.right);
      } else if (align === 'start') {
        left = Math.min(window.innerWidth - pad - estimatedWidth, Math.max(pad, rect.left));
      } else {
        left = Math.min(
          window.innerWidth - pad - estimatedWidth,
          Math.max(pad, rect.left + rect.width / 2 - estimatedWidth / 2),
        );
      }

      const below = rect.bottom + gap;
      const above = rect.top - gap;
      const placeTop = side === 'top' ? above > 40 : below > window.innerHeight - 40 && above > 40;
      const top = placeTop ? above : below;
      const transform = placeTop ? 'translateY(-100%)' : 'none';

      active = el;
      setTip({ text, top, left, right, transform });
    };

    const resolveTarget = (node: EventTarget | null): HTMLElement | null => {
      if (!(node instanceof Element)) return null;
      return node.closest('[data-tooltip]') as HTMLElement | null;
    };

    const onOver = (event: PointerEvent) => {
      const el = resolveTarget(event.target);
      if (!el) {
        if (suppressUntilLeave) suppressUntilLeave = false;
        return;
      }
      if (suppressUntilLeave) return;
      if (el === active) return;
      window.clearTimeout(hideTimer);
      showFor(el);
    };

    const onOut = (event: PointerEvent) => {
      const el = resolveTarget(event.target);
      if (!el || el !== active) {
        // Leaving a non-tooltip or suppressed control resets press suppression
        // once the pointer is fully outside any tooltip host.
        const next = event.relatedTarget;
        if (!(next instanceof Element) || !next.closest('[data-tooltip]')) {
          suppressUntilLeave = false;
        }
        return;
      }
      const next = event.relatedTarget;
      if (next instanceof Node && el.contains(next)) return;
      if (!(next instanceof Element) || !next.closest('[data-tooltip]')) {
        suppressUntilLeave = false;
      }
      hideTimer = window.setTimeout(clear, 40);
    };

    const onFocusIn = (event: FocusEvent) => {
      const el = resolveTarget(event.target);
      if (!el || suppressUntilLeave || isExpanded(el)) return;
      window.clearTimeout(hideTimer);
      showFor(el);
    };

    const onFocusOut = (event: FocusEvent) => {
      const el = resolveTarget(event.target);
      if (!el || el !== active) return;
      hideTimer = window.setTimeout(clear, 40);
    };

    const onPointerDown = () => {
      suppressUntilLeave = true;
      clear();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        suppressUntilLeave = false;
        clear();
        return;
      }
      // Keyboard activation of menus never fires pointerdown; clear so the tip
      // does not sit on top of the newly opened panel.
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        const el = resolveTarget(event.target);
        if (el?.getAttribute('aria-haspopup')) {
          suppressUntilLeave = true;
          clear();
        }
      }
    };

    // When chrome menus toggle aria-expanded without a pointer event, drop tip.
    const onAttr = (records: MutationRecord[]) => {
      for (const record of records) {
        if (record.type !== 'attributes' || record.attributeName !== 'aria-expanded') continue;
        const el = record.target;
        if (!(el instanceof HTMLElement)) continue;
        if (el.getAttribute('aria-expanded') === 'true' && (el === active || el.hasAttribute('data-tooltip') || el.hasAttribute('aria-haspopup'))) {
          suppressUntilLeave = true;
          clear();
          return;
        }
      }
    };
    const mo = new MutationObserver(onAttr);
    mo.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-expanded'],
    });

    const onScroll = () => clear();

    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', clear);
    return () => {
      window.clearTimeout(hideTimer);
      mo.disconnect();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', clear);
    };
  }, []);

  if (!tip) return null;

  return createPortal(
    <div
      role="tooltip"
      className="pointer-events-none fixed z-[350] rounded-md px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug shadow-page"
      style={{
        top: tip.top,
        left: tip.left,
        right: tip.right,
        transform: tip.transform,
        width: 'max-content',
        maxWidth: 'min(240px, calc(100vw - 1.5rem))',
        background: 'rgb(var(--c-ink))',
        color: 'rgb(var(--c-paper))',
      }}
    >
      {tip.text}
    </div>,
    document.body,
  );
}
