"use client";

import { useEffect, useState } from "react";
import { parseTheme, THEME_STORAGE_KEY, type Theme } from "@/lib/theme";

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    let saved: Theme = "light";
    try {
      saved = parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
      saved = parseTheme(document.documentElement.dataset.theme);
    }
    setTheme(saved);
    document.documentElement.dataset.theme = saved;
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  }

  return [theme, toggleTheme];
}
