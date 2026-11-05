import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { useLocation } from "react-router-dom";

export type PageLoader = () => Promise<{ default: ComponentType }>;

const pages = new WeakMap<PageLoader, Map<string, LazyExoticComponent<ComponentType>>>();
let retryGeneration = 0;

/** Make the next render use fresh lazy imports after a failed offline request. */
export function retryLazyPages() {
  retryGeneration += 1;
}

/**
 * React.lazy remembers a rejected import forever. Cache one component per navigation attempt so a
 * failure reaches the error boundary, while reconnecting or navigating back creates a fresh import.
 */
export function LazyPage({ load }: { load: PageLoader }) {
  const location = useLocation();
  const attempt = `${location.key}:${retryGeneration}`;
  let attempts = pages.get(load);
  if (!attempts) {
    attempts = new Map();
    pages.set(load, attempts);
  }
  let Page = attempts.get(attempt);
  if (!Page) {
    Page = lazy(load);
    attempts.set(attempt, Page);
  }
  return <Page />;
}
