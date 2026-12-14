import { cacheLife, cacheTag } from "next/cache";
import { db } from "@gdg/core/lib/db";
import { listAlumni, listOpenOpenings } from "./openings";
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

/** Open core-team roles. Closing times are checked at read; the cache lives an hour at most. */
export async function getOpenOpenings() {
  "use cache";
  cacheLife("hours");
  cacheTag("openings");
  return listOpenOpenings(db, new Date());
}

export async function getAlumni() {
  "use cache";
  cacheLife("days");
  cacheTag("team");
  return listAlumni(db, academicTerm(new Date()));
}
