/**
 * Intention -> CSS colour strings for inline SVG (`currentColor` styling
 * cannot take the intention enum, so the docker widgets map it here).
 *
 * These are the exact AzureKiln semantic palette entries from
 * `styles/tokens.css`, kept as literals because SVG presentation
 * attributes need a concrete colour.
 */
import type { ColorIntention } from "@/lib/color";

const HEX: Record<ColorIntention, string> = {
  Good: "var(--ok)",
  Warning: "var(--warn)",
  Critical: "var(--danger)",
  Neutral: "var(--muted)",
  Unknown: "var(--faint)",
  None: "var(--faint)",
};

export function hexForIntention(intention: ColorIntention | undefined): string {
  return HEX[intention ?? "None"];
}
