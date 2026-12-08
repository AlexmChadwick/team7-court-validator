import { createContext, useContext, type HTMLAttributes, type ReactNode, type Ref } from "react";

const HeadingLevelContext = createContext(1);

/** Shift every heading inside so a page can sit under the home page's single h1. */
export function HeadingScope({ level, children }: { level: number; children: ReactNode }) {
  return <HeadingLevelContext.Provider value={level}>{children}</HeadingLevelContext.Provider>;
}

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

type HeadingProps = HTMLAttributes<HTMLHeadingElement> & {
  /** Steps down from the current scope. 0 is the section title. */
  levelOffset?: number;
  ref?: Ref<HTMLHeadingElement>;
};

export function H({ levelOffset = 0, ref, ...props }: HeadingProps) {
  const level = Math.min(6, Math.max(1, useContext(HeadingLevelContext) + levelOffset)) as 1 | 2 | 3 | 4 | 5 | 6;
  const Tag = `h${level}` as HeadingTag;
  return <Tag ref={ref} {...props} />;
}
