import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@gdg/core/lib/auth/server";

export const { GET, POST } = toNextJsHandler(auth);
