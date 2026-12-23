/**
 * The same shape check getAdminEvent and getMyTicket do before querying. Pages that run several id-keyed queries
 * in parallel check it first, so a malformed id still gives a 404 instead of a Postgres "invalid uuid" error.
 */
export const looksLikeId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);
