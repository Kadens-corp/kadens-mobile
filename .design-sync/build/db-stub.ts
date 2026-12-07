/**
 * Remplace `@/db` dans le bundle publié : le thème n'y lit et n'y écrit que sa
 * préférence, et SQLite n'a rien à faire dans une maquette. La préférence est
 * portée par `<html data-theme>`, l'attribut que suit déjà `tokens.css`.
 */

type ThemePreference = 'system' | 'light' | 'dark';

export function getPreferences(): { theme: ThemePreference } {
  const asked = typeof document === 'undefined' ? null : document.documentElement.dataset.theme;

  return { theme: asked === 'dark' ? 'dark' : 'light' };
}

export function patchPreferences({ theme }: { theme: ThemePreference }): void {
  if (typeof document === 'undefined') {
    return;
  }

  const next =
    theme === 'system'
      ? matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;

  // N'écrire que sur un changement : l'observateur d'`entry.ts` suit cet attribut.
  if ((document.documentElement.dataset.theme ?? 'light') !== next) {
    document.documentElement.dataset.theme = next;
  }
}
