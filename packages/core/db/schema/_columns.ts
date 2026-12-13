import { timestamp } from "drizzle-orm/pg-core";

/** All timestamps are stored as `timestamptz` and handled as JS Dates in UTC. */
export const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const createdAt = () => tstz("created_at").notNull().defaultNow();
export const updatedAt = () =>
  tstz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
