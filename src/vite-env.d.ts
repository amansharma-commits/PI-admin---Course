/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the PI Admin backend. Empty/undefined -> development mock data is used (dev builds only). */
  readonly VITE_API_BASE_URL?: string;
  /** Required when VITE_API_BASE_URL is set. Absolute or relative path of the report download endpoint. */
  readonly VITE_REPORT_ENDPOINT?: string;
  /** Required when VITE_API_BASE_URL is set. Single lookup endpoint, see README for the query contract. */
  readonly VITE_LOOKUPS_ENDPOINT?: string;
  /** Teacher-wise plan execution report endpoint (see README for the query contract). */
  readonly VITE_EXEC_REPORT_ENDPOINT?: string;
  /** Set to "1" to force development mock services (even in production builds - demo only). */
  readonly VITE_USE_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
