"use client";

import { useLayoutEffect } from "react";
import { themeStore, useStore, type Theme } from "@/lib/storage";
import { MoonIcon, SunIcon } from "@/components/icons";

function apply(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function ThemeToggle() {
  const theme = useStore(themeStore);

  // The inline script in <head> already set the attribute before paint. In dev,
  // Strict Mode's remount clears it, so re-apply from the store (no-op in prod).
  useLayoutEffect(() => {
    apply(themeStore.getSnapshot());
  }, []);

  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? "밝은 테마로 전환" : "어두운 테마로 전환";

  return (
    <button
      type="button"
      onClick={() => {
        themeStore.set(() => next);
        apply(next);
      }}
      aria-label={label}
      title={label}
      className="grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg"
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
