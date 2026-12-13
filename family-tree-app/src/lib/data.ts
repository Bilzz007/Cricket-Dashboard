"use client";

import { createClient } from "@/lib/supabase/client";
import { localStore } from "@/lib/local-store";
import type { ExportPayload, Gender, Person, PersonStatus, SessionUser, Tree } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AppMode = "local" | "supabase";

export interface AppConfig {
  mode: AppMode;
  url?: string;
  anonKey?: string;
}

let cachedConfig: AppConfig | null = null;

export async function loadConfig(): Promise<AppConfig> {
  if (cachedConfig) return cachedConfig;
  const res = await fetch("/api/supabase-config", { cache: "no-store" });
  const json = (await res.json()) as AppConfig & { error?: string };
  if (json.error === "missing_secrets") {
    throw new Error(
      "This app needs Supabase configured. Add SUPABASE_URL and SUPABASE_ANON_KEY in App Secrets."
    );
  }
  cachedConfig = json;
  return cachedConfig;
}

function sb(config: AppConfig): SupabaseClient {
  if (config.mode !== "supabase" || !config.url || !config.anonKey) {
    throw new Error("Supabase is not configured");
  }
  return createClient(config.url, config.anonKey);
}

function mapPerson(row: Record<string, unknown>): Person {
  return {
    id: String(row.id),
    treeId: String(row.tree_id),
    fullName: String(row.full_name),
    gender: row.gender as Gender,
    status: row.status as PersonStatus,
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapTree(row: Record<string, unknown>): Tree {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    name: String(row.name),
    createdAt: String(row.created_at),
  };
}

async function ensureTree(client: SupabaseClient, userId: string): Promise<Tree> {
  const { data: existing, error: listErr } = await client
    .from("trees")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1);
  if (listErr) throw listErr;
  if (existing && existing.length > 0) return mapTree(existing[0]);

  const { data: created, error } = await client
    .from("trees")
    .insert({ owner_id: userId, name: "My Family Tree" })
    .select("*")
    .single();
  if (error) throw error;

  await client.from("tree_members").insert({
    tree_id: created.id,
    user_id: userId,
    role: "owner",
    status: "active",
  });

  return mapTree(created);
}

export async function getSessionUser(config: AppConfig): Promise<SessionUser | null> {
  if (config.mode === "local") return localStore.getSession();
  const client = sb(config);
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  return {
    id: data.user.id,
    phone: data.user.phone ?? "",
  };
}

export async function requestOtp(config: AppConfig, e164Phone: string) {
  if (config.mode === "local") {
    // Local mode skips SMS — caller signs in after "code" step with any 6 digits.
    return { ok: true as const, local: true as const };
  }
  const client = sb(config);
  const { error } = await client.auth.signInWithOtp({ phone: e164Phone });
  if (error) throw error;
  return { ok: true as const, local: false as const };
}

export async function verifyOtp(config: AppConfig, e164Phone: string, token: string) {
  if (config.mode === "local") {
    localStore.signInLocal(e164Phone);
    return localStore.getSession()!;
  }
  const client = sb(config);
  const { data, error } = await client.auth.verifyOtp({
    phone: e164Phone,
    token,
    type: "sms",
  });
  if (error) throw error;
  if (!data.user) throw new Error("Verification failed");
  await ensureTree(client, data.user.id);
  return {
    id: data.user.id,
    phone: data.user.phone ?? e164Phone,
  } satisfies SessionUser;
}

export async function signOut(config: AppConfig) {
  if (config.mode === "local") {
    localStore.signOut();
    return;
  }
  await sb(config).auth.signOut();
}

export async function getTree(config: AppConfig): Promise<Tree | null> {
  if (config.mode === "local") return localStore.getTree();
  const client = sb(config);
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return null;
  return ensureTree(client, auth.user.id);
}

export async function listPeople(config: AppConfig): Promise<Person[]> {
  if (config.mode === "local") return localStore.listPeople();
  const tree = await getTree(config);
  if (!tree) return [];
  const { data, error } = await sb(config)
    .from("people")
    .select("*")
    .eq("tree_id", tree.id)
    .order("full_name");
  if (error) throw error;
  return (data ?? []).map(mapPerson);
}

export async function getPerson(config: AppConfig, personId: string): Promise<Person | null> {
  if (config.mode === "local") return localStore.getPerson(personId);
  const { data, error } = await sb(config).from("people").select("*").eq("id", personId).maybeSingle();
  if (error) throw error;
  return data ? mapPerson(data) : null;
}

export async function addPerson(
  config: AppConfig,
  input: { fullName: string; gender: Gender; status: PersonStatus; notes?: string }
): Promise<Person> {
  if (config.mode === "local") return localStore.addPerson(input);
  const client = sb(config);
  const tree = await getTree(config);
  if (!tree) throw new Error("No tree");
  const { data: auth } = await client.auth.getUser();
  const { data, error } = await client
    .from("people")
    .insert({
      tree_id: tree.id,
      full_name: input.fullName.trim(),
      gender: input.gender,
      status: input.status,
      notes: input.notes?.trim() || null,
      created_by: auth.user?.id ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return mapPerson(data);
}

export async function updatePerson(
  config: AppConfig,
  personId: string,
  input: { fullName: string; gender: Gender; status: PersonStatus; notes?: string }
): Promise<Person> {
  if (config.mode === "local") return localStore.updatePerson(personId, input);
  const { data, error } = await sb(config)
    .from("people")
    .update({
      full_name: input.fullName.trim(),
      gender: input.gender,
      status: input.status,
      notes: input.notes?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", personId)
    .select("*")
    .single();
  if (error) throw error;
  return mapPerson(data);
}

export async function deletePerson(config: AppConfig, personId: string) {
  if (config.mode === "local") {
    localStore.deletePerson(personId);
    return;
  }
  const { error } = await sb(config).from("people").delete().eq("id", personId);
  if (error) throw error;
}

export async function exportBackup(config: AppConfig): Promise<ExportPayload> {
  if (config.mode === "local") return localStore.exportBackup();
  const tree = await getTree(config);
  if (!tree) throw new Error("No tree");
  const people = await listPeople(config);
  return {
    exportedAt: new Date().toISOString(),
    tree,
    people,
  };
}
