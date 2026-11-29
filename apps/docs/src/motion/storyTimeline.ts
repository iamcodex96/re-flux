import { Timeline, Tween } from '@lib';

/**
 * The Home story as one `Timeline` (DESIGN-008). Each chapter is a segment: a `Tween` from 0 to 1 that reports how
 * far the visitor is through that chapter. `createScrollTrigger(runway, { timeline })` scrubs the playhead with the
 * scroll position, so the page *is* the timeline; the chapter segments and the overall progress are read from it.
 */
export interface StoryTimeline {
  readonly timeline: Timeline;
  /** One tween per chapter, in order; `value$` is the progress inside that chapter. */
  readonly chapters: readonly Tween<number>[];
}

export function createStoryTimeline(chapterCount: number): StoryTimeline {
  const timeline = new Timeline();
  const chapters = Array.from({ length: chapterCount }, () =>
    new Tween<number>({ from: 0, to: 1, duration: 1000, easing: 'linear' }),
  );
  for (const chapter of chapters) timeline.add(chapter);
  return { timeline, chapters };
}

/** Which chapter an overall progress (0..1) falls in. */
export function chapterAt(progress: number, chapterCount: number): number {
  return Math.max(0, Math.min(chapterCount - 1, Math.floor(progress * chapterCount)));
}
