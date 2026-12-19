/**
 * Tag colour mapping.
 *
 * Komodo's `Types.TagColor` enum names twelve hues (`Blue`, `LightBlue`,
 * `Red`, ...) and the API only ever sends the name. Painting a tag therefore
 * needs a name -> hex table; keeping it next to the tag components means the
 * table is available before the shared `@/lib/tags` helpers land, and the tag
 * widgets never have to fall back to a random colour.
 *
 * Hues are chosen to survive both themes: mid-chroma so they read on white and
 * on `#151c28`, and never the same value as a semantic status token.
 */

/** `Types.TagColor` member name -> CSS colour. */
export const TAG_COLORS: Record<string, string> = {
  Slate: "#64748b",
  Red: "#c2453f",
  Orange: "#c96a1e",
  Amber: "#b8860b",
  Yellow: "#a58a00",
  Lime: "#6b8e23",
  Green: "#2f7d4f",
  Emerald: "#0f8567",
  Teal: "#0d7f83",
  Cyan: "#0e7490",
  Sky: "#1d76b8",
  Blue: "#0052cc",
  LightBlue: "#3a7bd5",
  Indigo: "#5448b8",
  Violet: "#7c4dba",
  Purple: "#8e44ad",
  Fuchsia: "#a8388f",
  Pink: "#bb3d74",
  Rose: "#b93a5b",
};

/** Colour for a tag, falling back to the neutral slate. */
export function tagColor(name: string | undefined): string {
  if (!name) return TAG_COLORS.Slate;
  return TAG_COLORS[name] ?? TAG_COLORS.Slate;
}

/** Every tag colour, in enum order, for a colour picker. */
export const TAG_COLOR_NAMES = Object.keys(TAG_COLORS);
