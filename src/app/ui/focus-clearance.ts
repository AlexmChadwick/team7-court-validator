const scrollKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "]);

export function watchFocusClearance(check: (target: EventTarget | null) => void): () => void {
  const hasScrollEnd = "onscrollend" in document;
  let frame = 0;
  let target: EventTarget | null = null;

  const release = () => {
    cancelAnimationFrame(frame);
    target = null;
  };
  const onScrollEnd = () => {
    if (target) check(target);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (scrollKeys.has(event.key)) release();
  };
  const onFocus = (event: FocusEvent) => {
    release();
    target = event.target;
    let previousY = window.scrollY;
    let stillFrames = 0;
    let frames = 0;
    const checkFrame = () => {
      frames++;
      if (frames === 1) onScrollEnd();
      if (hasScrollEnd || !target) return;
      const y = window.scrollY;
      stillFrames = y === previousY ? stillFrames + 1 : 0;
      previousY = y;
      if (stillFrames >= 4 || frames >= 90) onScrollEnd();
      else frame = requestAnimationFrame(checkFrame);
    };
    frame = requestAnimationFrame(checkFrame);
  };

  document.addEventListener("focusin", onFocus);
  document.addEventListener("scrollend", onScrollEnd);
  window.addEventListener("wheel", release, { capture: true, passive: true });
  window.addEventListener("touchmove", release, { capture: true, passive: true });
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    release();
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("scrollend", onScrollEnd);
    window.removeEventListener("wheel", release, true);
    window.removeEventListener("touchmove", release, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}
