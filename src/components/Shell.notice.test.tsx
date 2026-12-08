import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PetitionProvider } from "../state/store";
import { Shell } from "./Shell";

function shell(): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <Shell hideChat />
      </PetitionProvider>
    </MemoryRouter>,
  );
}

describe("Shell notice", () => {
  it("opens on every load and never reads or writes device storage for it", () => {
    const getItem = vi.fn(() => "1");
    const setItem = vi.fn();
    vi.stubGlobal("window", { location: { search: "", hash: "" }, localStorage: { getItem, setItem }, sessionStorage: { getItem, setItem } });
    try {
      expect(shell()).toContain('role="dialog"');
    } finally {
      vi.unstubAllGlobals();
    }
    expect(getItem).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });
});
