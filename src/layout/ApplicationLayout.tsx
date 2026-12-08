import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';

const COLLAPSED_STORAGE_KEY = 'pi.admin.sidebar.collapsed';

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function ApplicationLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // The drawer remembers the route it was opened on, so navigating away closes
  // it during render (no effect needed).
  const [drawerState, setDrawerState] = useState({ open: false, at: location.pathname });

  const drawerOpen = drawerState.open && drawerState.at === location.pathname;

  const openDrawer = () => setDrawerState({ open: true, at: location.pathname });
  const closeDrawer = useCallback(
    () => setDrawerState((current) => (current.open ? { ...current, open: false } : current)),
    [],
  );

  // Escape closes the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, closeDrawer]);

  // Prevent background scrolling while the drawer is open.
  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Storage may be unavailable (private mode) - state still applies.
      }
      return next;
    });
  };

  return (
    <div className="app" data-collapsed={collapsed} data-drawer-open={drawerOpen}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapse} onNavigate={closeDrawer} />

      {drawerOpen ? (
        <button
          type="button"
          className="app__backdrop"
          aria-label="Close navigation menu"
          onClick={closeDrawer}
        />
      ) : null}

      <div className="app__main">
        <TopHeader onOpenMenu={openDrawer} />
        <main className="app__content" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
