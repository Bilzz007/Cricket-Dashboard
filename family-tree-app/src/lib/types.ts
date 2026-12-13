export type Gender = "male" | "female" | "unknown";
export type PersonStatus = "living" | "deceased";

export interface Person {
  id: string;
  treeId: string;
  fullName: string;
  gender: Gender;
  status: PersonStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tree {
  id: string;
  ownerId: string;
  name: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  phone: string;
}

export interface ExportPayload {
  exportedAt: string;
  tree: Tree;
  people: Person[];
}
