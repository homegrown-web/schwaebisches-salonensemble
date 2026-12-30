import { z } from "astro/zod";
import { guardPlaceholders, PLACEHOLDER, type BuildEnv } from "../build/placeholders";

/** YouTube video ids are 11 characters of the URL-safe base64 alphabet. */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** Compressed recordings served from `public/audio/` (WAV masters never ship). */
const AUDIO_PATH = /^\/audio\/[a-z0-9-]+\.(mp3|m4a|ogg|opus)$/;

/**
 * Builds the schema of the listening section entry around Astro's `image()`
 * helper (or a stub in tests). `buildEnv` decides whether `[PLACEHOLDER]`
 * values are allowed (development) or fail the build (production).
 */
export function createListenSchema<I extends z.ZodType>(image: () => I, buildEnv: BuildEnv) {
  const text = z.string().trim().min(1);
  const placeholder = z.literal(PLACEHOLDER);
  const recording = z.object({
    title: text,
    composer: text,
    /** Path of the compressed file, or `[PLACEHOLDER]` until the owner provides it. */
    audio: z.union([placeholder, z.string().regex(AUDIO_PATH)]),
  });
  const programme = z.object({
    title: text,
    description: text,
    /** Sample works, in this order; at least one. */
    works: z.array(z.object({ title: text, composer: text })).min(1),
    /** Closing line below the works, e.g. that more titles exist. */
    closing: text,
  });
  /** Card after the programmes: an example evening that mixes their styles (#184). */
  const mix = z.object({
    title: text,
    description: text,
    /** Parts of the evening with their style, in this order; at least one. */
    parts: z.array(z.object({ part: text, style: text })).min(1),
    /** Label of the link to the enquiry form. */
    action: text,
  });
  return guardPlaceholders(
    z.object({
      /** Copied from the design; true until an ensemble author confirms the texts. */
      draft: z.boolean(),
      eyebrow: text,
      heading: text,
      lead: text,
      /** YouTube video id, loaded from youtube-nocookie.com only after a click. */
      videoId: z.union([placeholder, z.string().regex(VIDEO_ID)]),
      /** Accessible title of the video iframe. */
      videoTitle: text,
      /** Decorative still behind the load button; the button text names the action. */
      poster: image(),
      /** Shown in this order; at least one. */
      recordings: z.array(recording).min(1),
      /** Programmes below the recordings (issue #50): group heading, at least one programme, example evening. */
      programmes: z.object({
        heading: text,
        items: z.array(programme).min(1),
        mix,
      }),
    }),
    buildEnv,
  );
}
