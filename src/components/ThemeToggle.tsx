"use client";

import { useEffect, useLayoutEffect } from "react";
import { themeStore, type Theme } from "@/lib/storage";
import { MoonIcon, SunIcon } from "@/components/icons";

function apply(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

/**
 * The button's icon and accessible name come from CSS keyed on html[data-theme]
 * (.when-dark / .when-light), so they are correct in the static HTML before any
 * JS runs. React only handles the click and keeps <html> in sync.
 */
export function ThemeToggle() {
  // The inline script in <head> already set the attribute before paint. In dev,
  // Strict Mode's remount clears it, so re-apply from storage (no-op in prod).
  useLayoutEffect(() => {
    apply(themeStore.getSnapshot());
  }, []);

  // Follow changes from other tabs (storage event) and from this tab's toggle.
  useEffect(() => themeStore.subscribe(() => apply(themeStore.getSnapshot())), []);

  return (
    <button
      type="button"
      onClick={() => themeStore.set(() => (currentTheme() === "dark" ? "light" : "dark"))}
      className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg"
    >
      <span className="when-dark">
        <SunIcon />
        <span className="sr-only">밝은 테마로 전환</span>
      </span>
      <span className="when-light">
        <MoonIcon />
        <span className="sr-only">어두운 테마로 전환</span>
      </span>
    </button>
  );
}
