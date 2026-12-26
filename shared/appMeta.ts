/**
 * Single source of truth for NESTRA Pro runtime metadata shared across
 * Express server, Vercel Serverless Functions, IndexedDB repository, and tests.
 * Never store secrets or environment credentials here.
 */
export const APP_SERVICE_NAME = "NESTRA Pro";
export const APP_VERSION = "2.3.0";
export const APP_RELEASE_LABEL = "V2.3-RC1";
export const APP_CLOUD_CORE_VERSION = "2.0.0";
export const APP_TRANSACTION_ENGINE = "V4.0";
export const APP_TRANSACTION_DEMO_ENGINE = "V3.4";
export const APP_TRANSACTION_DOMAINS = 41;
export const APP_MAP_ENGINE = "Smart Map V3.2";
export const APP_SCHEMA_VERSION = "3.0.0";
export const APP_DB_VERSION = 4;
export const APP_DATA_VERSION = 4;
export const APP_SEED_VERSION = "2.0.0";
export const APP_MIGRATION_VERSION = "5.0.0";
