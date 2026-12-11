export type Gender = 'male' | 'female' | 'other' | 'unknown';
export type IndividualStatus = 'living' | 'deceased' | 'unknown';
export type RelationshipType = 'marriage' | 'parent-child' | 'sibling';
export type UserRole = 'admin' | 'editor' | 'viewer';

export interface Individual {
  id: string;
  legacyId?: string;
  fullName: string;
  nickname?: string;
  gender: Gender;
  dateOfBirth?: string;
  dateOfDeath?: string;
  status: IndividualStatus;
  birthplace?: string;
  currentResidence?: string;
  occupation?: string;
  biography?: string;
  familyNotes?: string;
  generation?: number;
  chartOrder?: number;
  branch?: string;
  photoUrl?: string;
  confirmed: boolean;
  highlight?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface Relationship {
  id: string;
  legacyId?: string;
  type: RelationshipType;
  person1Id?: string;
  person2Id?: string;
  parentId?: string;
  childId?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
  confirmed: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  updatedBy?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface Photo {
  id: string;
  individualId: string;
  storagePath: string;
  publicUrl?: string;
  caption?: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface EditHistory {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  oldData?: any;
  newData?: any;
  editedBy?: string;
  editedAt: string;
}

export interface FamilyTreeNode {
  id: string;
  individual: Individual;
  x?: number;
  y?: number;
}

export interface FamilyTreeEdge {
  id: string;
  source: string;
  target: string;
  type: RelationshipType;
  relationship: Relationship;
}

export interface RelationshipPath {
  individuals: Individual[];
  relationships: Relationship[];
  description: string;
}

export interface FamilyStatistics {
  totalMembers: number;
  livingMembers: number;
  deceasedMembers: number;
  unknownStatusMembers: number;
  totalGenerations: number;
  totalMarriages: number;
  branches: string[];
  missingInformation: number;
}
