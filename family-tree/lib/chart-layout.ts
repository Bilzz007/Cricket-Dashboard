import { Individual, Relationship } from './types';

export interface ChartCard {
  id: string;
  individual: Individual;
  genIndex: number;
  rowIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChartMarriage {
  id: string;
  a: string;
  b: string;
  x: number;
  y1: number;
  y2: number;
  midY: number;
  genIndex: number;
}

export interface ChartDescent {
  id: string;
  parentIds: [string, string] | [string];
  childIds: string[];
  fromX: number;
  fromY: number;
  toGenIndex: number;
  color: string;
}

export interface ChartLayout {
  cards: ChartCard[];
  marriages: ChartMarriage[];
  descents: ChartDescent[];
  width: number;
  height: number;
  colWidth: number;
  generations: number[];
}

const COLORS = [
  '#1d4f6f', // navy teal
  '#8b4513', // brown
  '#2f6f5e', // green
  '#5b4b8a', // purple
  '#a15c2f', // terracotta
  '#3d6b8c', // steel
  '#6b3f3f', // wine
  '#4a6741', // olive
];

const CARD_W = 168;
const CARD_H = 48;
const CARD_GAP = 8;
const GROUP_GAP = 28;
const COL_PAD = 24;
const COL_GAP = 88;
const TOP = 44;

export function buildChartLayout(
  individuals: Individual[],
  relationships: Relationship[]
): ChartLayout {
  const byId = new Map(individuals.map((i) => [i.id, i]));

  const marriages: { a: string; b: string }[] = [];
  const partnerOf = new Map<string, string>();
  for (const rel of relationships) {
    if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
      marriages.push({ a: rel.person1Id, b: rel.person2Id });
      partnerOf.set(rel.person1Id, rel.person2Id);
      partnerOf.set(rel.person2Id, rel.person1Id);
    }
  }

  // child -> parents
  const parentsOf = new Map<string, string[]>();
  for (const rel of relationships) {
    if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
      const list = parentsOf.get(rel.childId) || [];
      if (!list.includes(rel.parentId)) list.push(rel.parentId);
      parentsOf.set(rel.childId, list);
    }
  }

  // Couple key -> children (prefer two-parent groups)
  const coupleChildren = new Map<string, string[]>();
  const singleParentChildren = new Map<string, string[]>();

  for (const [childId, parents] of parentsOf) {
    if (parents.length >= 2) {
      const [p1, p2] = parents;
      const key = [p1, p2].sort().join('|');
      const list = coupleChildren.get(key) || [];
      list.push(childId);
      coupleChildren.set(key, list);
    } else if (parents.length === 1) {
      const list = singleParentChildren.get(parents[0]) || [];
      list.push(childId);
      singleParentChildren.set(parents[0], list);
    }
  }

  const byGen = new Map<number, Individual[]>();
  for (const ind of individuals) {
    const g = ind.generation || 1;
    if (!byGen.has(g)) byGen.set(g, []);
    byGen.get(g)!.push(ind);
  }
  const generations = Array.from(byGen.keys()).sort((a, b) => a - b);

  const colWidth = CARD_W + COL_PAD * 2 + COL_GAP;
  const cards: ChartCard[] = [];
  const cardById = new Map<string, ChartCard>();
  const placed = new Set<string>();

  // Sibling-group key for spacing between branches inside a generation
  const groupKeyOf = (id: string): string => {
    const parents = parentsOf.get(id);
    if (!parents || !parents.length) {
      const partner = partnerOf.get(id);
      if (partner && parentsOf.has(partner)) {
        const pp = parentsOf.get(partner)!;
        return [...pp].sort().join('|') + '|inlaw';
      }
      return `solo:${id}`;
    }
    return [...parents].sort().join('|');
  };

  generations.forEach((gen, genIndex) => {
    const people = [...(byGen.get(gen) || [])].sort((a, b) => {
      const ao = a.chartOrder ?? 999;
      const bo = b.chartOrder ?? 999;
      if (ao !== bo) return ao - bo;
      return a.fullName.localeCompare(b.fullName);
    });

    // Keep spouses adjacent; build groups for vertical breathing room
    const ordered: Individual[] = [];
    for (const person of people) {
      if (placed.has(person.id)) continue;
      ordered.push(person);
      placed.add(person.id);
      const partnerId = partnerOf.get(person.id);
      const partner = partnerId ? people.find((p) => p.id === partnerId) : undefined;
      if (partner && !placed.has(partner.id) && (partner.generation || 1) === gen) {
        ordered.push(partner);
        placed.add(partner.id);
      }
    }

    let y = TOP;
    let prevGroup: string | null = null;
    let rowIndex = 0;
    for (const ind of ordered) {
      const gkey = groupKeyOf(ind.id);
      // Spouses share visual group with their partner's bloodline when possible
      const partnerId = partnerOf.get(ind.id);
      const effectiveGroup = partnerId && ordered.find((p) => p.id === partnerId)
        ? (parentsOf.has(ind.id) ? gkey : groupKeyOf(partnerId))
        : gkey;

      if (prevGroup && effectiveGroup !== prevGroup) {
        y += GROUP_GAP;
      }
      prevGroup = effectiveGroup;

      const card: ChartCard = {
        id: ind.id,
        individual: ind,
        genIndex,
        rowIndex,
        x: genIndex * colWidth + COL_PAD,
        y,
        w: CARD_W,
        h: CARD_H,
      };
      cards.push(card);
      cardById.set(ind.id, card);
      y += CARD_H + CARD_GAP;
      rowIndex += 1;
    }
  });

  const marriageGraphics: ChartMarriage[] = [];
  for (const { a, b } of marriages) {
    const ca = cardById.get(a);
    const cb = cardById.get(b);
    if (!ca || !cb) continue;
    if (ca.genIndex !== cb.genIndex) continue;
    const top = ca.y < cb.y ? ca : cb;
    const bottom = ca.y < cb.y ? cb : ca;
    // Only draw short bar if they are neighbors in the column
    if (Math.abs(top.rowIndex - bottom.rowIndex) !== 1) continue;
    marriageGraphics.push({
      id: `m-${a}-${b}`,
      a,
      b,
      x: top.x + top.w / 2,
      y1: top.y + top.h,
      y2: bottom.y,
      midY: (top.y + top.h + bottom.y) / 2,
      genIndex: top.genIndex,
    });
  }

  const descents: ChartDescent[] = [];
  let colorIdx = 0;

  const addDescent = (parentIds: string[], childIds: string[]) => {
    const parentCards = parentIds.map((id) => cardById.get(id)).filter(Boolean) as ChartCard[];
    const childCards = childIds
      .map((id) => cardById.get(id))
      .filter(Boolean)
      .sort((a, b) => a!.y - b!.y) as ChartCard[];
    if (!parentCards.length || !childCards.length) return;

    const fromGen = Math.min(...parentCards.map((c) => c.genIndex));
    const toGen = childCards[0].genIndex;
    if (toGen <= fromGen) return;

    let fromX: number;
    let fromY: number;
    if (parentCards.length === 2 && parentCards[0].genIndex === parentCards[1].genIndex) {
      const sorted = [...parentCards].sort((a, b) => a.y - b.y);
      fromX = sorted[0].x + sorted[0].w;
      fromY = (sorted[0].y + sorted[0].h + sorted[1].y) / 2;
    } else {
      const p = parentCards[0];
      fromX = p.x + p.w;
      fromY = p.y + p.h / 2;
    }

    descents.push({
      id: `d-${parentIds.join('-')}-${childIds[0]}`,
      parentIds: parentIds.length >= 2 ? [parentIds[0], parentIds[1]] : [parentIds[0]],
      childIds: childCards.map((c) => c.id),
      fromX,
      fromY,
      toGenIndex: toGen,
      color: COLORS[colorIdx++ % COLORS.length],
    });
  };

  for (const [key, kids] of coupleChildren) {
    const parents = key.split('|');
    // Unique kids, keep chart order
    const unique = Array.from(new Set(kids)).filter((id) => byId.has(id));
    unique.sort((a, b) => (byId.get(a)!.chartOrder ?? 0) - (byId.get(b)!.chartOrder ?? 0));
    addDescent(parents, unique);
  }

  for (const [parentId, kids] of singleParentChildren) {
    // Skip if already covered by a couple group
    const covered = new Set(descents.flatMap((d) => d.childIds));
    const remaining = kids.filter((id) => !covered.has(id));
    if (remaining.length) addDescent([parentId], remaining);
  }

  const height = Math.max(...cards.map((c) => c.y + c.h), 400) + 48;
  const width = generations.length * colWidth + 24;

  return {
    cards,
    marriages: marriageGraphics,
    descents,
    width,
    height,
    colWidth,
    generations,
  };
}

export function descentPath(
  descent: ChartDescent,
  cardById: Map<string, ChartCard>,
  colWidth: number
): string {
  const children = descent.childIds
    .map((id) => cardById.get(id))
    .filter(Boolean) as ChartCard[];
  if (!children.length) return '';

  const trunkX = descent.fromX + (colWidth - CARD_W - COL_PAD * 2) * 0.45;
  const childLeft = children[0].x;
  const ys = children.map((c) => c.y + c.h / 2);
  const minY = Math.min(descent.fromY, ...ys);
  const maxY = Math.max(descent.fromY, ...ys);

  const parts: string[] = [];
  // From parents → short run → vertical spine spanning only this sibling group
  parts.push(`M ${descent.fromX} ${descent.fromY} H ${trunkX} V ${descent.fromY}`);
  if (children.length === 1) {
    const cy = children[0].y + children[0].h / 2;
    parts.push(`M ${trunkX} ${descent.fromY} V ${cy} H ${childLeft}`);
  } else {
    parts.push(`M ${trunkX} ${minY} V ${maxY}`);
    for (const child of children) {
      const cy = child.y + child.h / 2;
      parts.push(`M ${trunkX} ${cy} H ${childLeft}`);
    }
    // connect parent midY onto the spine if outside min/max already covered
    parts.push(`M ${trunkX} ${descent.fromY} V ${Math.min(Math.max(descent.fromY, minY), maxY)}`);
  }
  return parts.join(' ');
}

export const CHART_METRICS = { CARD_W, CARD_H, CARD_GAP, COL_PAD, COL_GAP, TOP };
