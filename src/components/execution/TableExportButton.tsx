import { Download } from 'lucide-react';

export interface TableExportButtonProps {
  onClick: () => void;
  /** True while the spreadsheet is being generated. */
  exporting: boolean;
  disabled?: boolean;
}

/**
 * Shared "Export to Excel" control used by both execution tables, so the
 * User-wise and Student-wise toolbars stay identical.
 */
export function TableExportButton({ onClick, exporting, disabled = false }: TableExportButtonProps) {
  return (
    <button
      type="button"
      className="exec-export-btn"
      onClick={onClick}
      disabled={disabled || exporting}
      title="Download this table plus its detail rows as an Excel (.xlsx) workbook"
    >
      {exporting ? (
        <span className="exec-export-btn__spinner" aria-hidden="true" />
      ) : (
        <Download size={15} aria-hidden="true" />
      )}
      <span>{exporting ? 'Exporting…' : 'Export to Excel'}</span>
    </button>
  );
}
