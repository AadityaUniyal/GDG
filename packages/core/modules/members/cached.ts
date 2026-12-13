import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { getTeamForTerm } from "./queries";
import { academicTerm } from "./terms";

export async function getTeam(term: string) {
  "use cache";
  cacheLife("days");
  cacheTag("team", `team:${term}`);
  return getTeamForTerm(db, term);
}

/** The team for the current academic term. The term is computed inside the cache scope. */
export async function getCurrentTeam() {
  "use cache";
  cacheLife("days");
  cacheTag("team");
  const term = academicTerm(new Date());
  return { term, members: await getTeamForTerm(db, term) };
}
