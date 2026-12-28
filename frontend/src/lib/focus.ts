const keyboardFocusKeys = new Set([
  "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown", "Enter", " ", "Escape",
]);

export function initFocusModality() {
  const root = document.documentElement;

  // Text inputs can match :focus-visible even after a pointer click.
  document.addEventListener("pointerdown", () => {
    root.dataset.focusModality = "pointer";
  }, true);
  document.addEventListener("keydown", event => {
    const searchShortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k";
    if (keyboardFocusKeys.has(event.key) || searchShortcut) {
      root.dataset.focusModality = "keyboard";
    }
  }, true);
}

export function restoreFocus(element: Element | null) {
  if (!(element instanceof HTMLElement) || !element.isConnected ||
      element === document.body || element.matches(":disabled") ||
      element.closest("[hidden], [inert]")) {
    return false;
  }

  if (document.activeElement !== element) element.focus({ preventScroll: true });
  return document.activeElement === element;
}
