import { Download } from 'lucide-react';
import { Button } from '../ui/Button';

export interface ReportDownloadButtonProps {
  loading: boolean;
  onDownload: () => void;
}

/** Primary action of the report card. */
export function ReportDownloadButton({ loading, onDownload }: ReportDownloadButtonProps) {
  return (
    <Button
      variant="primary"
      onClick={onDownload}
      loading={loading}
      loadingLabel="Preparing..."
      icon={<Download size={17} aria-hidden="true" />}
      aria-label="Download report"
    >
      Download
    </Button>
  );
}
