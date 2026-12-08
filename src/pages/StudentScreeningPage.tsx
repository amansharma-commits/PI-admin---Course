import { UserCheck } from 'lucide-react';
import { EmptyScreen } from '../components/ui/EmptyScreen';

/**
 * Placeholder screen behind the "Student Screening" navigation entry.
 * Intentionally empty until the module is specified.
 */
export function StudentScreeningPage() {
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Student Screening</h1>
          <p className="page-header__subtitle">
            Screening records for students under intervention.
          </p>
        </div>
      </header>

      <EmptyScreen
        icon={UserCheck}
        title="Nothing here yet"
        description="This screen is reserved for Student Screening. No filters, tables or data have been added to it yet."
      />
    </div>
  );
}
