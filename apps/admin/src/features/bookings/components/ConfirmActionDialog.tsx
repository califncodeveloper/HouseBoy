import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ConfirmActionDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: 'default' | 'destructive';
  requireReason?: boolean;
  showReasonInput?: boolean;
  reasonPlaceholder?: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onConfirm: (reason?: string) => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmActionDialog: React.FC<ConfirmActionDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'default',
  requireReason = false,
  showReasonInput = false,
  reasonPlaceholder = 'Optional reason or note...',
  isSubmitting = false,
  errorMessage,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (requireReason && trimmed.length < 3) {
      setValidationError('Please provide a reason (at least 3 characters).');
      return;
    }
    setValidationError(null);
    await onConfirm(trimmed || undefined);
    setReason('');
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setReason('');
    setValidationError(null);
    onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E1E5EA] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={
                confirmVariant === 'destructive'
                  ? 'flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-600'
                  : 'flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#1746A2]'
              }
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-bold font-heading text-[#182230]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F8F9FA] hover:text-[#182230]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[#64748B]">{description}</p>

        {showReasonInput && (
          <div className="mt-4 space-y-1.5">
            <label className="text-xs font-semibold text-[#182230]">
              {requireReason ? 'Reason (required)' : 'Note / Reason (optional)'}
            </label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              disabled={isSubmitting}
            />
          </div>
        )}

        {(validationError || errorMessage) && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            {validationError || errorMessage}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            variant={confirmVariant === 'destructive' ? 'destructive' : 'default'}
            className={
              confirmVariant === 'destructive'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-[#1746A2] hover:bg-[#123680] text-white'
            }
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
