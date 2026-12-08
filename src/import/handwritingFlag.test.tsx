import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handwritingReaderOn } from "./handwritingFlag";

async function uploadHtml(): Promise<string> {
  vi.resetModules();
  const { PetitionProvider } = await import("../state/store");
  const { UploadPage } = await import("../pages/UploadPage");
  return renderToStaticMarkup(
    <MemoryRouter>
      <PetitionProvider>
        <UploadPage />
      </PetitionProvider>
    </MemoryRouter>,
  );
}

describe("VITE_HANDWRITING_READER", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off unless the value is exactly 1", () => {
    expect(handwritingReaderOn(undefined)).toBe(false);
    expect(handwritingReaderOn("")).toBe(false);
    expect(handwritingReaderOn("true")).toBe(false);
    expect(handwritingReaderOn("0")).toBe(false);
    expect(handwritingReaderOn("1")).toBe(true);
  });

  it("is off in this test run by default", () => {
    expect(handwritingReaderOn()).toBe(false);
  });

  it("off: the upload page says nothing about the handwriting option or an AI model", async () => {
    vi.stubEnv("VITE_HANDWRITING_READER", "");
    const html = await uploadHtml();
    expect(html).toContain("Your file is read on this device");
    expect(html).toContain("you can check what we read, then run the check.");
    expect(html).not.toContain("handwriting");
    expect(html).not.toContain("sent to an AI model");
  });

  it("on: the upload page keeps the handwriting disclosure", async () => {
    vi.stubEnv("VITE_HANDWRITING_READER", "1");
    const html = await uploadHtml();
    expect(html).toContain("unless you later choose the handwriting option");
    expect(html).toContain("sent to an outside AI service");
  });
});
