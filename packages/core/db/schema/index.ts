/**
 * Database schema v1 (Phase 0). Tables are grouped by owning module; a module only queries
 * the tables it owns and asks other modules for the rest (DESIGN.md §7.2).
 * Not yet included (later phases): albums/media.
 */
export * from "./auth";
export * from "./members";
export * from "./events";
export * from "./event-settings";
export * from "./registrations";
export * from "./platform";
export * from "./community";
export * from "./engagement";
export * from "./challenges";
export * from "./event-hub";
