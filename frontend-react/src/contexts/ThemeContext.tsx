import { useEffect, type ReactNode } from 'react';

/** Hell/Dunkel folgt der Systemeinstellung (kein eigener Umschalter mehr). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    localStorage.removeItem('toci-theme'); // alte, gespeicherte Wahl des früheren Umschalters
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', mediaQuery.matches);
    apply();
    mediaQuery.addEventListener('change', apply);
    return () => mediaQuery.removeEventListener('change', apply);
  }, []);

  return <>{children}</>;
}
