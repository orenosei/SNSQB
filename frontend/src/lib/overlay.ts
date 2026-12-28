import { createContext, type RefObject } from "react";

export const OverlayContext = createContext<RefObject<HTMLElement | null> | null>(null);

export function closestOverlay(element: Element | null) {
  return element?.closest<HTMLElement>("dialog[open], [data-overlay-surface][data-state='open']") ?? null;
}

const dimmedParents = new WeakMap<HTMLElement, number>();

export function dimOverlay(parent: HTMLElement | null) {
  if (!parent) return;
  dimmedParents.set(parent, (dimmedParents.get(parent) ?? 0) + 1);
  parent.dataset.overlayDimmed = "";
  return () => {
    const remaining = (dimmedParents.get(parent) ?? 1) - 1;
    if (remaining > 0) {
      dimmedParents.set(parent, remaining);
    } else {
      dimmedParents.delete(parent);
      delete parent.dataset.overlayDimmed;
    }
  };
}

export function showNativeOverlay(dialog: HTMLDialogElement, parent: HTMLElement | null) {
  const undim = dimOverlay(parent);
  if (parent) dialog.dataset.overlayNested = "";
  dialog.showModal();
  const unregister = registerOverlay(dialog);
  return () => {
    dialog.close();
    unregister();
    undim?.();
    delete dialog.dataset.overlayNested;
  };
}

const overlayStack: HTMLElement[] = [];
const overlayListeners = new Set<() => void>();

export function activeOverlay() {
  return overlayStack.at(-1) ?? null;
}

export function subscribeOverlay(listener: () => void) {
  overlayListeners.add(listener);
  return () => { overlayListeners.delete(listener); };
}

export function registerOverlay(surface: HTMLElement) {
  overlayStack.push(surface);
  overlayListeners.forEach(listener => listener());
  return () => {
    const index = overlayStack.lastIndexOf(surface);
    if (index >= 0) overlayStack.splice(index, 1);
    overlayListeners.forEach(listener => listener());
  };
}

export function overlayPortalHost(anchor: Element | null) {
  return closestOverlay(anchor) ?? document.body;
}

export function observeAnchor(anchor: HTMLElement, surface: HTMLElement, update: () => void, detach: () => void) {
  function reposition() {
    if (!anchor.isConnected || !anchor.getClientRects().length) {
      detach();
      return;
    }
    update();
  }
  const sizes = new ResizeObserver(reposition);
  sizes.observe(anchor);
  sizes.observe(surface);
  const visibility = new IntersectionObserver(entries => {
    if (entries.some(entry => !entry.isIntersecting)) detach();
  });
  visibility.observe(anchor);
  const onScroll = (event: Event) => {
    if (!(event.target instanceof Node) || !surface.contains(event.target)) reposition();
  };
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("resize", reposition);
  window.visualViewport?.addEventListener("resize", reposition);
  window.visualViewport?.addEventListener("scroll", reposition);
  reposition();
  return () => {
    sizes.disconnect();
    visibility.disconnect();
    window.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", reposition);
    window.visualViewport?.removeEventListener("resize", reposition);
    window.visualViewport?.removeEventListener("scroll", reposition);
  };
}

export function overlayViewport() {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth;
  const height = viewport?.height ?? document.documentElement.clientHeight;
  return { left, top, width, height, right: left + width, bottom: top + height };
}
