import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from "drizzle-orm/pg-core";
import type * as schema from "@gdg/core/db/schema";

type Schema = typeof schema;

/**
 * Any Drizzle Postgres database built with our schema: node-postgres in the app,
 * in-process PGlite in tests. Domain commands accept this so they can be tested
 * against a real Postgres engine without a server.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, Schema, any>;

export type Tx = PgTransaction<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;

/** Either a database or an open transaction. */
export type DbOrTx = Db | Tx;
