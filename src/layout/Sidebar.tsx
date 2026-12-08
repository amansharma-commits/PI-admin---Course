import { useId, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { NAV_GROUPS } from './navigation';
import type { NavItem } from './navigation';

export interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onNavigate: () => void;
}

function SidebarItem({
  item,
  isActive,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  if (!item.path) {
    return (
      <button
        type="button"
        className="sidebar__item"
        aria-disabled="true"
        title={`${item.label} - not available in this build`}
        onClick={onNavigate}
      >
        <Icon size={17} aria-hidden="true" />
        <span className="sidebar__item-label">{item.label}</span>
      </button>
    );
  }

  return (
    <NavLink
      to={item.path}
      className={`sidebar__item${isActive ? ' is-active' : ''}`}
      aria-current={isActive ? 'page' : undefined}
      onClick={onNavigate}
      title={item.label}
    >
      <Icon size={17} aria-hidden="true" />
      <span className="sidebar__item-label">{item.label}</span>
    </NavLink>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, onNavigate }: SidebarProps) {
  const location = useLocation();
  const groupIdPrefix = useId();
  const [closedGroups, setClosedGroups] = useState<string[]>([]);

  const toggleGroup = (groupId: string) => {
    setClosedGroups((current) =>
      current.includes(groupId)
        ? current.filter((id) => id !== groupId)
        : [...current, groupId],
    );
  };

  return (
    <aside className="sidebar" id="app-sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__logo" aria-hidden="true">
          PI
        </span>
        <span className="sidebar__brand-name">Project Inclusion</span>
      </div>

      <nav className="sidebar__scroll" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const expanded = !closedGroups.includes(group.id);
          const listId = `${groupIdPrefix}-${group.id}`;

          return (
            <div className="sidebar__group" key={group.id}>
              <button
                type="button"
                className="sidebar__group-toggle"
                aria-expanded={expanded}
                aria-controls={listId}
                onClick={() => toggleGroup(group.id)}
                title={collapsed ? group.label : undefined}
              >
                <span>{group.label}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              <ul className="sidebar__list" id={listId} hidden={!expanded}>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <SidebarItem
                      item={item}
                      isActive={
                        Boolean(item.path) &&
                        (location.pathname === item.path || location.pathname.startsWith(`${item.path}/`))
                      }
                      onNavigate={onNavigate}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="sidebar__footer">
        <button
          type="button"
          className="sidebar__collapse"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed}
          aria-controls="app-sidebar"
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
