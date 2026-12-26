import type { ColorThemeId } from '../types/quiz';

export interface ColorThemeOption {
  id: ColorThemeId;
  label: string;
  isDark: boolean;
  surfaceSwatch: string;
  accentSwatch: string;
}

export const COLOR_THEME_OPTIONS: ColorThemeOption[] = [
  {
    id: 'black-red',
    label: 'Black & Red',
    isDark: true,
    surfaceSwatch: '#09090b',
    accentSwatch: '#dc2626',
  },
  {
    id: 'white-red',
    label: 'White & Red',
    isDark: false,
    surfaceSwatch: '#ffffff',
    accentSwatch: '#dc2626',
  },
  {
    id: 'white-black',
    label: 'White with Black',
    isDark: false,
    surfaceSwatch: '#ffffff',
    accentSwatch: '#111111',
  },
  {
    id: 'blue-red',
    label: 'Blue with Red',
    isDark: true,
    surfaceSwatch: '#0a1a40',
    accentSwatch: '#dc2626',
  },
  {
    id: 'only-blue',
    label: 'Only Blue',
    isDark: true,
    surfaceSwatch: '#071b3d',
    accentSwatch: '#2563eb',
  },
  {
    id: 'brown',
    label: 'Brown',
    isDark: true,
    surfaceSwatch: '#24160e',
    accentSwatch: '#b45309',
  },
  {
    id: 'blue-pink',
    label: 'Blue with Pink',
    isDark: true,
    surfaceSwatch: '#0b1636',
    accentSwatch: '#ec4899',
  },
  {
    id: 'only-pink',
    label: 'Only Pink',
    isDark: false,
    surfaceSwatch: '#ffe4ef',
    accentSwatch: '#db2777',
  },
  {
    id: 'pink-blue',
    label: 'Pink with Blue',
    isDark: false,
    surfaceSwatch: '#ffe4ec',
    accentSwatch: '#2563eb',
  },
  {
    id: 'pink-red',
    label: 'Pink with Red',
    isDark: false,
    surfaceSwatch: '#ffe4e9',
    accentSwatch: '#dc2626',
  },
  {
    id: 'pink-black',
    label: 'Pink with Black',
    isDark: false,
    surfaceSwatch: '#ffe4ef',
    accentSwatch: '#111111',
  },
  {
    id: 'pink-black-frame',
    label: 'Pink & Black Frame',
    isDark: false,
    surfaceSwatch: '#f472b6',
    accentSwatch: '#09090b',
  },
  {
    id: 'blue-black',
    label: 'Blue with Black',
    isDark: false,
    surfaceSwatch: '#dbeafe',
    accentSwatch: '#111111',
  },
];

export const COLOR_THEME_STORAGE_KEY = 's-entrance-quiz-color-theme-v1';

export function isDarkColorTheme(id: ColorThemeId): boolean {
  const found = COLOR_THEME_OPTIONS.find((item) => item.id === id);
  return found ? found.isDark : false;
}
