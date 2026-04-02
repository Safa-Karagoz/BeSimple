import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'default';
}

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'default',
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} transition className="relative z-50 transition duration-200 ease-out data-closed:opacity-0">
      <div className="fixed inset-0 bg-warm-900/30" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel transition className="w-full max-w-md rounded-xl border border-warm-200 bg-white p-6 shadow-xl transition duration-200 ease-out data-closed:scale-95 data-closed:opacity-0">
          <div className="flex items-center gap-3">
            {variant === 'danger' && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-light">
                <AlertTriangle size={20} strokeWidth={2} className="block text-error mb-px" />
              </div>
            )}
            <DialogTitle className="text-lg font-medium text-warm-800">
              {title}
            </DialogTitle>
          </div>
          <p className="mt-3 text-sm text-warm-500">{message}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-warm-200 px-4 py-2 text-sm font-medium text-warm-600 transition-colors hover:bg-warm-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors ${
                variant === 'danger'
                  ? 'bg-error hover:bg-error/90'
                  : 'bg-accent hover:bg-accent-hover'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
