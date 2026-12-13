import { Individual, Relationship } from './types';

export interface LayoutNode {
  id: string;
  individual: Individual;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutEdge {
  id: string;
  source: string;
  target: string;
  type: 'marriage' | 'parent-child' | 'sibling';
  relationship: Relationship;
  points?: { x: number; y: number }[];
}

export interface LayoutResult {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
}

/**
 * Chart-style layout: generations as columns (left→right), people stacked
 * top→bottom in chartOrder so the canvas mirrors the handwritten chart.
 * Marriage partners are kept adjacent when they share a generation.
 */
export async function calculateFamilyTreeLayout(
  individuals: Individual[],
  relationships: Relationship[],
  direction: 'DOWN' | 'RIGHT' = 'RIGHT'
): Promise<LayoutResult> {
  const nodeWidth = 200;
  const nodeHeight = 88;
  const colGap = 280;
  const rowGap = 24;

  const marriagePartner = new Map<string, string>();
  for (const rel of relationships) {
    if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
      marriagePartner.set(rel.person1Id, rel.person2Id);
      marriagePartner.set(rel.person2Id, rel.person1Id);
    }
  }

  const byGen = new Map<number, Individual[]>();
  for (const ind of individuals) {
    const gen = ind.generation || 1;
    if (!byGen.has(gen)) byGen.set(gen, []);
    byGen.get(gen)!.push(ind);
  }

  const generations = Array.from(byGen.keys()).sort((a, b) => a - b);
  const nodes: LayoutNode[] = [];
  const placed = new Set<string>();

  generations.forEach((gen, genIndex) => {
    const people = [...(byGen.get(gen) || [])].sort((a, b) => {
      const ao = (a as Individual & { chartOrder?: number }).chartOrder ?? 999;
      const bo = (b as Individual & { chartOrder?: number }).chartOrder ?? 999;
      if (ao !== bo) return ao - bo;
      return a.fullName.localeCompare(b.fullName);
    });

    // Build ordered rows: keep married pairs adjacent (already adjacent on chart)
    const rows: Individual[] = [];
    for (const person of people) {
      if (placed.has(person.id)) continue;
      rows.push(person);
      placed.add(person.id);
      const partnerId = marriagePartner.get(person.id);
      if (partnerId) {
        const partner = people.find((p) => p.id === partnerId);
        if (partner && !placed.has(partner.id) && (partner.generation || 1) === gen) {
          rows.push(partner);
          placed.add(partner.id);
        }
      }
    }

    rows.forEach((ind, rowIndex) => {
      const x = direction === 'RIGHT'
        ? genIndex * (nodeWidth + colGap)
        : rowIndex * (nodeWidth + 40);
      const y = direction === 'RIGHT'
        ? rowIndex * (nodeHeight + rowGap)
        : genIndex * (nodeHeight + colGap);

      nodes.push({
        id: ind.id,
        individual: ind,
        x,
        y,
        width: nodeWidth,
        height: nodeHeight,
      });
    });
  });

  // Reset placed for any leftovers (generation mismatches)
  for (const ind of individuals) {
    if (nodes.some((n) => n.id === ind.id)) continue;
    nodes.push({
      id: ind.id,
      individual: ind,
      x: 0,
      y: nodes.length * (nodeHeight + rowGap),
      width: nodeWidth,
      height: nodeHeight,
    });
  }

  // Avoid double parent→child spines: if a child has two parents, draw only
  // from the parent who appears first in chart order (usually the blood-line
  // card on the handwritten chart). Marriage edges still show both spouses.
  const parentsOf = new Map<string, string[]>();
  for (const rel of relationships) {
    if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
      const list = parentsOf.get(rel.childId) || [];
      list.push(rel.parentId);
      parentsOf.set(rel.childId, list);
    }
  }
  const byId = new Map(individuals.map((i) => [i.id, i]));
  const preferredParent = new Map<string, string>();
  for (const [childId, parentIds] of parentsOf) {
    const sorted = [...parentIds].sort((a, b) => {
      const ao = (byId.get(a) as Individual & { chartOrder?: number })?.chartOrder ?? 999;
      const bo = (byId.get(b) as Individual & { chartOrder?: number })?.chartOrder ?? 999;
      return ao - bo;
    });
    preferredParent.set(childId, sorted[0]);
  }

  const edges: LayoutEdge[] = relationships
    .map((rel, idx) => {
      let source = '';
      let target = '';
      let type: 'marriage' | 'parent-child' | 'sibling' = 'parent-child';

      if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
        if (preferredParent.get(rel.childId) !== rel.parentId) {
          return null;
        }
        source = rel.parentId;
        target = rel.childId;
        type = 'parent-child';
      } else if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
        source = rel.person1Id;
        target = rel.person2Id;
        type = 'marriage';
      } else if (rel.type === 'sibling') {
        return null;
      } else {
        return null;
      }

      return {
        id: rel.id || `edge-${idx}`,
        source,
        target,
        type,
        relationship: rel,
      };
    })
    .filter(Boolean) as LayoutEdge[];

  const maxX = Math.max(...nodes.map((n) => n.x + n.width), 400);
  const maxY = Math.max(...nodes.map((n) => n.y + n.height), 400);

  return {
    nodes,
    edges,
    width: maxX + 80,
    height: maxY + 80,
  };
}
