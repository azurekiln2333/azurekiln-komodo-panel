/**
 * Docker image formatting for Deployments.
 *
 * Ports `komodo-main/ui/src/lib/docker-image.ts`'s `fmtDeploymentImage`:
 * the displayed image is the configured image tag (stripped of the digest),
 * falling back to the image reported by Docker.
 */
import { Types } from "@/api/komodo-client";

/**
 * The deployment's image, formatted for display.
 *
 * The list item `image` is the full reference Docker reports (which includes
 * `@sha256:...` once the image is pulled); the configured `image.params.image`
 * is the tag the user entered, so prefer it and strip any digest.
 */
export function fmtDeploymentImage(
  image: string | undefined,
  configured: string | undefined,
  fallback: string | false = "N/A",
): string | undefined | false {
  const source = configured || image;
  if (!source) return fallback;
  // Strip a digest: `nginx:1.27@sha256:abc...` -> `nginx:1.27`.
  const withoutDigest = source.split("@")[0]?.trim();
  if (!withoutDigest) return fallback;
  return withoutDigest;
}

/** The configured image of a deployment, or the list item image. */
export function deploymentImage(
  config: Types.DeploymentConfig | undefined,
  infoImage: string | undefined,
): string | undefined {
  if (config?.image?.type === "Image") return config.image.params.image;
  return infoImage;
}
