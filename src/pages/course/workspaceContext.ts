import { useOutletContext } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { Award, CalendarDays, ClipboardCheck, FileText, MessageSquare, Route } from 'lucide-react';
import type { Course } from '../../types/course';
import type { CourseIssue } from '../../services/course/courseValidation';

/** Every page in the course workspace edits one shared working copy. */
export interface WorkspaceApi {
  course: Course;
  update: (recipe: (course: Course) => Course) => void;
  patch: (patch: Partial<Course>) => void;
  dirty: boolean;
  save: () => boolean;
  /** Saves and publishes the working copy as the next live version. */
  publish: () => boolean;
  issues: CourseIssue[];
}

export function useWorkspace(): WorkspaceApi {
  return useOutletContext<WorkspaceApi>();
}

export interface SettingsSection {
  id: 'general' | 'progression' | 'assessments' | 'feedback' | 'certificates' | 'availability';
  label: string;
  hint: string;
  icon: LucideIcon;
}

/** BRD 6.3 - Course Settings: how the course behaves. */
export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'general', label: 'General information', hint: 'Name, description and audience', icon: FileText },
  { id: 'progression', label: 'Learning progression', hint: 'How learners move forward', icon: Route },
  { id: 'assessments', label: 'Assessment rules', hint: 'Pass marks and tries', icon: ClipboardCheck },
  { id: 'feedback', label: 'Feedback policy', hint: 'Optional, never scored', icon: MessageSquare },
  { id: 'certificates', label: 'Certificates', hint: 'What learners earn', icon: Award },
  { id: 'availability', label: 'Availability & enrolment', hint: 'Dates and who can join', icon: CalendarDays },
];

/**
 * Which workspace an issue belongs to, from its fix link. Lets the Overview
 * show a count per settings section and for the builder.
 */
export function issueSection(issue: CourseIssue): 'general' | 'progression' | 'certificates' | 'availability' | 'builder' | 'other' {
  const to = issue.to ?? '';
  if (to.startsWith('builder')) return 'builder';
  if (to === 'settings/general') return 'general';
  if (to === 'settings/progression') return 'progression';
  if (to === 'settings/certificates') return 'certificates';
  if (to === 'settings/availability') return 'availability';
  return 'other';
}
