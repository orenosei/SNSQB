import { useSyncExternalStore } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "snsqb.theme";
const listeners = new Set<() => void>();

let currentPreference: ThemePreference = readStoredPreference();

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return "light";
}

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getThemePreference(): ThemePreference {
  return currentPreference;
}

export function getResolvedTheme(pref: ThemePreference = currentPreference): ResolvedTheme {
  return pref === "system" ? resolveSystemTheme() : pref;
}

function applyThemeToDocument(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", resolved === "dark" ? "#000000" : "#ffffff");
  }
}

export function initTheme() {
  currentPreference = readStoredPreference();
  applyThemeToDocument(getResolvedTheme(currentPreference));

  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (currentPreference === "system") {
        applyThemeToDocument(resolveSystemTheme());
        listeners.forEach((fn) => fn());
      }
    };
    media.addEventListener("change", onChange);
  }
}

export function setThemePreference(next: ThemePreference) {
  currentPreference = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage access errors.
  }
  applyThemeToDocument(getResolvedTheme(next));
  listeners.forEach((fn) => fn());
}

export function toggleTheme() {
  const resolved = getResolvedTheme();
  setThemePreference(resolved === "dark" ? "light" : "dark");
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  const preference = useSyncExternalStore(
    subscribe,
    getThemePreference,
    (): ThemePreference => "light",
  );
  const resolved = getResolvedTheme(preference);
  return {
    preference,
    resolved,
    isDark: resolved === "dark",
    setTheme: setThemePreference,
    toggleTheme,
  };
}
