/**
 * Shared types of the docker widgets.
 *
 * Kept in a plain `.ts` module (not a component) so pages, the batch
 * execution menu and the icon helpers can all import the union without
 * pulling a `.vue` file into the type graph.
 */

/** The four docker resources the panel lists and executes on. */
export type DockerResourceType = "Container" | "Network" | "Image" | "Volume";

/** Every docker resource type, in the order the panels show their tabs. */
export const DOCKER_RESOURCE_TYPES: readonly DockerResourceType[] = [
  "Container",
  "Network",
  "Volume",
  "Image",
] as const;

/**
 * The `route` segment of each docker resource (`/servers/:id/<segment>/:name`),
 * matching `komodo-main`'s routes so the panel's links are interchangeable.
 */
export const DOCKER_ROUTE_SEGMENT: Record<DockerResourceType, string> = {
  Container: "container",
  Network: "network",
  Image: "image",
  Volume: "volume",
};
