import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  HeartHandshake,
  Languages,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  PhoneCall,
  UserCheck,
  Video,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/** Route of the screening report screen. */
export const REPORT_ROUTE = '/tools/screening-master-advance-report';

/** Route of the teacher-wise plan execution report screen. */
export const EXECUTION_REPORT_ROUTE = '/tools/plan-execution-report';

/** Route of the Student Screening module (empty placeholder screen). */
export const STUDENT_SCREENING_ROUTE = '/tools/student-screening';

/** Route of the Intervention Plan Executed module (empty placeholder screen). */
export const INTERVENTION_EXECUTED_ROUTE = '/tools/intervention-plan-executed';

/** Root route of the LMS Course Management module (nested course screens live below it). */
export const COURSES_ROUTE = '/lms/course-management';

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /**
   * Absolute route of the item. `undefined` means the module has no screen in
   * this build - the item stays visible but inert instead of pointing at an
   * arbitrary destination.
   */
  path?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'program-overview',
    label: 'Program Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'screening-questions', label: 'Screening Questions', icon: ClipboardList },
      { id: 'intervention', label: 'Intervention', icon: HeartHandshake },
      { id: 'translation', label: 'Translation', icon: Languages },
      { id: 'reports', label: 'Reports', icon: FileText, path: REPORT_ROUTE },
      { id: 'plan-execution', label: 'Plan Execution', icon: BarChart3, path: EXECUTION_REPORT_ROUTE },
      {
        id: 'student-screening',
        label: 'Student Screening',
        icon: UserCheck,
        path: STUDENT_SCREENING_ROUTE,
      },
      {
        id: 'intervention-plan-executed',
        label: 'Intervention Plan Executed',
        icon: ClipboardCheck,
        path: INTERVENTION_EXECUTED_ROUTE,
      },
      { id: 'tlm-review', label: 'TLM Review', icon: BookOpen },
      { id: 'grievance', label: 'Grievance', icon: LifeBuoy },
    ],
  },
  {
    id: 'lms',
    label: 'LMS',
    items: [
      { id: 'course-management', label: 'Course Management', icon: GraduationCap, path: COURSES_ROUTE },
      { id: 'lms-reports', label: 'Reports', icon: FileText },
      { id: 'lms-translation', label: 'Translation', icon: Languages },
    ],
  },
  {
    id: 'communication',
    label: 'Communication',
    items: [
      { id: 'notification', label: 'Notification', icon: Bell },
      { id: 'click-to-call', label: 'Click to call', icon: PhoneCall },
      { id: 'sms', label: 'SMS', icon: MessageSquare },
      { id: 'zoom-create', label: 'Zoom Create', icon: Video },
    ],
  },
];

/** Session shown in the top header - replace with the auth provider's profile. */
export const ADMIN_SESSION = {
  displayName: 'PI Admin',
  role: 'Super Admin',
  email: 'admin@projectinclusion.in',
  initials: 'PA',
};
