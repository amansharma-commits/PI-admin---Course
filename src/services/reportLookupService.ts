/**
 * Lookups API service.
 *
 * Contract (documented in `.env.example`):
 *   GET {VITE_LOOKUPS_ENDPOINT}?type=<entity>&parent=<parentId>
 *   -> [{ "id": "...", "name": "..." }]
 *
 * Every function has the same `(parentId, signal)` signature so the UI can treat
 * independent and dependent lookups uniformly through `useDependentOptions`.
 * Falls back to the development fixture when no API is configured.
 */
import type { LocationOption } from '../types/report';
import { ApiConfigError, LOOKUPS_ENDPOINT, USE_MOCK } from './config';
import { fetchLookupJson } from './http';
import {
  mockGetBlocks,
  mockGetDistricts,
  mockGetDomains,
  mockGetSchools,
  mockGetScreeningCategories,
  mockGetStates,
  mockGetSubDomains,
} from './mock/mockLookupService';

export type LookupEntity =
  | 'states'
  | 'districts'
  | 'blocks'
  | 'schools'
  | 'categories'
  | 'domains'
  | 'sub-domains';

export type LookupFetcher = (
  parentId: string | null,
  signal?: AbortSignal,
) => Promise<LocationOption[]>;

function ensureConfigured(): string {
  if (!LOOKUPS_ENDPOINT) {
    throw new ApiConfigError(
      'Lookups API is not configured. Set VITE_API_BASE_URL and VITE_LOOKUPS_ENDPOINT in .env (see .env.example).',
    );
  }
  return LOOKUPS_ENDPOINT;
}

async function fetchEntity(
  entity: LookupEntity,
  parentId: string | null,
  signal?: AbortSignal,
): Promise<LocationOption[]> {
  const base = ensureConfigured();
  const params = new URLSearchParams({ type: entity });
  if (parentId) params.set('parent', parentId);

  const url = `${base}${base.includes('?') ? '&' : '?'}${params.toString()}`;
  const payload = await fetchLookupJson(url, signal);

  if (!Array.isArray(payload)) {
    throw new ApiConfigError('The lookups API returned an unexpected response.');
  }

  return payload
    .filter(
      (item): item is LocationOption =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LocationOption).id === 'string' &&
        typeof (item as LocationOption).name === 'string',
    )
    .map(({ id, name }) => ({ id, name }));
}

export const getStates: LookupFetcher = (_parentId, signal) =>
  USE_MOCK ? mockGetStates(signal) : fetchEntity('states', null, signal);

export const getDistricts: LookupFetcher = (stateId, signal) =>
  USE_MOCK ? mockGetDistricts(stateId, signal) : fetchEntity('districts', stateId, signal);

export const getBlocks: LookupFetcher = (districtId, signal) =>
  USE_MOCK ? mockGetBlocks(districtId, signal) : fetchEntity('blocks', districtId, signal);

export const getSchools: LookupFetcher = (blockId, signal) =>
  USE_MOCK ? mockGetSchools(blockId, signal) : fetchEntity('schools', blockId, signal);

export const getScreeningCategories: LookupFetcher = (_parentId, signal) =>
  USE_MOCK ? mockGetScreeningCategories(signal) : fetchEntity('categories', null, signal);

export const getDomains: LookupFetcher = (_parentId, signal) =>
  USE_MOCK ? mockGetDomains(signal) : fetchEntity('domains', null, signal);

export const getSubDomains: LookupFetcher = (domainId, signal) =>
  USE_MOCK ? mockGetSubDomains(domainId, signal) : fetchEntity('sub-domains', domainId, signal);
