import { useState, useEffect } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import type { Judge } from '@lib/types';

interface AssignModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (judgeIds: string[]) => void;
  judges: Judge[];
}

export default function AssignModal({ open, onClose, onSubmit, judges }: AssignModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (open) setSelected(new Set());
  }, [open]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Dialog open={open} onClose={onClose} transition className="relative z-50 transition duration-200 ease-out data-closed:opacity-0">
      <div className="fixed inset-0 bg-warm-900/30" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel transition className="w-full max-w-md rounded-xl border border-warm-200 bg-white p-6 shadow-xl transition duration-200 ease-out data-closed:scale-95 data-closed:opacity-0">
          <DialogTitle className="font-serif text-xl text-warm-800">
            Assign to All Templates
          </DialogTitle>

          <div className="mt-4 flex flex-wrap gap-2">
            {judges.map((judge) => {
              const isSelected = selected.has(judge.id);
              return (
                <button
                  key={judge.id}
                  type="button"
                  onClick={() => toggle(judge.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all ${
                    isSelected
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-warm-300 text-warm-600 hover:border-accent hover:text-accent'
                  }`}
                >
                  {judge.name}
                </button>
              );
            })}
          </div>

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
              disabled={selected.size === 0}
              onClick={() => {
                onSubmit(Array.from(selected));
                onClose();
              }}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              Apply
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
