import { useEffect, useState } from 'react';

export function getRoute(): string {
  const raw = window.location.hash.replace(/^#/, '');
  return raw || '/inicio';
}

export function navigate(path: string): void {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (getRoute() === target) return;
  window.location.hash = target;
}

export function useRoute(): string {
  const [route, setRoute] = useState<string>(getRoute);

  useEffect(() => {
    const onChange = () => setRoute(getRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [route]);

  return route;
}
