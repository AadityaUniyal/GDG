import { ForbiddenError } from "@gdg/core/lib/auth/rbac";
import { UserFacingError } from "@gdg/core/lib/errors";

export { UserFacingError };

/** What every small admin/member form action returns to `useActionState`. */
export type ActionState = { ok: boolean; message: string; fieldErrors?: Record<string, string> } | null;

/** Turns a thrown error into a message a form can show, without leaking internals. */
export function actionError(err: unknown, label: string): ActionState {
  if (err instanceof ForbiddenError) return { ok: false, message: "You don't have permission to do that." };
  // redirect() and notFound() throw special errors that must propagate.
  if (err && typeof err === "object" && "digest" in err && typeof err.digest === "string" && err.digest.startsWith("NEXT_")) throw err;
  console.error(`${label} failed`, err);
  return { ok: false, message: err instanceof UserFacingError ? err.message : "Something went wrong. Try again." };
}
