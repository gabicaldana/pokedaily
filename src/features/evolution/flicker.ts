/**
 * Moments (ms) when the two silhouettes of the pixel evolution swap: slow at first,
 * faster and faster, never closer than `min`. Always an odd count, so the new species
 * is the one showing when it ends.
 */
export function flickerTimes(start: number, end: number, first = 480, ratio = 0.8, min = 60) {
  const times: number[] = [];
  let t = start;
  let gap = first;
  while (t + gap <= end) {
    t += gap;
    times.push(t);
    gap = Math.max(min, gap * ratio);
  }
  if (times.length % 2 === 0) times.pop();
  return times;
}

/** Opacity keyframes (Web Animations) for one silhouette over `total` ms. */
export function flickerKeyframes(
  times: readonly number[],
  total: number,
  visibleFirst: boolean,
): Keyframe[] {
  let opacity = visibleFirst ? 1 : 0;
  const frames: Keyframe[] = [{ offset: 0, opacity }];
  for (const t of times) {
    frames.push({ offset: t / total, opacity });
    opacity = 1 - opacity;
    frames.push({ offset: t / total, opacity });
  }
  frames.push({ offset: 1, opacity });
  return frames;
}
