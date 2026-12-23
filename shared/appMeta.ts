/**
 * Single source of truth for NESTRA Pro runtime metadata shared across
 * Express server, Vercel Serverless Functions, IndexedDB repository, and tests.
 * Never store secrets or environment credentials here.
 */
export const APP_SERVICE_NAME = "NESTRA Pro";
export const APP_VERSION = "2.0.0";
export const APP_SCHEMA_VERSION = "3.0.0";
export const APP_DB_VERSION = 4;
export const APP_DATA_VERSION = 4;
export const APP_SEED_VERSION = "2.0.0";
export const APP_MIGRATION_VERSION = "3.0.0";
