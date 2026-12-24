import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const THEME_PRESETS = [
  {
    id: 'blue',
    name: 'Sky Blue',
    hex: '#0A7AFF',
    rgb: '10 122 255',
    hoverRgb: '0 102 214',
    tintRgb: '235 244 255',
    tintHoverRgb: '220 235 255',
  },
  {
    id: 'orange',
    name: 'Orange',
    hex: '#FF5A1F',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    hex: '#5856D6',
  },
  {
    id: 'purple',
    name: 'Purple',
    hex: '#8B5CF6',
  },
  {
    id: 'pink',
    name: 'Pink',
    hex: '#FF2D55',
  },
  {
    id: 'red',
    name: 'Red',
    hex: '#E53935',
  },
  {
    id: 'teal',
    name: 'Teal',
    hex: '#0D9488',
  },
  {
    id: 'green',
    name: 'Green',
    hex: '#16A34A',
  },
  {
    id: 'amber',
    name: 'Amber',
    hex: '#D97706',
  },
  {
    id: 'graphite',
    name: 'Graphite',
    hex: '#1D1D1F',
  },
];

const STORAGE_KEY = 'cc_theme_color';
const DEFAULT_THEME_ID = 'blue';

const hexToRgb = (hex) => {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
};

const mixRgb = (base, target, amount) =>
  base.map((ch, i) => Math.round(ch + (target[i] - ch) * amount)).join(' ');

const resolveThemeVars = (preset) => {
  if (preset.rgb && preset.hoverRgb && preset.tintRgb && preset.tintHoverRgb) {
    return {
      rgb: preset.rgb,
      hoverRgb: preset.hoverRgb,
      tintRgb: preset.tintRgb,
      tintHoverRgb: preset.tintHoverRgb,
    };
  }
  const base = hexToRgb(preset.hex);
  const isVeryDark = base[0] < 45 && base[1] < 45 && base[2] < 45;
  return {
    rgb: base.join(' '),
    hoverRgb: isVeryDark ? '58 58 60' : mixRgb(base, [0, 0, 0], 0.16),
    tintRgb: mixRgb(base, [255, 255, 255], 0.90),
    tintHoverRgb: mixRgb(base, [255, 255, 255], 0.83),
  };
};

export const getPresetById = (id) =>
  THEME_PRESETS.find((p) => p.id === id) || THEME_PRESETS[0];

export const applyThemePreset = (presetOrId) => {
  if (typeof document === 'undefined') return;
  const preset = typeof presetOrId === 'string' ? getPresetById(presetOrId) : presetOrId;
  const vars = resolveThemeVars(preset);
  const root = document.documentElement;
  root.style.setProperty('--accent-rgb', vars.rgb);
  root.style.setProperty('--accent-hover-rgb', vars.hoverRgb);
  root.style.setProperty('--accent-tint-rgb', vars.tintRgb);
  root.style.setProperty('--accent-tint-hover-rgb', vars.tintHoverRgb);
  root.style.setProperty('--ios-blue', `rgb(${vars.rgb})`);
  root.style.setProperty('--ios-blue-tint', `rgb(${vars.tintRgb})`);
};

export const getSavedThemeId = () => {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && THEME_PRESETS.some((p) => p.id === saved)) return saved;
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_THEME_ID;
};

export const applySavedTheme = () => {
  applyThemePreset(getSavedThemeId());
};

const ThemeContext = createContext(undefined);

export const ThemeProvider = ({ children }) => {
  const [themeId, setThemeId] = useState(() => {
    const initial = getSavedThemeId();
    applyThemePreset(initial);
    return initial;
  });

  const setTheme = useCallback((id) => {
    const preset = getPresetById(id);
    setThemeId(preset.id);
    applyThemePreset(preset);
    try {
      window.localStorage.setItem(STORAGE_KEY, preset.id);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const currentTheme = useMemo(() => getPresetById(themeId), [themeId]);

  const value = useMemo(
    () => ({
      themeId: currentTheme.id,
      theme: currentTheme,
      accentColor: currentTheme.hex,
      presets: THEME_PRESETS,
      setTheme,
    }),
    [currentTheme, setTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
