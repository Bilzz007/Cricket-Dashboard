export const Colors = {
  light: {
    primary: '#1a2b3f',
    secondary: '#d4af37',
    tertiary: '#fffef0',
    background: '#f9fafb',
    card: '#ffffff',
    text: '#1f2937',
    textSecondary: '#6b7280',
    border: '#e5e7eb',
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
  },
  dark: {
    primary: '#1a2b3f',
    secondary: '#d4af37',
    tertiary: '#2d2d2d',
    background: '#111827',
    card: '#1f2937',
    text: '#f9fafb',
    textSecondary: '#9ca3af',
    border: '#374151',
    success: '#10b981',
    error: '#ef4444',
    warning: '#f59e0b',
  },
};

export const getColors = (isDark: boolean) => {
  return isDark ? Colors.dark : Colors.light;
};
