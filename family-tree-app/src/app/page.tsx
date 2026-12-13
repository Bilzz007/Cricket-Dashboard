"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AppConfig,
  exportBackup,
  getSessionUser,
  listPeople,
  loadConfig,
  signOut,
} from "@/lib/data";
import type { Person, SessionUser } from "@/lib/types";
import { Banner, Button, Shell } from "@/components/ui";

export default function HomePage() {
  const router = useRouter();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await loadConfig();
        if (cancelled) return;
        setConfig(cfg);
        const session = await getSessionUser(cfg);
        if (cancelled) return;
        if (!session) {
          router.replace("/sign-in");
          return;
        }
        setUser(session);
        setPeople(await listPeople(cfg));
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function onExport() {
    if (!config) return;
    const payload = await exportBackup(config);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `family-tree-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onSignOut() {
    if (!config) return;
    await signOut(config);
    router.replace("/sign-in");
  }

  if (loading) {
    return (
      <Shell title="Family Tree">
        <p className="text-[var(--muted)]">Loading…</p>
      </Shell>
    );
  }

  return (
    <Shell
      title="Family Tree"
      right={
        <button
          type="button"
          onClick={onSignOut}
          className="text-sm font-medium text-[var(--muted)]"
        >
          Sign out
        </button>
      }
    >
      {config?.mode === "local" && (
        <Banner>
          Local mode — data stays in this browser until you add Supabase secrets.
          No family names are invented; you add every person.
        </Banner>
      )}
      {error && <p className="mb-3 text-sm text-[var(--danger)]">{error}</p>}

      <p className="mb-1 text-sm text-[var(--muted)]">
        Signed in{user?.phone ? ` as ${user.phone}` : ""}
      </p>
      <p className="mb-6 text-sm text-[var(--muted)]">
        {people.length} {people.length === 1 ? "person" : "people"}
      </p>

      {people.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] bg-white/50 px-6 py-16 text-center">
          <p className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            Your tree is empty
          </p>
          <p className="mt-2 max-w-xs text-sm text-[var(--muted)]">
            Add the first person yourself. Nothing is filled in automatically.
          </p>
          <Link href="/people/new" className="mt-8 w-full max-w-xs">
            <Button className="w-full" type="button">
              Add first person
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Link href="/people/new" className="flex-1">
              <Button className="w-full" type="button">
                Add person
              </Button>
            </Link>
            <Button variant="secondary" type="button" onClick={onExport}>
              Export
            </Button>
          </div>
          <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)] bg-white">
            {people.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/people/${p.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-[var(--accent-soft)]/40"
                >
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      {p.fullName}
                      {p.status === "deceased" ? " †" : ""}
                    </p>
                    <p className="text-xs capitalize text-[var(--muted)]">
                      {p.gender} · {p.status}
                    </p>
                  </div>
                  <span className="text-[var(--muted)]">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Shell>
  );
}
