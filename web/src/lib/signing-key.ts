// How the create dialog makes a new signing key, how a client uses it,
// and the label of a key's post-quantum enrollment.
//
// No `@/` imports: `node --test` loads this file directly.

/** The environment the Rust client reads for a signing key
 * (`KomodoClient::new_from_env`). */
export function signingKeySnippet({
  address,
  privateKey,
}: {
  address: string;
  privateKey?: string;
}): string {
  return [
    `KOMODO_ADDRESS="${address}"`,
    privateKey
      ? `KOMODO_SIGNING_KEY="${privateKey}"`
      : `KOMODO_SIGNING_KEY="file:/path/to/komodo.key"`,
  ].join("\n");
}

/** The create dialog's switch between a key which is enrolled for
 * post-quantum signatures (the default) and one which is not. */
export const ENROLLED_LABEL = "Post-quantum enrolled";

/** The text of `PostQuantumStatus` where no header says what the key
 * is enrolled for (the Periphery Public Key of a Server). */
export function postQuantumLabel(
  fingerprint: string | null | undefined,
): string {
  return fingerprint ? ENROLLED_LABEL : "Not post-quantum enrolled";
}

/** Shown when the browser can't make the key pair of a key which is
 * not enrolled. */
export const BROWSER_KEY_PAIR_ERROR = `This browser can't make an Ed25519 key pair: it needs WebCrypto with Ed25519, which browsers only offer over https (or on localhost). Turn on "${ENROLLED_LABEL}" to have Komodo make the pair, or give the public key of a pair you made (openssl genpkey -algorithm ed25519 -out komodo.key && openssl pkey -in komodo.key -pubout).`;

/** A new key pair: the private key as base64 pkcs8 der (the form
 * Core's `CreateSigningKey` returns it in), the public key as base64
 * spki der. `mogh_auth_client`'s `generateSigningKey` makes one. */
export type GenerateSigningKey = () => Promise<{
  privateKey: string;
  publicKey: string;
}>;

/**
 * The `public_key` of the create request of a new signing key, and
 * the private key to show once when the browser made the pair.
 */
export async function newSigningKeyRequest({
  publicKey,
  enrolled,
  generate,
}: {
  publicKey: string;
  enrolled: boolean;
  generate: GenerateSigningKey;
}): Promise<{ public_key: string; private_key?: string }> {
  if (publicKey) return { public_key: publicKey };
  if (enrolled) return { public_key: "" };
  let pair: Awaited<ReturnType<GenerateSigningKey>>;
  try {
    pair = await generate();
  } catch (cause) {
    // The cause isn't shown: the message says what to do instead.
    throw new Error(BROWSER_KEY_PAIR_ERROR, { cause });
  }
  // The public key alone, also where the browser could derive the
  // fingerprint of the post-quantum key too: with it the key would be
  // enrolled from the start.
  return { public_key: pair.publicKey, private_key: pair.privateKey };
}
