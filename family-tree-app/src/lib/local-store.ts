"use client";

import type { ExportPayload, Gender, Person, PersonStatus, SessionUser, Tree } from "./types";

const KEY = "family-tree-local-v1";

interface LocalState {
  user: SessionUser | null;
  tree: Tree | null;
  people: Person[];
}

function empty(): LocalState {
  return { user: null, tree: null, people: [] };
}

function read(): LocalState {
  if (typeof window === "undefined") return empty();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    return JSON.parse(raw) as LocalState;
  } catch {
    return empty();
  }
}

function write(state: LocalState) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function id() {
  return crypto.randomUUID();
}

export const localStore = {
  getSession(): SessionUser | null {
    return read().user;
  },

  signInLocal(phone: string): SessionUser {
    const state = read();
    const user: SessionUser = { id: state.user?.id ?? id(), phone };
    let tree = state.tree;
    if (!tree) {
      tree = {
        id: id(),
        ownerId: user.id,
        name: "My Family Tree",
        createdAt: new Date().toISOString(),
      };
    }
    write({ ...state, user, tree });
    return user;
  },

  signOut() {
    const state = read();
    write({ ...state, user: null });
  },

  getTree(): Tree | null {
    return read().tree;
  },

  listPeople(): Person[] {
    return [...read().people].sort((a, b) => a.fullName.localeCompare(b.fullName));
  },

  getPerson(personId: string): Person | null {
    return read().people.find((p) => p.id === personId) ?? null;
  },

  addPerson(input: {
    fullName: string;
    gender: Gender;
    status: PersonStatus;
    notes?: string;
  }): Person {
    const state = read();
    if (!state.user || !state.tree) throw new Error("Not signed in");
    const now = new Date().toISOString();
    const person: Person = {
      id: id(),
      treeId: state.tree.id,
      fullName: input.fullName.trim(),
      gender: input.gender,
      status: input.status,
      notes: input.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    write({ ...state, people: [...state.people, person] });
    return person;
  },

  updatePerson(
    personId: string,
    input: {
      fullName: string;
      gender: Gender;
      status: PersonStatus;
      notes?: string;
    }
  ): Person {
    const state = read();
    const idx = state.people.findIndex((p) => p.id === personId);
    if (idx < 0) throw new Error("Person not found");
    const updated: Person = {
      ...state.people[idx],
      fullName: input.fullName.trim(),
      gender: input.gender,
      status: input.status,
      notes: input.notes?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    const people = [...state.people];
    people[idx] = updated;
    write({ ...state, people });
    return updated;
  },

  deletePerson(personId: string) {
    const state = read();
    write({
      ...state,
      people: state.people.filter((p) => p.id !== personId),
    });
  },

  exportBackup(): ExportPayload {
    const state = read();
    if (!state.tree) throw new Error("No tree");
    return {
      exportedAt: new Date().toISOString(),
      tree: state.tree,
      people: state.people,
    };
  },
};
