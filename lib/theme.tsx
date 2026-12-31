import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkColors, LightColors, WebColors } from "@/constants/colors";

export type ThemeMode = "dark" | "light";

const THEME_KEY = "rgpv_theme_mode";

// The website has one theme (white, dark text). Light and dark modes are for the phone app.
const isWeb = Platform.OS === "web";

/** A branch's own colour in the app. The website uses its accent instead, so pages keep to one colour. */
export function branchTint(color: string | undefined, colors: typeof DarkColors) {
  return isWeb ? colors.accent : color || colors.primary;
}

type ThemeContextValue = {
  mode: ThemeMode;
  colors: typeof DarkColors;
  toggle: () => void;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [storedMode, setModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((value) => {
      if (value === "light" || value === "dark") {
        setModeState(value);
      }
    });
  }, []);

  const mode: ThemeMode = isWeb ? "light" : storedMode;

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(THEME_KEY, next);
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === "dark" ? "light" : "dark");
  }, [mode, setMode]);

  const colors = isWeb ? WebColors : mode === "dark" ? DarkColors : LightColors;

  const value = useMemo(
    () => ({ mode, colors, toggle, setMode }),
    [mode, colors, toggle, setMode],
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
