// Light and dark colour themes. The choice is "system" (follow the device),
// "light" or "dark"; the shown theme is applied as Bootstrap's data-bs-theme.

export const THEME_CHOICES = ['system', 'light', 'dark'];
export const THEME_KEY = 'fs-theme';

/** The theme to show for a choice, given whether the device prefers dark. */
export function resolveTheme(choice, prefersDark) {
  if (choice === 'light' || choice === 'dark') return choice;
  return prefersDark ? 'dark' : 'light';
}

/** The saved choice, or "system" if there is none, it's invalid, or storage is blocked. */
export function loadThemeChoice(storage) {
  try {
    const v = storage?.getItem(THEME_KEY);
    return THEME_CHOICES.includes(v) ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Saves the choice; blocked storage is ignored (the choice then lasts for this visit only). */
export function saveThemeChoice(storage, choice) {
  if (!THEME_CHOICES.includes(choice)) return;
  try {
    if (choice === 'system') storage?.removeItem(THEME_KEY);
    else storage?.setItem(THEME_KEY, choice);
  } catch {
    // Private mode or blocked site data: nothing to do.
  }
}

/**
 * Recharts can't read CSS variables in every prop, so charts take colours
 * from here. Backgrounds match Bootstrap's card background in each theme.
 */
const CHART = {
  light: { background: '#ffffff', text: '#6c757d', grid: '#e9ecef', axis: '#ced4da', bar: '#008300', line: '#198754', tooltipBg: '#ffffff', tooltipBorder: '#dee2e6' },
  dark: { background: '#1c221e', text: '#adb5bd', grid: '#343a40', axis: '#495057', bar: '#4fbf67', line: '#75b798', tooltipBg: '#232a25', tooltipBorder: '#495057' },
};

export function chartColors(theme) {
  return CHART[theme === 'dark' ? 'dark' : 'light'];
}

// WCAG 2.x relative luminance and contrast ratio, used to check both themes.
function luminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
