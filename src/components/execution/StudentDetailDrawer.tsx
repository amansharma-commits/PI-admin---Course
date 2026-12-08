import { useState } from 'react';
import {
  Brain,
  CalendarCheck,
  ChartColumn,
  ChevronDown,
  CircleCheck,
  Eye,
  FileText,
  LayoutGrid,
  Layers,
  Maximize2,
  MessageSquare,
  Minimize2,
  PersonStanding,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type {
  StudentExecutionRow,
  StudentObservation,
  StudentPlanDetail,
} from '../../types/executionReport';
import { OBSERVATION_STATUS_CLASSES, OBSERVATION_STATUS_LABELS } from '../../types/executionReport';

export interface StudentDetailDrawerProps {
  student: StudentExecutionRow | null;
  onClose: () => void;
}

function PlanCell({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div>
      <p className={`obs-table__plan-text${expanded ? ' is-expanded' : ''}`}>
        {text}
      </p>
      <button
        type="button"
        className="link-button obs-plan-toggle"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
      >
        {expanded ? 'View less' : 'View more'}
      </button>
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

function formatIsoDate(value: string | null): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year}`;
}

interface ObservationRow {
  domainName: string;
  subDomainName: string;
  observation: StudentObservation;
}

function flattenObservations(student: StudentPlanDetail | StudentExecutionRow): ObservationRow[] {
  return student.domains.flatMap((domain) =>
    domain.subDomains.flatMap((sub) =>
      sub.observations.map((observation) => ({
        domainName: domain.domainName,
        subDomainName: sub.subDomainName,
        observation,
      })),
    ),
  );
}

/* Domain colour system: one tint per kind of domain (rose / green / blue /
   violet / amber), matched by name so the same domain always reads the same
   across drawers, with an index-based fallback for anything unexpected. */
const DOMAIN_TONES = [
  { icon: Users, tone: 'rose' },
  { icon: PersonStanding, tone: 'green' },
  { icon: Eye, tone: 'blue' },
  { icon: Brain, tone: 'violet' },
  { icon: MessageSquare, tone: 'amber' },
] as const;

function domainToneIndex(name: string): number {
  const key = name.toLowerCase();
  if (/social|emotional|behaviou?r/.test(key)) return 0;
  if (/motor|physical|movement/.test(key)) return 1;
  if (/vision|hearing|sensory|speech/.test(key)) return 2;
  if (/cognit|memory|attention|reasoning|think/.test(key)) return 3;
  if (/language|communicat|read|writ/.test(key)) return 4;
  return -1;
}

function domainTone(name: string) {
  const index = domainToneIndex(name);
  // Unknown domain kinds stay neutral rather than borrowing a colour.
  if (index < 0) return { Icon: Layers, tone: 'slate' };
  const entry = DOMAIN_TONES[index];
  return { Icon: entry.icon, tone: entry.tone };
}

export function StudentDetailDrawer({ student, onClose }: StudentDetailDrawerProps) {
  // Domains start collapsed: nothing is listed until a card (or Expand All)
  // is opened, so the drawer opens as a short scannable list of domains.
  const [openDomains, setOpenDomains] = useState<Record<string, boolean>>({});

  if (!student) return null;

  const userTypeLabel =
    student.userType === 'special_educator'
      ? 'Special Educator'
      : student.userType === 'professional'
        ? 'Professional'
        : 'Teacher';

  const userTagClass =
    student.userType === 'special_educator'
      ? 'user-type-tag--special_educator'
      : student.userType === 'professional'
        ? 'user-type-tag--professional'
        : 'user-type-tag--teacher';

  // Accordion: opening a domain closes the others, so only one table is ever on
  // screen — the same behaviour as the student list in the User-wise drawer.
  const toggleDomain = (domainId: string) => {
    setOpenDomains((prev) => (prev[domainId] ? {} : { [domainId]: true }));
  };

  const allObservations = flattenObservations(student);

  // Every sub-domain shows its table, so "Expand All" only drives the domains.
  const everythingOpen = student.domains.every((domain) => openDomains[domain.domainId]);

  const toggleAll = () => {
    if (everythingOpen) {
      setOpenDomains({});
      return;
    }

    setOpenDomains(
      Object.fromEntries(student.domains.map((domain) => [domain.domainId, true])),
    );
  };

  // Single source for the tile figure: the achieved-progress percentage and the
  // bar under it always agree.
  const progressPct =
    student.progressAchieved !== undefined
      ? student.progressAchieved
      : student.plansAssigned > 0
        ? Math.round((student.plansExecuted / student.plansAssigned) * 100)
        : 0;

  return (
    <div className="drawer-overlay" onClick={onClose} role="presentation">
      <aside
        className="drawer drawer--open"
        role="dialog"
        aria-labelledby="student-drawer-title"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer__head">
          <div className="drawer__ident">
            <span className="drawer__avatar" aria-hidden="true">
              {initials(student.studentName)}
            </span>
            <div className="drawer__ident-text">
              <div className="drawer__name-row">
                <h3 id="student-drawer-title">{student.studentName}</h3>
                <span className="student-class-badge">{student.className}</span>
                <span className="drawer__pi-badge">
                  <span className="drawer__pi-badge-label">ID</span>
                  <span>{student.studentId}</span>
                </span>
              </div>
              <div className="drawer__school-row">
                <span className="drawer__school-name">{student.schoolName}</span>
                <ul className="drawer__chips">
                  {student.blockName && (
                    <li className="drawer__chip">
                      <span className="drawer__chip-value">{student.blockName}</span>
                    </li>
                  )}
                  {student.districtName && (
                    <li className="drawer__chip">
                      <span className="drawer__chip-value">{student.districtName}</span>
                    </li>
                  )}
                  {student.stateName && (
                    <li className="drawer__chip">
                      <span className="drawer__chip-value">{student.stateName}</span>
                    </li>
                  )}
                </ul>
              </div>
              <div className="student__teacher-row">
                <UserRound size={13} aria-hidden="true" className="student__teacher-icon" />
                <span className="student__teacher-label">Assigned {userTypeLabel}:</span>
                <strong className="student__teacher-name">{student.teacherName}</strong>
                <span className={`user-type-tag ${userTagClass}`}>{userTypeLabel}</span>
                <span className="student__teacher-id">({student.teacherPiId})</span>
              </div>
            </div>
          </div>

          <div className="drawer__head-side">
            {student.lastExecutionDate && (
              <span
                className="drawer__chip drawer__chip--date"
                title={`Last Execution Date: ${student.lastExecutionDate}`}
              >
                <span className="drawer__chip-date-head">
                  <CalendarCheck size={13} className="drawer__chip-icon" aria-hidden="true" />
                  <span className="drawer__chip-label">Last Execution Date</span>
                </span>
                <span className="drawer__chip-value">
                  {formatIsoDate(student.lastExecutionDate)}
                </span>
              </span>
            )}
            <button
              type="button"
              className="drawer__close"
              onClick={onClose}
              aria-label="Close drawer"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <section className="drawer__summary" aria-label="Student overview">
          <div className="stat-grid">
            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--violet" aria-hidden="true">
                <FileText size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{student.plansAssigned}</span>
                <span className="stat-tile__label">Observations</span>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--green" aria-hidden="true">
                <CircleCheck size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{student.plansExecuted}</span>
                <span className="stat-tile__label">Plans Executed</span>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--blue" aria-hidden="true">
                <ChartColumn size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{progressPct}%</span>
                <span className="stat-tile__label">Progress Achieved</span>
                <span className="stat-tile__bar" aria-hidden="true">
                  <span
                    className={`stat-tile__bar-fill${progressPct >= 100 ? ' stat-tile__bar-fill--complete' : ''}`}
                    style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                  />
                </span>
              </div>
            </div>

            <div className="stat-tile">
              <span className="stat-tile__icon stat-tile__icon--orange" aria-hidden="true">
                <LayoutGrid size={16} />
              </span>
              <div className="stat-tile__text">
                <span className="stat-tile__value">{student.domains.length}</span>
                <span className="stat-tile__label">Identified Domains</span>
              </div>
            </div>
          </div>
        </section>

        <div className="drawer__body">
          <section className="student__section" aria-label="Domains and observations">
            <div className="student__sec-head">
              <h4 className="student__sec-title">Observations</h4>
              <span className="student__sec-caption">{allObservations.length} total</span>
              <button type="button" className="student__expand-all" onClick={toggleAll}>
                {everythingOpen ? (
                  <Minimize2 size={13} aria-hidden="true" />
                ) : (
                  <Maximize2 size={13} aria-hidden="true" />
                )}
                {everythingOpen ? 'Collapse All' : 'Expand All'}
              </button>
            </div>

            <div className="dom-groups">
              {student.domains.map((domain) => {
                const { Icon, tone } = domainTone(domain.domainName);
                const domainCount = domain.subDomains.reduce(
                  (acc, sub) => acc + sub.observations.length,
                  0,
                );
                const domainOpen = Boolean(openDomains[domain.domainId]);
                // One table per domain: its sub-domains' observations in a
                // single list, each row badged with the sub-domain it came from.
                const domainObservations = domain.subDomains.flatMap((subDomain) =>
                  subDomain.observations.map((observation) => ({
                    observation,
                    subDomainName: subDomain.subDomainName,
                  })),
                );

                return (
                  <div
                    key={domain.domainId}
                    className={`dom-card dom-card--${tone}${domainOpen ? ' is-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="dom-card__head"
                      onClick={() => toggleDomain(domain.domainId)}
                      aria-expanded={domainOpen}
                    >
                      <span className="dom-card__icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="dom-card__name">{domain.domainName}</span>
                      <span className="dom-card__count">{domainCount}</span>
                      <span className="dom-card__meta">
                        {domainCount} {domainCount === 1 ? 'observation' : 'observations'}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`dom-card__caret${domainOpen ? ' is-open' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {domainOpen && (
                      <div className="dom-card__body">
                        <div className="obs-table-wrap">
                          <table className="obs-table">
                            <thead>
                              <tr>
                                <th style={{ width: '40px' }}>#</th>
                                <th>Observation</th>
                                <th>Intervention Plan</th>
                                <th style={{ width: '120px' }}>Execution Status</th>
                                <th style={{ width: '110px' }}>Achieved Level</th>
                              </tr>
                            </thead>
                            <tbody>
                              {domainObservations.map(
                                ({ observation: obs, subDomainName }, rowIndex) => (
                                  <tr key={obs.observationId}>
                                    <td className="mono" style={{ color: '#64748B' }}>
                                      {rowIndex + 1}
                                    </td>
                                    {/* Caption above the text, not beside it:
                                        the sub-domain names the row, the
                                        observation reads on its own. */}
                                    <td className="obs-table__obs">
                                      <span className="obs-table__badge">
                                        {subDomainName}
                                      </span>
                                      <p className="obs-table__desc">
                                        {obs.description}
                                      </p>
                                    </td>
                                    <td>
                                      {obs.interventionPlanDescription ? (
                                        <PlanCell text={obs.interventionPlanDescription} />
                                      ) : (
                                        <span style={{ color: '#94A3B8' }}>—</span>
                                      )}
                                    </td>
                                    <td className="obs-table__status">
                                      <span className={OBSERVATION_STATUS_CLASSES[obs.executionStatus]}>
                                        {OBSERVATION_STATUS_LABELS[obs.executionStatus]}
                                      </span>
                                    </td>
                                    <td className="obs-table__level">
                                      {obs.achievedLevel ? (
                                        <span className="obs-level">{obs.achievedLevel}</span>
                                      ) : (
                                        <span className="obs-level--empty">—</span>
                                      )}
                                      {/* Each execution is dated — shown under
                                          the level pill, exactly like the
                                          User-wise table. */}
                                      {obs.lastMarkedDate ? (
                                        <span
                                          className="obs-table__date"
                                          title={`Executed on ${obs.lastMarkedDate}`}
                                        >
                                          {formatIsoDate(obs.lastMarkedDate)}
                                        </span>
                                      ) : null}
                                    </td>
                                  </tr>
                                ),
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
