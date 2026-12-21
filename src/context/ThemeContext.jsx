/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react';
import { loadThemeChoice, resolveTheme, saveThemeChoice } from '../lib/theme.js';

const ThemeContext = createContext(null);
const DARK_QUERY = '(prefers-color-scheme: dark)';

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }) {
  const [choice, setChoiceState] = useState(() => loadThemeChoice(safeStorage()));
  const [prefersDark, setPrefersDark] = useState(() => window.matchMedia?.(DARK_QUERY).matches ?? false);
  const theme = resolveTheme(choice, prefersDark);

  // Follow the device live while the choice is "system".
  useEffect(() => {
    const mq = window.matchMedia?.(DARK_QUERY);
    if (!mq) return undefined;
    const onChange = (e) => setPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // index.html sets this before React loads, so the first paint is already right.
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#14532d' : '#198754');
  }, [theme]);

  const setChoice = (c) => {
    saveThemeChoice(safeStorage(), c);
    setChoiceState(c);
  };

  return <ThemeContext.Provider value={{ choice, theme, setChoice }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
