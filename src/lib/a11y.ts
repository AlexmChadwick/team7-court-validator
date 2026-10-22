import { useEffect, useRef } from "react";

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Court Document Validator`;
  }, [title]);
}

export function useFocusHeading(key: string, focusOnMount = false) {
  const ref = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const mount = first.current;
    if (mount) first.current = false;
    if (mount && !focusOnMount) return;
    ref.current?.focus();
    window.scrollTo({ top: 0 });
  }, [key, focusOnMount]);
  return ref;
}
