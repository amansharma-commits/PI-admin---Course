import { Link } from 'react-router-dom';
import { REPORT_ROUTE } from '../layout/navigation';

export function NotFoundPage() {
  return (
    <div className="info-page">
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist in this build.</p>
      <Link className="btn btn--primary" to={REPORT_ROUTE}>
        Go to Screening Master Advance Report
      </Link>
    </div>
  );
}
