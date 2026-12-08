import type {
  CertificateBand,
  FinalCertificateSettings,
} from '../../types/course';

/* ==========================================================================
   Score-band validation
   Bands use inclusive whole-number bounds (e.g. 0-59, 60-75, 76-100).
   Learner scores are floored to a whole percent before lookup, so 75.9%
   falls in the 60-75 band. Together the bands must cover 0-100 exactly once.
   ========================================================================== */

export interface BandValidation {
  valid: boolean;
  /** Problems with the band set as a whole (gaps, overlaps, coverage). */
  errors: string[];
  /** Problems with an individual band, keyed by band id. */
  bandErrors: Record<string, string>;
}

export function sortBands(bands: CertificateBand[]): CertificateBand[] {
  return [...bands].sort((a, b) => a.minScore - b.minScore || a.maxScore - b.maxScore);
}

export function validateBands(bands: CertificateBand[]): BandValidation {
  const errors: string[] = [];
  const bandErrors: Record<string, string> = {};

  if (bands.length === 0) {
    return { valid: false, errors: ['Add at least one score band.'], bandErrors };
  }

  for (const band of bands) {
    const problems: string[] = [];
    if (!band.name.trim()) problems.push('Name is required.');
    if (!Number.isInteger(band.minScore) || !Number.isInteger(band.maxScore)) {
      problems.push('Scores must be whole numbers.');
    } else {
      if (band.minScore < 0 || band.maxScore > 100) problems.push('Scores must be between 0 and 100.');
      if (band.minScore > band.maxScore) problems.push('Minimum score cannot be higher than the maximum.');
    }
    if (problems.length) bandErrors[band.id] = problems.join(' ');
  }

  const sorted = sortBands(bands);
  const certificateBands = sorted.filter((band) => band.outcome === 'certificate');
  if (certificateBands.length === 0) {
    errors.push('At least one band must issue a certificate.');
  }

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first && first.minScore > 0) errors.push(`Scores 0-${first.minScore - 1}% are not covered by any band.`);
  if (last && last.maxScore < 100) errors.push(`Scores ${last.maxScore + 1}-100% are not covered by any band.`);

  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (!previous || !current) continue;
    if (current.minScore <= previous.maxScore) {
      const message = `Overlaps with "${previous.name || 'previous band'}" (${previous.minScore}-${previous.maxScore}%).`;
      bandErrors[current.id] = bandErrors[current.id] ? `${bandErrors[current.id]} ${message}` : message;
      errors.push(`"${previous.name}" and "${current.name}" overlap.`);
    } else if (current.minScore > previous.maxScore + 1) {
      errors.push(
        `Gap between "${previous.name}" and "${current.name}": scores ${previous.maxScore + 1}-${current.minScore - 1}% are not covered.`,
      );
    }
  }

  // A not-passed band sitting above a certificate band would make a higher
  // score worse than a lower one.
  const lowestCertificate = certificateBands[0];
  if (lowestCertificate) {
    const misplaced = sorted.find(
      (band) => band.outcome === 'fail' && band.minScore > lowestCertificate.minScore,
    );
    if (misplaced) {
      errors.push(`"${misplaced.name}" does not issue a certificate but sits above a certificate band. Not-passed bands must be the lowest scores.`);
    }
  }

  const duplicateNames = sorted
    .map((band) => band.name.trim().toLowerCase())
    .filter((name, index, all) => name && all.indexOf(name) !== index);
  if (duplicateNames.length) errors.push('Each band needs a unique name.');

  return { valid: errors.length === 0 && Object.keys(bandErrors).length === 0, errors, bandErrors };
}

/* ==========================================================================
   Simple "levels" editing
   Admins only set where each certificate level STARTS. Ends are derived from
   the next level, and everything below the first level is "not passed", so
   the bands always cover 0-100% with no gaps or overlaps.
   ========================================================================== */

/**
 * Certificate levels in their stored order (lowest first). The order is kept
 * as-is while an admin types, so rows never jump; an out-of-order start is
 * reported by `levelErrors` instead.
 */
export function certificateLevels(bands: CertificateBand[]): CertificateBand[] {
  return bands.filter((band) => band.outcome === 'certificate');
}

/** Plain-language problems with the level starts, keyed by level id. */
export function levelErrors(bands: CertificateBand[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const levels = certificateLevels(bands);
  levels.forEach((level, index) => {
    const previous = levels[index - 1];
    if (!level.name.trim()) errors[level.id] = 'Give this level a name.';
    else if (previous && level.minScore <= previous.minScore) errors[level.id] = `Must start above ${previous.minScore}% (where "${previous.name}" starts).`;
    else if (level.minScore > 100) errors[level.id] = 'Must be 100% or lower.';
  });
  return errors;
}

/** Rebuilds contiguous bands from the certificate levels' start scores. */
export function normalizeLevels(bands: CertificateBand[], failTemplate?: CertificateBand): CertificateBand[] {
  const levels = certificateLevels(bands);
  const existingFail = bands.find((band) => band.outcome === 'fail') ?? failTemplate;
  const result: CertificateBand[] = [];
  const first = levels[0];
  if (first && first.minScore > 0) {
    result.push({
      id: existingFail?.id ?? `band_fail_${first.id}`,
      name: existingFail?.name || 'Not passed',
      description: existingFail?.description || 'Below the pass mark. The learner can try again.',
      template: existingFail?.template ?? first.template,
      allowUpgrade: false,
      outcome: 'fail',
      minScore: 0,
      maxScore: first.minScore - 1,
    });
  }
  levels.forEach((level, index) => {
    const next = levels[index + 1];
    result.push({ ...level, maxScore: next ? next.minScore - 1 : 100 });
  });
  return result;
}

/** Moves the start of one certificate level and re-derives every band. */
export function setLevelStart(bands: CertificateBand[], levelId: string, start: number): CertificateBand[] {
  const value = Math.max(0, Math.min(100, Math.round(start)));
  return normalizeLevels(bands.map((band) => (band.id === levelId ? { ...band, minScore: value } : band)));
}

export function resolveBand(bands: CertificateBand[], score: number): CertificateBand | null {
  const whole = Math.floor(Math.max(0, Math.min(100, score)));
  return sortBands(bands).find((band) => whole >= band.minScore && whole <= band.maxScore) ?? null;
}

/** Lowest score that earns any certificate (the course pass mark). */
export function passingScore(bands: CertificateBand[]): number | null {
  const firstCertificate = sortBands(bands).find((band) => band.outcome === 'certificate');
  return firstCertificate ? firstCertificate.minScore : null;
}

function bandRank(bands: CertificateBand[], bandId: string | null): number {
  if (!bandId) return -1;
  return sortBands(bands).findIndex((band) => band.id === bandId);
}

/* ==========================================================================
   Final-certificate attempt engine
   ========================================================================== */

export interface IssuedCertificate {
  certificateId: string;
  bandId: string;
  bandName: string;
  score: number;
  issuedAt: string;
}

export interface FinalCertificateState {
  attempts: { score: number; bandId: string | null; at: string }[];
  /** Highest band earned so far. Never downgraded by a later attempt. */
  earnedBandId: string | null;
  issued: IssuedCertificate[];
  failAttemptsUsed: number;
  upgradeAttemptsUsed: number;
}

export const EMPTY_FINAL_STATE: FinalCertificateState = {
  attempts: [],
  earnedBandId: null,
  issued: [],
  failAttemptsUsed: 0,
  upgradeAttemptsUsed: 0,
};

export type AttemptMode = 'first' | 'retake_after_fail' | 'upgrade';

export interface AttemptEligibility {
  allowed: boolean;
  mode: AttemptMode | null;
  reason: string;
}

function higherCertificateExists(bands: CertificateBand[], bandId: string): boolean {
  const sorted = sortBands(bands);
  const rank = sorted.findIndex((band) => band.id === bandId);
  return sorted.slice(rank + 1).some((band) => band.outcome === 'certificate');
}

export function finalAttemptEligibility(
  settings: FinalCertificateSettings,
  state: FinalCertificateState,
): AttemptEligibility {
  const earned = settings.bands.find((band) => band.id === state.earnedBandId) ?? null;

  if (!earned) {
    if (state.attempts.length === 0) {
      return { allowed: true, mode: 'first', reason: 'First attempt.' };
    }
    const limit = settings.maxFailRetakes;
    const retakesUsed = state.failAttemptsUsed - 1;
    if (limit === null || retakesUsed < limit) {
      const left = limit === null ? 'Unlimited retakes' : `${limit - retakesUsed} retake(s) left`;
      return { allowed: true, mode: 'retake_after_fail', reason: `Not passed yet. ${left}.` };
    }
    return { allowed: false, mode: null, reason: 'No retakes left. Contact the course administrator.' };
  }

  if (!earned.allowUpgrade || !higherCertificateExists(settings.bands, earned.id)) {
    return { allowed: false, mode: null, reason: `${earned.name} earned. No further attempts needed.` };
  }
  // BRD §15: whether upgrade attempts expire is a stakeholder decision; it is configurable here.
  const issuedAt = state.issued.find((issued) => issued.bandId === earned.id)?.issuedAt;
  if (settings.upgradeWindowDays !== null && issuedAt) {
    const closesAt = new Date(issuedAt).getTime() + settings.upgradeWindowDays * 86_400_000;
    if (Date.now() > closesAt) {
      return { allowed: false, mode: null, reason: `${earned.name} earned. The upgrade window closed on ${new Date(closesAt).toLocaleDateString('en-IN')}.` };
    }
  }
  const left = settings.upgradeAttempts - state.upgradeAttemptsUsed;
  if (left > 0) {
    return {
      allowed: true,
      mode: 'upgrade',
      reason: `${earned.name} earned. ${left} upgrade attempt(s) left. Your current certificate is kept whatever the result.`,
    };
  }
  return { allowed: false, mode: null, reason: `${earned.name} earned. Upgrade attempts used.` };
}

export type AttemptOutcomeKind = 'failed' | 'issued' | 'upgraded' | 'kept' | 'duplicate_prevented';

export interface AttemptOutcome {
  kind: AttemptOutcomeKind;
  band: CertificateBand | null;
  message: string;
  certificate: IssuedCertificate | null;
}

export function makeCertificateId(prefix: string): string {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix || 'PI'}-${year}-${random}`;
}

/**
 * Applies one final-assessment score. Guarantees:
 * - an earned certificate is never revoked by a weaker upgrade attempt;
 * - the same band is never issued twice to the same learner;
 * - attempts beyond the configured limits are rejected.
 */
export function recordFinalAttempt(
  settings: FinalCertificateSettings,
  state: FinalCertificateState,
  score: number,
  now = new Date().toISOString(),
): { state: FinalCertificateState; outcome: AttemptOutcome } {
  const eligibility = finalAttemptEligibility(settings, state);
  if (!eligibility.allowed) {
    return {
      state,
      outcome: { kind: 'kept', band: null, message: eligibility.reason, certificate: null },
    };
  }

  const band = resolveBand(settings.bands, score);
  const attempts = [...state.attempts, { score, bandId: band?.id ?? null, at: now }];
  const next: FinalCertificateState = { ...state, attempts };

  if (eligibility.mode === 'upgrade') next.upgradeAttemptsUsed += 1;

  if (!band || band.outcome === 'fail') {
    if (eligibility.mode === 'upgrade') {
      const kept = settings.bands.find((b) => b.id === state.earnedBandId);
      return {
        state: next,
        outcome: {
          kind: 'kept',
          band,
          message: `Upgrade not achieved. Your ${kept?.name ?? 'certificate'} is kept.`,
          certificate: null,
        },
      };
    }
    next.failAttemptsUsed += 1;
    return {
      state: next,
      outcome: {
        kind: 'failed',
        band,
        message: band?.description || 'Assessment not passed.',
        certificate: null,
      },
    };
  }

  if (bandRank(settings.bands, band.id) <= bandRank(settings.bands, state.earnedBandId)) {
    const kept = settings.bands.find((b) => b.id === state.earnedBandId);
    return {
      state: next,
      outcome: {
        kind: 'kept',
        band,
        message: `Upgrade not achieved (${band.name}). Your ${kept?.name ?? 'certificate'} is kept and no duplicate is issued.`,
        certificate: null,
      },
    };
  }

  // Safety net, e.g. when bands were edited after certificates were issued.
  if (state.issued.some((issued) => issued.bandId === band.id)) {
    return {
      state: next,
      outcome: {
        kind: 'duplicate_prevented',
        band,
        message: `${band.name} was already issued. No duplicate certificate was created.`,
        certificate: null,
      },
    };
  }

  const certificate: IssuedCertificate = {
    certificateId: makeCertificateId(settings.idPrefix),
    bandId: band.id,
    bandName: band.name,
    score,
    issuedAt: now,
  };
  const upgraded = state.earnedBandId !== null;
  next.earnedBandId = band.id;
  next.issued = [...state.issued, certificate];

  return {
    state: next,
    outcome: {
      kind: upgraded ? 'upgraded' : 'issued',
      band,
      message: upgraded ? `Upgraded to ${band.name}.` : `${band.name} issued.`,
      certificate,
    },
  };
}
