"use client";

import { FormEvent, useState } from "react";
import type { Gender, Person, PersonStatus } from "@/lib/types";
import { Button, ErrorText, Field, Input, Select, Textarea } from "@/components/ui";

export interface PersonFormValues {
  fullName: string;
  gender: Gender;
  status: PersonStatus;
  notes: string;
}

export function PersonForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<Person>;
  submitLabel: string;
  onSubmit: (values: PersonFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [fullName, setFullName] = useState(initial?.fullName ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "unknown");
  const [status, setStatus] = useState<PersonStatus>(initial?.status ?? "living");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) {
      setError("Full name is required.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ fullName, gender, status, notes });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Full name">
        <Input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          autoFocus
          placeholder="As you want it shown"
        />
      </Field>
      <Field label="Gender">
        <Select value={gender} onChange={(e) => setGender(e.target.value as Gender)} required>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="unknown">Unknown</option>
        </Select>
      </Field>
      <Field label="Living / deceased">
        <Select
          value={status}
          onChange={(e) => setStatus(e.target.value as PersonStatus)}
          required
        >
          <option value="living">Living</option>
          <option value="deceased">Deceased</option>
        </Select>
      </Field>
      <Field label="Notes (optional)">
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Only what you choose to record"
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
