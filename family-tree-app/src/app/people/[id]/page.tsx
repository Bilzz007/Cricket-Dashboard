"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PersonForm } from "@/components/PersonForm";
import { Button, Shell } from "@/components/ui";
import {
  AppConfig,
  deletePerson,
  getPerson,
  getSessionUser,
  loadConfig,
  updatePerson,
} from "@/lib/data";
import type { Person } from "@/lib/types";

export default function PersonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [person, setPerson] = useState<Person | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadConfig().then(async (cfg) => {
      setConfig(cfg);
      const session = await getSessionUser(cfg);
      if (!session) {
        router.replace("/sign-in");
        return;
      }
      const p = await getPerson(cfg, id);
      if (!p) {
        setError("Person not found");
        return;
      }
      setPerson(p);
    });
  }, [id, router]);

  if (!person || !config) {
    return (
      <Shell title="Person">
        <p className="text-[var(--muted)]">{error ?? "Loading…"}</p>
      </Shell>
    );
  }

  if (editing) {
    return (
      <Shell title="Edit person">
        <PersonForm
          initial={person}
          submitLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSubmit={async (values) => {
            const updated = await updatePerson(config, person.id, values);
            setPerson(updated);
            setEditing(false);
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell
      title={person.fullName}
      right={
        <button
          type="button"
          className="text-sm font-medium text-[var(--muted)]"
          onClick={() => router.push("/")}
        >
          Back
        </button>
      }
    >
      <div className="mb-6 rounded-xl border border-[var(--line)] bg-white px-4 py-4">
        <p className="text-sm capitalize text-[var(--muted)]">
          {person.gender} · {person.status}
          {person.status === "deceased" ? " †" : ""}
        </p>
        {person.notes && (
          <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--ink)]">{person.notes}</p>
        )}
        {!person.notes && (
          <p className="mt-3 text-sm text-[var(--muted)]">No notes yet.</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Button type="button" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={async () => {
            if (!confirm(`Delete ${person.fullName}? This cannot be undone.`)) return;
            await deletePerson(config, person.id);
            router.replace("/");
          }}
        >
          Delete
        </Button>
      </div>
    </Shell>
  );
}
