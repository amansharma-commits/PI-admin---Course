import { CalendarCheck2, CalendarX2, CircleSlash } from 'lucide-react';
import type { AccessSettings, CourseVisibility, EnrollmentMode } from '../../../types/course';
import { useCourses } from '../../../services/course/courseStore';
import { audienceName, formatDate } from '../../../services/course/courseValidation';
import { SectionCard } from '../../../components/course/ui/CourseBadges';
import { Checkbox, DateField, RadioCards, Toggle } from '../../../components/course/ui/Fields';
import { PageIntro } from '../../../components/course/StepIntro';
import { useWorkspace } from '../workspaceContext';

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Plain-language status of the course for learners right now. */
function availability(published: boolean, access: AccessSettings): { tone: 'open' | 'closed' | 'off'; title: string; detail: string } {
  const today = todayIso();
  if (!published) return { tone: 'off', title: 'Not published yet', detail: 'Learners cannot see the course until you publish it.' };
  if (!access.active) return { tone: 'off', title: 'Switched off', detail: 'Published, but paused. Learners cannot open it.' };
  if (access.startDate && today < access.startDate) return { tone: 'closed', title: 'Scheduled', detail: `Opens on ${formatDate(access.startDate)}.` };
  if (access.endDate && today > access.endDate) return { tone: 'closed', title: 'Ended', detail: `Closed on ${formatDate(access.endDate)}.` };
  return { tone: 'open', title: 'Live', detail: access.enrollmentOpen ? 'Learners can join now.' : 'Running, but not accepting new learners.' };
}

/** BRD 6.9 - availability, enrolment, role-based access and prerequisites. */
export function AvailabilitySettings() {
  const { course, update } = useWorkspace();
  const courses = useCourses();
  const access = course.access;
  const setAccess = (patch: Partial<AccessSettings>) => update((c) => ({ ...c, access: { ...c.access, ...patch } }));

  const dateError = access.startDate && access.endDate && access.endDate < access.startDate ? 'The end date is before the start date.' : undefined;
  const status = availability(course.status === 'published', access);
  const StatusIcon = status.tone === 'open' ? CalendarCheck2 : status.tone === 'closed' ? CalendarX2 : CircleSlash;
  const otherCourses = courses.filter((c) => c.id !== course.id && c.status !== 'archived');

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro eyebrow="Course settings · Availability & enrolment" title="When and how learners get in" text="Dates, who can see the course, how learners join, and any course they need to finish first." />

      <div className={`cm-availability cm-availability--${status.tone}`} role="status">
        <StatusIcon size={20} aria-hidden="true" />
        <div>
          <p className="cm-availability__title">{status.title}</p>
          <p className="cm-small">{status.detail}</p>
        </div>
      </div>

      <div className="cm-split">
        <div className="cm-split__main">
          <SectionCard title="Dates and status">
            <div className="cm-stack">
              <div className="cm-form-grid">
                <DateField label="Opens on" value={access.startDate} hint="Leave empty to open as soon as the course is published." onChange={(startDate) => setAccess({ startDate })} />
                <DateField label="Closes on" value={access.endDate} min={access.startDate || undefined} error={dateError} hint={dateError ? undefined : 'Leave empty to keep it open.'} onChange={(endDate) => setAccess({ endDate })} />
              </div>
              <Toggle label="Course is switched on" description="Turn off to pause the course for everyone without unpublishing it. Progress is kept." checked={access.active} onChange={(active) => setAccess({ active })} />
            </div>
          </SectionCard>

          <SectionCard title="Who can see it and how they join" description="BRD 6.9: target roles, enrolment method and access restrictions.">
            <div className="cm-stack">
              <RadioCards<EnrollmentMode>
                legend="How learners join"
                columns={2}
                value={access.enrollmentMode}
                onChange={(enrollmentMode) => setAccess({ enrollmentMode, audienceAccess: access.audienceAccess.map((entry) => ({ ...entry, enrollment: enrollmentMode })) })}
                options={[
                  { id: 'open', title: 'Learners join themselves', description: 'Anyone the course is for can enrol.' },
                  { id: 'admin_assigned', title: 'An administrator adds learners', description: 'Only people an admin adds can take it.' },
                ]}
              />
              <RadioCards<CourseVisibility>
                legend="Who can see it in the course list"
                columns={3}
                value={access.visibility}
                onChange={(visibility) => setAccess({ visibility, roleBased: visibility !== 'listed' })}
                options={[
                  { id: 'audience_only', title: 'Only the chosen roles', description: 'Recommended' },
                  { id: 'listed', title: 'Everyone' },
                  { id: 'hidden', title: 'Nobody', description: 'Reached only by assignment' },
                ]}
              />
            </div>
          </SectionCard>

          <SectionCard title="Enrolment window" description="Optional. Use this to close enrolment before the course ends.">
            <div className="cm-stack">
              <Toggle label="Accept new learners" description="When off, only learners already enrolled can continue." checked={access.enrollmentOpen} onChange={(enrollmentOpen) => setAccess({ enrollmentOpen })} />
              {access.enrollmentOpen ? (
                <div className="cm-form-grid">
                  <DateField label="Enrolment opens" value={access.enrollmentStart} onChange={(enrollmentStart) => setAccess({ enrollmentStart })} />
                  <DateField
                    label="Enrolment closes"
                    value={access.enrollmentEnd}
                    min={access.enrollmentStart || undefined}
                    error={access.enrollmentStart && access.enrollmentEnd && access.enrollmentEnd < access.enrollmentStart ? 'Closes before it opens.' : undefined}
                    onChange={(enrollmentEnd) => setAccess({ enrollmentEnd })}
                  />
                </div>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title="Prerequisite courses" description="Learners must finish these courses before they can start this one (BRD 6.9).">
            {otherCourses.length === 0 ? (
              <p className="cm-muted cm-small">There are no other courses to choose from yet.</p>
            ) : (
              <div className="cm-check-grid">
                {otherCourses.map((other) => (
                  <Checkbox
                    key={other.id}
                    label={other.name}
                    description={other.status === 'published' ? `Live · v${other.version}` : 'Draft'}
                    checked={course.prerequisiteCourseIds.includes(other.id)}
                    onChange={(checked) =>
                      update((c) => ({
                        ...c,
                        prerequisiteCourseIds: checked ? [...c.prerequisiteCourseIds, other.id] : c.prerequisiteCourseIds.filter((id) => id !== other.id),
                      }))
                    }
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </div>

        <aside className="cm-split__side" aria-label="Who can access">
          <section className="cm-card cm-sticky">
            <div className="cm-card__body">
              <p className="cm-eyebrow">Summary</p>
              <ul className="cm-access-summary">
                <li>For: {course.audiences.length ? course.audiences.map(audienceName).join(', ') : 'no one yet'}</li>
                <li>{access.enrollmentMode === 'open' ? 'Learners join themselves' : 'An administrator adds learners'}</li>
                <li>{access.visibility === 'listed' ? 'Listed for everyone' : access.visibility === 'audience_only' ? 'Visible to the chosen roles' : 'Hidden from the list'}</li>
                <li>
                  {access.startDate ? formatDate(access.startDate) : 'On publish'} → {access.endDate ? formatDate(access.endDate) : 'no end date'}
                </li>
              </ul>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
