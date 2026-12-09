"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type Theme = "dark" | "light";

interface ThemeContextType {
  theme: Theme;
  mounted: boolean;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  mounted: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

function applyThemeToDom(target: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(target);
  root.style.colorScheme = target;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let initialTheme: Theme = "dark";
    try {
      const saved = localStorage.getItem("wtps_theme");
      if (saved === "light" || saved === "dark") {
        initialTheme = saved;
      }
    } catch {
      // Ignore storage access restrictions
    }
    setThemeState(initialTheme);
    applyThemeToDom(initialTheme);
    setMounted(true);

    const onStorage = (e: StorageEvent) => {
      if (e.key === "wtps_theme" && (e.newValue === "light" || e.newValue === "dark")) {
        setThemeState(e.newValue);
        applyThemeToDom(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem("wtps_theme", newTheme);
    } catch {
      // Ignore storage access restrictions
    }
    applyThemeToDom(newTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("wtps_theme", next);
      } catch {
        // Ignore storage access restrictions
      }
      applyThemeToDom(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, mounted, toggleTheme, setTheme }),
    [theme, mounted, toggleTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
