import { AppError } from "./api-error";

/**
 * Text that looks like it came from the database, the network or a library rather
 * than from our own validation. Repos often do `throw new Error(dbError.message)`,
 * and controllers used to send error.message straight to the browser, which
 * exposed table/column names and query details.
 */
const INTERNAL_ERROR_PATTERN =
  /duplicate key|violates|relation "|column "|syntax error|invalid input syntax|JSON object requested|PGRST|permission denied|schema cache|null value in column|failed to parse|fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|socket hang up|unexpected token|is not a function|cannot read propert|supabase|postgres|sql/i;

/**
 * Message that is safe to send to the client.
 * - AppError messages are written for users, so they pass through.
 * - Other errors pass through unless they look internal; those are replaced by
 *   `fallback` (the full error still goes to the server log at the call site).
 */
export function publicErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (error instanceof AppError) return error.message;
  if (!(error instanceof Error) || !error.message) return fallback;
  if (INTERNAL_ERROR_PATTERN.test(error.message)) {
    console.error("[api] internal error hidden from client:", error.message);
    return fallback;
  }
  return error.message;
}

/** For 5xx responses: never echo internal text in production. */
export function publicServerErrorMessage(message: string): string {
  return process.env.NODE_ENV === "production" && INTERNAL_ERROR_PATTERN.test(message)
    ? "Something went wrong. Please try again."
    : message;
}
