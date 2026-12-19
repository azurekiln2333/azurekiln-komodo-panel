// The name rule of api keys and signing keys.
//
// No `@/` imports: `node --test` loads this file directly.

const MAX_CREDENTIAL_NAME_LENGTH = 80;

/**
 * The name rule of api keys and signing keys, for the create dialogs
 * and the renames alike. Komodo's keys may go unnamed (`km create
 * api-key` / `km create signing-key` without a name), so an empty name
 * is fine.
 */
export function credentialNameError(
  name: string,
  { required = true }: { required?: boolean } = {},
): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return required ? "A name is required." : undefined;
  if (trimmed.length > MAX_CREDENTIAL_NAME_LENGTH) {
    return `A name can be at most ${MAX_CREDENTIAL_NAME_LENGTH} characters.`;
  }
  return undefined;
}

/** [credentialNameError] for Komodo's keys, which may go unnamed. */
export const keyNameError = (name: string) =>
  credentialNameError(name, { required: false });

/**
 * A public key shortened for a table cell: the first 12 and last 6
 * characters, with an ellipsis when anything is elided. A key short enough
 * to fit is returned unchanged so a test key stays readable.
 */
export function publicKeyExcerpt(publicKey: string | undefined): string {
  if (!publicKey) return "";
  if (publicKey.length <= 24) return publicKey;
  return `${publicKey.slice(0, 12)}…${publicKey.slice(-6)}`;
}
