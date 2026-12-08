import { ClipboardCheck } from 'lucide-react';
import { EmptyScreen } from '../components/ui/EmptyScreen';

/**
 * Placeholder screen behind the "Intervention Plan Executed" navigation entry.
 * Intentionally empty until the module is specified.
 */
export function InterventionPlanExecutedPage() {
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Intervention Plan Executed</h1>
          <p className="page-header__subtitle">
            Executed intervention plans across users and students.
          </p>
        </div>
      </header>

      <EmptyScreen
        icon={ClipboardCheck}
        title="Nothing here yet"
        description="This screen is reserved for Intervention Plan Executed. No filters, tables or data have been added to it yet."
      />
    </div>
  );
}
