// Shared by server validation, Better Auth config, the account CLI, and forms.
// Keep this module free of server-only imports so client components can use it.
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
export const NAME_MAX_LENGTH = 100;
/** Passkey changes require a sign-in within this window. */
export const FRESH_SESSION_SECONDS = 10 * 60;

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= EMAIL_MAX_LENGTH;
}
