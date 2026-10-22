import { useEffect, useRef } from "react";

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Court Document Validator`;
  }, [title]);
}

export function useFocusHeading(key: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ref.current?.focus();
  }, [key]);
  return ref;
}
