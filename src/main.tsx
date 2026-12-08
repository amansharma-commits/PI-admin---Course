import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Design tokens and global styles first, then component-level styles.
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/sidebar.css';
import './styles/topbar.css';
import './styles/form.css';
import './styles/report.css';
import './styles/execution.css';
import './styles/toast.css';
import './styles/course.css';
import './styles/course-setup.css';

import { App } from './App';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root was not found in index.html.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
