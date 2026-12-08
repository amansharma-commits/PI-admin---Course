/**
 * DEVELOPMENT FIXTURE - NOT PRODUCTION DATA.
 * Async wrapper around `mockLocationData` with simulated latency so loading,
 * dependent and empty states behave like the real lookups API.
 */
import type { LocationOption } from '../../types/report';
import {
  MOCK_DOMAINS,
  MOCK_LOCATIONS,
  MOCK_SCREENING_CATEGORIES,
} from './mockLocationData';

const LATENCY_MS = 320;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(value), LATENCY_MS);
  });
}

function notFound(entity: string): Error {
  return new Error(`${entity} is not available for the current selection.`);
}

export function mockGetStates(signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  return delay(MOCK_LOCATIONS.map(({ id, name }) => ({ id, name })));
}

export function mockGetDistricts(stateId: string | null, signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  const state = MOCK_LOCATIONS.find((entry) => entry.id === stateId);
  if (!state) return Promise.reject(notFound('Districts'));
  return delay(state.districts.map(({ id, name }) => ({ id, name })));
}

export function mockGetBlocks(districtId: string | null, signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  const district = MOCK_LOCATIONS.flatMap((state) => state.districts).find(
    (entry) => entry.id === districtId,
  );
  if (!district) return Promise.reject(notFound('Blocks'));
  return delay(district.blocks.map(({ id, name }) => ({ id, name })));
}

export function mockGetSchools(blockId: string | null, signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  const block = MOCK_LOCATIONS.flatMap((state) =>
    state.districts.map((district) => district.blocks),
  )
    .flat()
    .find((entry) => entry.id === blockId);
  if (!block) return Promise.reject(notFound('Schools'));
  return delay(block.schools.map(({ id, name }) => ({ id, name })));
}

export function mockGetScreeningCategories(signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  return delay(MOCK_SCREENING_CATEGORIES.map(({ id, name }) => ({ id, name })));
}

export function mockGetDomains(signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  return delay(MOCK_DOMAINS.map(({ id, name }) => ({ id, name })));
}

export function mockGetSubDomains(domainId: string | null, signal?: AbortSignal): Promise<LocationOption[]> {
  void signal;
  const domain = MOCK_DOMAINS.find((entry) => entry.id === domainId);
  if (!domain) return Promise.reject(notFound('Sub-domains'));
  return delay(domain.subDomains.map(({ id, name }) => ({ id, name })));
}
