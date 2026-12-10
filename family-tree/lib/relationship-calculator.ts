import { Individual, Relationship, RelationshipPath } from './types';

export class RelationshipCalculator {
  private individuals: Map<string, Individual>;
  private relationships: Relationship[];

  constructor(individuals: Individual[], relationships: Relationship[]) {
    this.individuals = new Map(individuals.map(ind => [ind.id, ind]));
    this.relationships = relationships;
  }

  // Build adjacency list for graph traversal
  private buildGraph(): Map<string, Set<string>> {
    const graph = new Map<string, Set<string>>();

    // Initialize graph
    this.individuals.forEach((_, id) => {
      graph.set(id, new Set());
    });

    // Add edges from relationships
    this.relationships.forEach(rel => {
      if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
        graph.get(rel.parentId)?.add(rel.childId);
        graph.get(rel.childId)?.add(rel.parentId);
      } else if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
        graph.get(rel.person1Id)?.add(rel.person2Id);
        graph.get(rel.person2Id)?.add(rel.person1Id);
      } else if (rel.type === 'sibling' && rel.person1Id && rel.person2Id) {
        graph.get(rel.person1Id)?.add(rel.person2Id);
        graph.get(rel.person2Id)?.add(rel.person1Id);
      }
    });

    return graph;
  }

  // Find shortest path using BFS
  findPath(person1Id: string, person2Id: string): string[] | null {
    if (person1Id === person2Id) return [person1Id];

    const graph = this.buildGraph();
    const queue: string[] = [person1Id];
    const visited = new Set<string>([person1Id]);
    const parent = new Map<string, string>();

    while (queue.length > 0) {
      const current = queue.shift()!;

      if (current === person2Id) {
        // Reconstruct path
        const path: string[] = [];
        let node: string | undefined = person2Id;
        while (node) {
          path.unshift(node);
          node = parent.get(node);
        }
        return path;
      }

      const neighbors = graph.get(current) || new Set();
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          parent.set(neighbor, current);
          queue.push(neighbor);
        }
      }
    }

    return null;
  }

  // Get relationship between two people
  getRelationship(person1Id: string, person2Id: string): RelationshipPath | null {
    const path = this.findPath(person1Id, person2Id);
    if (!path || path.length < 2) return null;

    const individuals = path.map(id => this.individuals.get(id)!).filter(Boolean);
    const relationships: Relationship[] = [];
    
    for (let i = 0; i < path.length - 1; i++) {
      const rel = this.getDirectRelationship(path[i], path[i + 1]);
      if (rel) relationships.push(rel);
    }

    const description = this.describeRelationship(path);

    return {
      individuals,
      relationships,
      description
    };
  }

  // Get direct relationship between two people
  private getDirectRelationship(id1: string, id2: string): Relationship | null {
    return this.relationships.find(rel => {
      if (rel.type === 'parent-child') {
        return (rel.parentId === id1 && rel.childId === id2) ||
               (rel.parentId === id2 && rel.childId === id1);
      }
      if (rel.type === 'marriage') {
        return (rel.person1Id === id1 && rel.person2Id === id2) ||
               (rel.person1Id === id2 && rel.person2Id === id1);
      }
      if (rel.type === 'sibling') {
        return (rel.person1Id === id1 && rel.person2Id === id2) ||
               (rel.person1Id === id2 && rel.person2Id === id1);
      }
      return false;
    }) || null;
  }

  // Describe the relationship in human-readable terms
  private describeRelationship(path: string[]): string {
    if (path.length === 1) return 'Same person';
    if (path.length === 2) {
      const rel = this.getDirectRelationship(path[0], path[1]);
      if (!rel) return 'Related';
      
      const person1 = this.individuals.get(path[0]);
      const person2 = this.individuals.get(path[1]);
      
      if (rel.type === 'parent-child') {
        if (rel.parentId === path[0]) {
          return person2?.gender === 'male' ? 'Son' : person2?.gender === 'female' ? 'Daughter' : 'Child';
        } else {
          return person1?.gender === 'male' ? 'Father' : person1?.gender === 'female' ? 'Mother' : 'Parent';
        }
      }
      if (rel.type === 'marriage') {
        return person2?.gender === 'male' ? 'Husband' : person2?.gender === 'female' ? 'Wife' : 'Spouse';
      }
      if (rel.type === 'sibling') {
        return person2?.gender === 'male' ? 'Brother' : person2?.gender === 'female' ? 'Sister' : 'Sibling';
      }
    }

    // Complex relationships
    return this.analyzeComplexRelationship(path);
  }

  // Analyze complex relationships
  private analyzeComplexRelationship(path: string[]): string {
    const relationships = [];
    
    for (let i = 0; i < path.length - 1; i++) {
      const rel = this.getDirectRelationship(path[i], path[i + 1]);
      relationships.push(rel);
    }

    // Check for grandparent
    if (path.length === 3) {
      const rel1 = this.getDirectRelationship(path[0], path[1]);
      const rel2 = this.getDirectRelationship(path[1], path[2]);
      
      if (rel1?.type === 'parent-child' && rel2?.type === 'parent-child') {
        if (rel1.parentId === path[0] && rel2.parentId === path[1]) {
          const person = this.individuals.get(path[2]);
          return person?.gender === 'male' ? 'Grandson' : person?.gender === 'female' ? 'Granddaughter' : 'Grandchild';
        }
        if (rel1.childId === path[0] && rel2.childId === path[1]) {
          const person = this.individuals.get(path[0]);
          return person?.gender === 'male' ? 'Grandfather' : person?.gender === 'female' ? 'Grandmother' : 'Grandparent';
        }
      }
      
      // Check for uncle/aunt
      if (rel1?.type === 'parent-child' && rel2?.type === 'sibling') {
        const person = this.individuals.get(path[2]);
        return person?.gender === 'male' ? 'Uncle' : person?.gender === 'female' ? 'Aunt' : 'Uncle/Aunt';
      }
      
      if (rel1?.type === 'sibling' && rel2?.type === 'parent-child') {
        const person = this.individuals.get(path[2]);
        return person?.gender === 'male' ? 'Nephew' : person?.gender === 'female' ? 'Niece' : 'Nephew/Niece';
      }
    }

    // Check for cousins (4 steps)
    if (path.length === 5) {
      let isCousinPath = true;
      const rels = [];
      
      for (let i = 0; i < path.length - 1; i++) {
        rels.push(this.getDirectRelationship(path[i], path[i + 1]));
      }
      
      // Pattern: parent-parent-sibling-parent-parent (not typical)
      // Simple cousin: parent-sibling-parent
      if (path.length === 4) {
        return 'First cousin';
      }
    }

    // Default for complex relationships
    if (path.length <= 5) {
      return 'Close relative';
    } else if (path.length <= 7) {
      return 'Distant relative';
    } else {
      return 'Related through marriage or distant lineage';
    }
  }

  // Get all parents of a person
  getParents(personId: string): Individual[] {
    return this.relationships
      .filter(rel => rel.type === 'parent-child' && rel.childId === personId)
      .map(rel => this.individuals.get(rel.parentId!))
      .filter(Boolean) as Individual[];
  }

  // Get all children of a person
  getChildren(personId: string): Individual[] {
    return this.relationships
      .filter(rel => rel.type === 'parent-child' && rel.parentId === personId)
      .map(rel => this.individuals.get(rel.childId!))
      .filter(Boolean) as Individual[];
  }

  // Get all siblings of a person
  getSiblings(personId: string): Individual[] {
    const siblings: Individual[] = [];
    const parents = this.getParents(personId);
    
    // Find siblings through shared parents
    parents.forEach(parent => {
      const children = this.getChildren(parent.id);
      children.forEach(child => {
        if (child.id !== personId && !siblings.find(s => s.id === child.id)) {
          siblings.push(child);
        }
      });
    });
    
    // Also check direct sibling relationships
    this.relationships
      .filter(rel => rel.type === 'sibling' && 
        (rel.person1Id === personId || rel.person2Id === personId))
      .forEach(rel => {
        const siblingId = rel.person1Id === personId ? rel.person2Id : rel.person1Id;
        const sibling = this.individuals.get(siblingId!);
        if (sibling && !siblings.find(s => s.id === sibling.id)) {
          siblings.push(sibling);
        }
      });

    return siblings;
  }

  // Get all spouses of a person
  getSpouses(personId: string): Individual[] {
    return this.relationships
      .filter(rel => rel.type === 'marriage' && 
        (rel.person1Id === personId || rel.person2Id === personId))
      .map(rel => {
        const spouseId = rel.person1Id === personId ? rel.person2Id : rel.person1Id;
        return this.individuals.get(spouseId!);
      })
      .filter(Boolean) as Individual[];
  }

  // Get all ancestors of a person
  getAncestors(personId: string, maxGenerations: number = 10): Individual[] {
    const ancestors: Individual[] = [];
    const visited = new Set<string>();
    const queue: { id: string; level: number }[] = [{ id: personId, level: 0 }];

    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      
      if (level >= maxGenerations || visited.has(id)) continue;
      visited.add(id);

      const parents = this.getParents(id);
      parents.forEach(parent => {
        if (!ancestors.find(a => a.id === parent.id)) {
          ancestors.push(parent);
          queue.push({ id: parent.id, level: level + 1 });
        }
      });
    }

    return ancestors;
  }

  // Get all descendants of a person
  getDescendants(personId: string, maxGenerations: number = 10): Individual[] {
    const descendants: Individual[] = [];
    const visited = new Set<string>();
    const queue: { id: string; level: number }[] = [{ id: personId, level: 0 }];

    while (queue.length > 0) {
      const { id, level } = queue.shift()!;
      
      if (level >= maxGenerations || visited.has(id)) continue;
      visited.add(id);

      const children = this.getChildren(id);
      children.forEach(child => {
        if (!descendants.find(d => d.id === child.id)) {
          descendants.push(child);
          queue.push({ id: child.id, level: level + 1 });
        }
      });
    }

    return descendants;
  }
}
