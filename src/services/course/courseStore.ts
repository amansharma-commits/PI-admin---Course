import { useSyncExternalStore } from 'react';
import type { Course, CourseStatus, HistoryEntry, LiveSnapshot } from '../../types/course';
import { seedCourses } from '../mock/mockCourses';
import { cloneCourse, newId, nowIso } from './factories';
import { withRules } from './rules';

/**
 * Course repository for the Course Management module.
 *
 * Courses are kept in localStorage (seeded with demo courses) so every screen
 * works before the LMS backend exists. To connect an API, replace `load` and
 * `persist`; the screens only call the functions exported here.
 *
 * Versioning (BRD 5.8 / AC-020): publishing creates a new live version. Edits
 * to a published course are kept in the working copy and learners keep seeing
 * the live version until the admin publishes again.
 */

const STORAGE_KEY = 'pi.admin.lms.courses.v2';

type Listener = () => void;

/** The version learners see, i.e. everything except version metadata and history. */
export function snapshotOf(course: Course): LiveSnapshot {
  const { liveSnapshot: _live, history: _history, ...rest } = course;
  return rest;
}

/** True when a published course has edits that are not published yet. */
export function hasUnpublishedChanges(course: Course): boolean {
  if (course.status !== 'published' || !course.liveSnapshot) return false;
  return JSON.stringify(snapshotOf(course)) !== JSON.stringify(course.liveSnapshot);
}

/** The course as learners see it right now. */
export function liveCourse(course: Course): Course {
  if (course.status !== 'published' || !course.liveSnapshot) return course;
  return { ...course.liveSnapshot, liveSnapshot: null, history: course.history };
}

function normalize(course: Course): Course {
  const derived = withRules(course);
  // A published course always has a live snapshot to show learners.
  if (derived.status === 'published' && !derived.liveSnapshot) {
    return { ...derived, version: Math.max(1, derived.version), publishedAt: derived.publishedAt ?? derived.updatedAt, liveSnapshot: snapshotOf(derived) };
  }
  return derived;
}

let courses: Course[] = load();
const listeners = new Set<Listener>();

function load(): Course[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Course[];
      if (Array.isArray(parsed)) return parsed.map(normalize);
    }
  } catch {
    // Corrupt or unavailable storage - fall back to the seed.
  }
  const seeded = seedCourses().map(normalize);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Storage unavailable - the seed still works for this session.
  }
  return seeded;
}

export class StorageFullError extends Error {
  constructor() {
    super('Browser storage is full. Remove large images (thumbnails, certificate backgrounds) and try again.');
  }
}

function persist(next: Course[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') throw new StorageFullError();
  }
}

function commit(next: Course[]) {
  persist(next);
  courses = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* --- History (BRD auditability) ---------------------------------------------- */

const AREA_LABELS: [keyof Course, string][] = [
  ['name', 'course details'],
  ['description', 'course details'],
  ['category', 'course details'],
  ['durationMinutes', 'course details'],
  ['objectives', 'course details'],
  ['prerequisites', 'course details'],
  ['prerequisiteCourseIds', 'availability'],
  ['audiences', 'audience'],
  ['introduction', 'welcome page'],
  ['modules', 'course outline'],
  ['preAssessment', 'starting quiz'],
  ['finalAssessment', 'final exam'],
  ['feedback', 'feedback'],
  ['progression', 'learning path'],
  ['certificates', 'certificates'],
  ['access', 'availability'],
];

/** Plain-language list of what changed between two versions of the course. */
export function describeChanges(before: Course, after: Course): string {
  const areas = new Set<string>();
  for (const [key, label] of AREA_LABELS) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) areas.add(label);
  }
  if (areas.size === 0) return 'Saved';
  return `Changed ${[...areas].join(', ')}`;
}

function addHistory(course: Course, summary: string): Course {
  const entry: HistoryEntry = { id: newId('h'), at: nowIso(), summary };
  return { ...course, history: [entry, ...course.history].slice(0, 40) };
}

/* --- Hooks ----------------------------------------------------------------------- */

export function useCourses(): Course[] {
  return useSyncExternalStore(subscribe, () => courses);
}

export function useCourse(courseId: string | undefined): Course | undefined {
  return useSyncExternalStore(subscribe, () => courses.find((course) => course.id === courseId));
}

/* --- Commands ---------------------------------------------------------------------- */

export function getCourse(courseId: string): Course | undefined {
  return courses.find((course) => course.id === courseId);
}

/** Saves the working copy (draft or pending changes). Throws StorageFullError when storage is full. */
export function saveCourse(course: Course, summary?: string): Course {
  const previous = courses.find((c) => c.id === course.id);
  const base = withRules({ ...course, updatedAt: nowIso() });
  const logged = previous && !summary ? addHistory(base, describeChanges(previous, base)) : summary ? addHistory(base, summary) : base;
  const exists = Boolean(previous);
  commit(exists ? courses.map((c) => (c.id === course.id ? logged : c)) : [logged, ...courses]);
  return logged;
}

/**
 * Publishes the working copy as the next live version. Learners see this
 * snapshot until the next publish.
 */
export function publishCourse(course: Course): Course {
  const version = Math.max(course.version, 0) + 1;
  const timestamp = nowIso();
  const draft = withRules({ ...course, status: 'published', version, publishedAt: timestamp, updatedAt: timestamp });
  const published: Course = { ...draft, liveSnapshot: snapshotOf(draft) };
  const logged = addHistory(published, `Published version ${version}`);
  commit(courses.map((c) => (c.id === course.id ? logged : c)));
  return logged;
}

export function setCourseStatus(courseId: string, status: CourseStatus): void {
  const summary = status === 'archived' ? 'Archived the course' : status === 'draft' ? 'Moved to draft' : 'Published';
  commit(
    courses.map((c) => {
      if (c.id !== courseId) return c;
      const next = { ...c, status, updatedAt: nowIso() };
      return addHistory(next, summary);
    }),
  );
}

export function duplicateCourse(courseId: string): Course | undefined {
  const source = getCourse(courseId);
  if (!source) return undefined;
  const copy = withRules(addHistory(cloneCourse(source), `Duplicated from "${source.name}"`));
  const index = courses.findIndex((c) => c.id === courseId);
  const next = [...courses];
  next.splice(index + 1, 0, copy);
  commit(next);
  return copy;
}

export function deleteCourse(courseId: string): void {
  commit(courses.filter((c) => c.id !== courseId));
}

/** Restores the seeded demo catalogue (used by the dashboard's reset action). */
export function resetDemoCourses(): void {
  commit(seedCourses().map(normalize));
}
