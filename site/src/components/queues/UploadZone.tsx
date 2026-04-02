import { useState, useRef, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadPayloadSchema } from '@lib/ingestion/schema';

function useUpload() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: unknown[]) => {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error ?? 'Upload failed');
      return json.data as { queues: number; submissions: number; submissions_new: number; submissions_updated: number; questions: number; questions_new: number; questions_updated: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queues'] });
    },
  });
}

type UploadStatus = 'idle' | 'dragging' | 'parsing' | 'uploading' | 'success' | 'error';

export default function UploadZone() {
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [feedback, setFeedback] = useState('');
  const [warning, setWarning] = useState('');
  const upload = useUpload();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(async (file: File) => {
    if (!file.name.endsWith('.json')) {
      setStatus('error');
      setFeedback('Only .json files are accepted.');
      return;
    }

    setStatus('parsing');
    setFeedback('');
    setWarning('');

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const parsed = uploadPayloadSchema.parse(json);

      // Check for duplicate submission IDs
      const ids = parsed.map((s) => s.id);
      const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      if (dupes.length > 0) {
        setWarning(`${dupes.length} duplicate submission ID${dupes.length !== 1 ? 's' : ''} found (${dupes.join(', ')}). The last occurrence of each will be kept.`);
      }

      setStatus('uploading');
      const result = await upload.mutateAsync(parsed);

      setStatus('success');
      if (result.submissions_updated > 0 && result.submissions_new === 0) {
        setFeedback(
          `Updated ${result.submissions_updated} existing submission${result.submissions_updated !== 1 ? 's' : ''} with ${result.questions_updated} question${result.questions_updated !== 1 ? 's' : ''}. No new data added.`
        );
      } else if (result.submissions_updated > 0) {
        setFeedback(
          `Ingested ${result.submissions_new} new and updated ${result.submissions_updated} existing submission${result.submissions_updated !== 1 ? 's' : ''} across ${result.queues} queue${result.queues !== 1 ? 's' : ''}.`
        );
      } else {
        setFeedback(
          `Ingested ${result.submissions} submission${result.submissions !== 1 ? 's' : ''} across ${result.queues} queue${result.queues !== 1 ? 's' : ''} with ${result.questions} question${result.questions !== 1 ? 's' : ''}.`
        );
      }
    } catch (err) {
      setStatus('error');
      if (err instanceof SyntaxError) {
        setFeedback('Invalid JSON: ' + err.message);
      } else if (err && typeof err === 'object' && 'issues' in err) {
        const issues = (err as { issues: Array<{ message: string }> }).issues;
        setFeedback('Validation error: ' + issues.map((i) => i.message).join(', '));
      } else if (err instanceof Error) {
        setFeedback(err.message);
      } else {
        setFeedback('An unexpected error occurred.');
      }
    }
  }, [upload]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setStatus('idle');
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setStatus('dragging');
        }}
        onDragLeave={() => setStatus((s) => (s === 'dragging' ? 'idle' : s))}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-14 transition-colors ${
          status === 'dragging'
            ? 'border-accent bg-accent-light'
            : 'border-warm-300 bg-white'
        }`}
      >
        <p className="font-serif text-xl text-warm-800">
          Upload JSON file
        </p>
        <p className="text-base text-warm-500">
          Drag and drop or click to browse. Accepts the standard submission format.
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={status === 'uploading' || status === 'parsing'}
          className="mt-2 rounded-lg bg-accent px-6 py-3 text-base font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {status === 'uploading' ? 'Uploading...' : status === 'parsing' ? 'Parsing...' : 'Choose file'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {(feedback || warning) && (
        <div
          className={`mt-3 rounded-lg px-4 py-2.5 ${
            status === 'success'
              ? warning ? 'bg-warning-light' : 'bg-success-light'
              : status === 'error'
                ? 'bg-error-light'
                : ''
          }`}
        >
          {warning && (
            <p className="text-sm text-warning">{warning}</p>
          )}
          {feedback && (
            <p className={`text-base ${
              warning && status === 'success' ? 'mt-1 text-warm-600'
              : status === 'success' ? 'text-success'
              : status === 'error' ? 'text-error'
              : 'text-warm-500'
            }`}>
              {feedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
