import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react';
import { ChevronDown, Check, X } from 'lucide-react';
import { PROVIDER_MODELS, LLM_PROVIDERS } from '@lib/utils/constants';
import type { Judge, LLMProvider } from '@lib/types';

interface JudgeFormProps {
  editingJudge: Judge | null;
  onCancel: () => void;
}

export default function JudgeForm({ editingJudge, onCancel }: JudgeFormProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [provider, setProvider] = useState<LLMProvider>('openai');
  const [model, setModel] = useState(PROVIDER_MODELS.openai[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingJudge) {
      setName(editingJudge.name);
      setSystemPrompt(editingJudge.systemPrompt);
      setProvider(editingJudge.provider);
      setModel(editingJudge.model);
    } else {
      setName('');
      setSystemPrompt('');
      setProvider('openai');
      setModel(PROVIDER_MODELS.openai[0]);
    }
    setError('');
  }, [editingJudge]);

  const createMutation = useMutation({
    mutationFn: async (body: Record<string, string>) => {
      const res = await fetch('/api/judges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) {
        const msg = json.details?.map((i: { message: string }) => i.message).join(', ') ?? json.error ?? 'Failed to create judge';
        throw new Error(msg);
      }
      return json.data as Judge;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['judges'] });
      setName('');
      setSystemPrompt('');
      setProvider('openai');
      setModel(PROVIDER_MODELS.openai[0]);
      setError('');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Record<string, string> }) => {
      const res = await fetch(`/api/judges/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) {
        const msg = json.details?.map((i: { message: string }) => i.message).join(', ') ?? json.error ?? 'Failed to update judge';
        throw new Error(msg);
      }
      return json.data as Judge;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['judges'] });
      onCancel();
    },
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  function handleProviderChange(newProvider: LLMProvider) {
    setProvider(newProvider);
    setModel(PROVIDER_MODELS[newProvider][0]);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    const body = { name, systemPrompt, provider, model };

    try {
      if (editingJudge) {
        await updateMutation.mutateAsync({ id: editingJudge.id, body });
      } else {
        await createMutation.mutateAsync(body);
      }
    } catch (err) {
      if (err instanceof Error) setError(err.message);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-xl border bg-white p-6 transition-colors ${
        editingJudge ? 'border-accent' : 'border-warm-200'
      }`}
    >
      {editingJudge && (
        <div className="mb-5 flex items-center justify-between rounded-lg bg-accent-light px-4 py-2.5">
          <span className="text-sm font-medium text-accent">
            Editing: {editingJudge.name}
          </span>
          <button type="button" onClick={onCancel} className="text-accent hover:text-accent-hover">
            <X size={16} />
          </button>
        </div>
      )}
      <div className="space-y-5">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-warm-700">
            Name
          </label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSubmitting}
            placeholder="e.g. Accuracy Checker"
            className="w-full rounded-lg border border-warm-200 bg-white px-4 py-3 text-base text-warm-800 placeholder:text-warm-400 focus:border-accent focus:outline-none disabled:opacity-50"
          />
        </div>

        <div>
          <label htmlFor="systemPrompt" className="mb-1.5 block text-sm font-medium text-warm-700">
            System Prompt / Rubric
          </label>
          <textarea
            id="systemPrompt"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            disabled={isSubmitting}
            placeholder="Instructions for how the judge should evaluate annotations..."
            rows={4}
            className="w-full resize-y rounded-lg border border-warm-200 bg-white px-4 py-3 text-base text-warm-800 placeholder:text-warm-400 focus:border-accent focus:outline-none disabled:opacity-50"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-700">
              Provider
            </label>
            <Listbox value={provider} onChange={handleProviderChange}>
              <div className="relative">
                <ListboxButton className="flex w-full items-center justify-between rounded-lg border border-warm-200 bg-white px-4 py-3 text-left text-base text-warm-800 focus:border-accent focus:outline-none">
                  <span>{provider}</span>
                  <ChevronDown size={16} className="text-warm-400" />
                </ListboxButton>
                <ListboxOptions className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-warm-200 bg-white py-1 shadow-lg focus:outline-none">
                  {LLM_PROVIDERS.map((p) => (
                    <ListboxOption
                      key={p}
                      value={p}
                      className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-base text-warm-800 data-focus:bg-warm-50"
                    >
                      {({ selected }) => (
                        <>
                          <span className={selected ? 'font-medium' : ''}>{p}</span>
                          {selected && <Check size={16} className="text-accent" />}
                        </>
                      )}
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-warm-700">
              Model
            </label>
            <Listbox value={model} onChange={setModel}>
              <div className="relative">
                <ListboxButton className="flex w-full items-center justify-between rounded-lg border border-warm-200 bg-white px-4 py-3 text-left text-base text-warm-800 focus:border-accent focus:outline-none">
                  <span>{model}</span>
                  <ChevronDown size={16} className="text-warm-400" />
                </ListboxButton>
                <ListboxOptions className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-warm-200 bg-white py-1 shadow-lg focus:outline-none">
                  {PROVIDER_MODELS[provider].map((m) => (
                    <ListboxOption
                      key={m}
                      value={m}
                      className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-base text-warm-800 data-focus:bg-warm-50"
                    >
                      {({ selected }) => (
                        <>
                          <span className={selected ? 'font-medium' : ''}>{m}</span>
                          {selected && <Check size={16} className="text-accent" />}
                        </>
                      )}
                    </ListboxOption>
                  ))}
                </ListboxOptions>
              </div>
            </Listbox>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg bg-error-light px-4 py-2.5 text-base text-error">
          {error}
        </div>
      )}

      <div className="mt-6 flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-accent px-6 py-3 text-base font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {isSubmitting
            ? 'Saving...'
            : editingJudge
              ? 'Save Changes'
              : 'Create Judge'}
        </button>
        {editingJudge && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-warm-200 px-6 py-3 text-base font-medium text-warm-600 transition-colors hover:bg-warm-100"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
