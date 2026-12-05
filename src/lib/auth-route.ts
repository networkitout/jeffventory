import { requireSession } from "./auth-session";
import { apiErrorResponse } from "./api-errors";

function privateNoStore(response: Response): Response {
  // Copy instead of mutating: fetch/redirect responses may have immutable headers.
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Guard at the actual handler; middleware/cookie presence is not authorization. */
export function withInventoryAuth<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      await requireSession(args[0] instanceof Request ? args[0].headers : undefined);
    } catch (error) {
      return privateNoStore(apiErrorResponse(error, "inventory authentication"));
    }
    try {
      return privateNoStore(await handler(...args));
    } catch (error) {
      return privateNoStore(apiErrorResponse(error, "inventory request"));
    }
  };
}
