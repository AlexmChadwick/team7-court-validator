const scrollKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "]);

export function watchFocusClearance(check: (target: EventTarget | null) => void): () => void {
  const hasScrollEnd = "onscrollend" in document;
  let frame = 0;
  let target: EventTarget | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    target = null;
  };
  // One correction per focus: the scroll that focus caused ends, the control is checked once, and later scrolling
  // (a scrollbar drag, a script, find in page) is left alone.
  // The focus scroll and any correction can end in several steps, so the check repeats on each scrollend until the
  // page has held still for a few frames; after that, later scrolling (a scrollbar drag, a script, find in page) is
  // left alone.
  const settle = () => {
    cancelAnimationFrame(frame);
    const where = () => `${window.scrollY}|${target && "getBoundingClientRect" in target ? Math.round((target as Element).getBoundingClientRect().top) : 0}`;
    let previous = where();
    let still = 0;
    const watch = () => {
      if (!target) return;
      // A panel opening or closing above can move the control without any scroll, so keep checking until both
      // the page and the control have held still for about half a second.
      check(target);
      const now = where();
      still = now === previous ? still + 1 : 0;
      previous = now;
      if (still >= 30) release();
      else frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
  };
  const onScrollEnd = () => {
    if (!target) return;
    check(target);
    settle();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (scrollKeys.has(event.key)) release();
  };
  const onFocus = (event: FocusEvent) => {
    release();
    target = event.target;
    const focusY = window.scrollY;
    let previousY = focusY;
    let stillFrames = 0;
    let frames = 0;
    const checkFrame = () => {
      frames++;
      if (!target) return;
      if (frames === 1) check(target);
      const y = window.scrollY;
      stillFrames = y === previousY ? stillFrames + 1 : 0;
      previousY = y;
      if (hasScrollEnd) return;
      if (stillFrames >= 4 || frames >= 90) onScrollEnd();
      else frame = requestAnimationFrame(checkFrame);
    };
    frame = requestAnimationFrame(checkFrame);
    // Firefox can skip scrollend when a correction cuts its own focus scroll short, which left a control below the
    // window (QA-443 Shift+Tab). If none comes, check as if it had.
    if (hasScrollEnd) {
      const focused = event.target;
      timer = setTimeout(() => {
        if (target === focused) onScrollEnd();
      }, 400);
    }
  };

  document.addEventListener("focusin", onFocus);
  document.addEventListener("scrollend", onScrollEnd);
  window.addEventListener("wheel", release, { capture: true, passive: true });
  window.addEventListener("touchmove", release, { capture: true, passive: true });
  window.addEventListener("pointerdown", release, { capture: true, passive: true });
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    release();
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("scrollend", onScrollEnd);
    window.removeEventListener("wheel", release, true);
    window.removeEventListener("touchmove", release, true);
    window.removeEventListener("pointerdown", release, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}
