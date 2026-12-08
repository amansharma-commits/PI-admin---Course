import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ChevronDown, Menu, Settings } from 'lucide-react';
import { ADMIN_SESSION } from './navigation';

export interface TopHeaderProps {
  onOpenMenu: () => void;
}

export function TopHeader({ onOpenMenu }: TopHeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const popoverId = useId();
  const profileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Close when clicking/tapping outside the profile popover.
  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [profileOpen]);

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape' && profileOpen) {
      event.preventDefault();
      setProfileOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__menu"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          aria-controls="app-sidebar"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="topbar__module">
          <span className="topbar__module-icon" aria-hidden="true">
            <Settings size={17} />
          </span>
          <span>Tools &amp; Management</span>
          <ChevronDown size={14} className="topbar__module-chevron" aria-hidden="true" />
        </div>
      </div>

      <div className="topbar__right">
        <div className="topbar__user" ref={profileRef}>
          <button
            type="button"
            className="topbar__trigger"
            ref={triggerRef}
            aria-expanded={profileOpen}
            aria-controls={popoverId}
            aria-haspopup="true"
            onClick={() => setProfileOpen((open) => !open)}
            onKeyDown={handleTriggerKeyDown}
          >
            <span className="topbar__avatar" aria-hidden="true">
              {ADMIN_SESSION.initials}
            </span>
            <span className="topbar__user-text">
              <span className="topbar__user-name">{ADMIN_SESSION.displayName}</span>
              <span className="topbar__user-role">{ADMIN_SESSION.role}</span>
            </span>
            <ChevronDown size={16} aria-hidden="true" />
            <span className="sr-only">Open account menu</span>
          </button>

          {profileOpen ? (
            <div className="topbar__popover" id={popoverId} role="dialog" aria-label="Account">
              <div className="topbar__profile">
                <span className="topbar__avatar" aria-hidden="true">
                  {ADMIN_SESSION.initials}
                </span>
                <div>
                  <p className="topbar__profile-name">{ADMIN_SESSION.displayName}</p>
                  <span className="topbar__profile-role">{ADMIN_SESSION.role}</span>
                </div>
              </div>
              <div className="topbar__profile-meta">
                <span>
                  Signed in as <strong>{ADMIN_SESSION.email}</strong>
                </span>
                <span>Access: Tools &amp; Management</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
