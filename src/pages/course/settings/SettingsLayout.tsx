import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { COURSES_ROUTE } from '../../../layout/navigation';
import { SETTINGS_SECTIONS, issueSection, useWorkspace } from '../workspaceContext';

/** BRD 6.3 - Course Settings workspace with its own section navigation. */
export function SettingsLayout() {
  const context = useWorkspace();
  const { course, issues } = context;
  const location = useLocation();
  const base = `${COURSES_ROUTE}/${course.id}/settings`;
  const errors = issues.filter((issue) => issue.severity === 'error');
  const countFor = (id: string) => {
    const section = id === 'general' ? 'general' : id === 'progression' ? 'progression' : id === 'certificates' ? 'certificates' : id === 'availability' ? 'availability' : null;
    return section ? errors.filter((issue) => issueSection(issue) === section).length : 0;
  };

  return (
    <div className="cm-settings">
      <aside className="cm-settings__nav" aria-label="Settings sections">
        <p className="cm-eyebrow">Course settings</p>
        <ul>
          {SETTINGS_SECTIONS.map((section) => {
            const problems = countFor(section.id);
            const active = location.pathname.startsWith(`${base}/${section.id}`);
            return (
              <li key={section.id}>
                <NavLink to={`${base}/${section.id}`} className={`cm-settings__link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                  <section.icon size={16} aria-hidden="true" />
                  <span>{section.label}</span>
                  {problems > 0 ? (
                    <span className="cm-settings__todo" title={`${problems} to fix`}>
                      <XCircle size={14} aria-hidden="true" />
                      <span className="sr-only">{problems} to fix</span>
                    </span>
                  ) : (
                    <CheckCircle2 size={14} className="cm-settings__ok" aria-hidden="true" />
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </aside>
      <div className="cm-settings__body">
        <Outlet context={context} />
      </div>
    </div>
  );
}
