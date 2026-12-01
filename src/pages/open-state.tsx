import { createContext, useContext, useRef, type ReactNode, type SyntheticEvent } from "react";

/**
 * Remembers which <details> boxes the reader opened, by a stable id, so a box that is remounted
 * (for example when the AI review replaces its loading state) comes back open.
 */
const OpenStateContext = createContext<Map<string, boolean> | null>(null);

export function OpenStateProvider({ children, initial }: { children: ReactNode; initial?: Record<string, boolean> }) {
  const store = useRef<Map<string, boolean>>(new Map(Object.entries(initial ?? {})));
  return <OpenStateContext.Provider value={store.current}>{children}</OpenStateContext.Provider>;
}

export function useRememberedOpen(id: string): {
  open: boolean;
  onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => void;
} {
  const store = useContext(OpenStateContext);
  return {
    open: store?.get(id) ?? false,
    onToggle: (event) => {
      store?.set(id, event.currentTarget.open);
    },
  };
}
