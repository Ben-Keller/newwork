const ALPHABET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:+-/&.';
const SCRAMBLE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/**
 * ambient: the slow mechanical roll between board messages.
 * interactive: a hover label. Each tile shuffles through a few random glyphs
 *   before landing, so it reads as a board, not a text swap. Full width
 *   settles in about 210ms.
 * entrance: the same shuffle, cascading left to right from a blank board.
 */
const TIMINGS = {
  ambient: { stepMs: 90, maxSteps: 14, staggerMs: 24, maxDelayMs: Infinity, scramble: 0 },
  interactive: { stepMs: 38, maxSteps: 4, staggerMs: 4, maxDelayMs: 60, scramble: 3 },
  entrance: { stepMs: 40, maxSteps: 4, staggerMs: 16, maxDelayMs: Infinity, scramble: 3 },
} as const;
export type FlapPace = keyof typeof TIMINGS;

/** Skip intermediate glyphs when fewer mechanical steps are needed. */
export function flapSequence(from: string, to: string, maxSteps = 14): string[] {
  if (from === to) return [to];
  const start = Math.max(0, ALPHABET.indexOf(from));
  const end = ALPHABET.indexOf(to);
  if (end < 0) return [from, to];
  const distance = (end - start + ALPHABET.length) % ALPHABET.length || 1;
  const steps = Math.min(distance, maxSteps);
  return [from, ...Array.from({ length: steps }, (_, i) =>
    i === steps - 1 ? to : ALPHABET[(start + Math.ceil(distance * (i + 1) / steps)) % ALPHABET.length]!)];
}

/** Shuffle through `count` random glyphs, never repeating a neighbour or the target. */
export function scrambleSequence(from: string, to: string, count = 3, random = Math.random): string[] {
  if (from === to) return [to];
  const sequence = [from];
  for (let i = 0; i < count; i++) {
    let glyph = '';
    do glyph = SCRAMBLE[Math.floor(random() * SCRAMBLE.length) % SCRAMBLE.length]!;
    while ((glyph === sequence.at(-1) || glyph === to) && SCRAMBLE.length > 2);
    sequence.push(glyph);
  }
  sequence.push(to);
  return sequence;
}

export function createFlapMotion(ticker: HTMLElement) {
  const cells = [...ticker.querySelectorAll<HTMLElement>('[data-flap]')].map(element => ({
    element,
    top: element.querySelector<HTMLElement>('[data-flap-top]')!,
    bottom: element.querySelector<HTMLElement>('[data-flap-glyph]')!,
    leafTop: element.querySelector<HTMLElement>('[data-flap-leaf-top]')!,
    leafBottom: element.querySelector<HTMLElement>('[data-flap-leaf-bottom]')!,
  }));
  let frame = 0;
  const cancel = () => { cancelAnimationFrame(frame); frame = 0; };
  const settle = (cell: typeof cells[number], glyph: string) => {
    cell.top.textContent = cell.bottom.textContent = glyph;
    cell.leafTop.textContent = cell.leafBottom.textContent = glyph;
    delete cell.element.dataset.flipping;
  };
  return {
    render(target: string, animate: boolean, pace: FlapPace = 'ambient') {
      cancel();
      if (!animate) {
        cells.forEach((cell, i) => settle(cell, target[i] || ' '));
        return;
      }
      // A new hover replaces the in-flight target, using the currently visible
      // lower half. One shared RAF owns all cells; no queued timers survive it.
      const timing = TIMINGS[pace];
      cells.forEach(cell => settle(cell, cell.bottom.textContent || ' '));
      const moves = cells.map((cell, i) => {
        const from = cell.bottom.textContent || ' ';
        const to = target[i] || ' ';
        return {
          cell, delay: Math.min(i * timing.staggerMs, timing.maxDelayMs), step: -1,
          sequence: timing.scramble ? scrambleSequence(from, to, timing.scramble) : flapSequence(from, to, timing.maxSteps),
        };
      });
      const started = performance.now();
      const tick = (now: number) => {
        let pending = false;
        for (const move of moves) {
          const { cell, sequence } = move;
          const elapsed = now - started - move.delay;
          const duration = (sequence.length - 1) * timing.stepMs;
          if (elapsed >= duration || duration === 0) {
            if (move.step !== Infinity) settle(cell, sequence.at(-1)!);
            move.step = Infinity;
            continue;
          }
          pending = true;
          if (elapsed < 0) continue;
          const step = Math.floor(elapsed / timing.stepMs);
          const progress = (elapsed % timing.stepMs) / timing.stepMs;
          if (step !== move.step) {
            cell.top.textContent = cell.leafBottom.textContent = sequence[step + 1]!;
            cell.bottom.textContent = cell.leafTop.textContent = sequence[step]!;
            cell.element.dataset.flipping = 'true';
            move.step = step;
          }
          cell.leafTop.parentElement!.style.transform = `rotateX(${-Math.min(1, progress * 2) * 90}deg)`;
          cell.leafBottom.parentElement!.style.transform = `rotateX(${(1 - Math.max(0, progress * 2 - 1)) * 90}deg)`;
        }
        frame = pending ? requestAnimationFrame(tick) : 0;
      };
      frame = requestAnimationFrame(tick);
    },
    /** Blank every tile at once, ready for an entrance cascade. */
    clear() {
      cancel();
      cells.forEach(cell => settle(cell, ' '));
    },
    dispose: cancel,
  };
}
