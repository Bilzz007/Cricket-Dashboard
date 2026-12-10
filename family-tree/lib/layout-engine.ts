import ELK, { ElkNode, ElkExtendedEdge } from 'elkjs/lib/elk.bundled.js';
import { Individual, Relationship } from './types';

const elk = new ELK();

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

export async function calculateFamilyTreeLayout(
  individuals: Individual[],
  relationships: Relationship[],
  direction: 'DOWN' | 'RIGHT' = 'DOWN'
): Promise<LayoutResult> {
  const nodeWidth = 240;
  const nodeHeight = 160;

  // Build ELK nodes
  const elkNodes: ElkNode[] = individuals.map(individual => ({
    id: individual.id,
    width: nodeWidth,
    height: nodeHeight,
    properties: {
      generation: individual.generation || 0,
    },
  }));

  // Build ELK edges
  const elkEdges: ElkExtendedEdge[] = relationships.map((rel, idx) => {
    if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
      return {
        id: rel.id || `edge-${idx}`,
        sources: [rel.parentId],
        targets: [rel.childId],
      };
    } else if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
      return {
        id: rel.id || `edge-${idx}`,
        sources: [rel.person1Id],
        targets: [rel.person2Id],
      };
    } else if (rel.type === 'sibling' && rel.person1Id && rel.person2Id) {
      return {
        id: rel.id || `edge-${idx}`,
        sources: [rel.person1Id],
        targets: [rel.person2Id],
      };
    }
    return null;
  }).filter(Boolean) as ElkExtendedEdge[];

  // Configure ELK layout
  const graph: ElkNode = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': direction,
      'elk.spacing.nodeNode': '80',
      'elk.layered.spacing.nodeNodeBetweenLayers': '100',
      'elk.spacing.edgeNode': '40',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.considerModelOrder.strategy': 'PREFER_EDGES',
      'elk.layered.compaction.postCompaction.strategy': 'EDGE_LENGTH',
    },
    children: elkNodes,
    edges: elkEdges,
  };

  try {
    const layoutedGraph = await elk.layout(graph);

    const nodes: LayoutNode[] = (layoutedGraph.children || []).map(node => ({
      id: node.id,
      individual: individuals.find(i => i.id === node.id)!,
      x: node.x || 0,
      y: node.y || 0,
      width: node.width || nodeWidth,
      height: node.height || nodeHeight,
    }));

    const edges: LayoutEdge[] = relationships.map((rel, idx) => {
      let source = '';
      let target = '';
      let type: 'marriage' | 'parent-child' | 'sibling' = 'parent-child';

      if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
        source = rel.parentId;
        target = rel.childId;
        type = 'parent-child';
      } else if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
        source = rel.person1Id;
        target = rel.person2Id;
        type = 'marriage';
      } else if (rel.type === 'sibling' && rel.person1Id && rel.person2Id) {
        source = rel.person1Id;
        target = rel.person2Id;
        type = 'sibling';
      }

      return {
        id: rel.id || `edge-${idx}`,
        source,
        target,
        type,
        relationship: rel,
      };
    });

    return {
      nodes,
      edges,
      width: layoutedGraph.width || 1000,
      height: layoutedGraph.height || 1000,
    };
  } catch (error) {
    console.error('ELK layout error:', error);
    
    // Fallback: simple generation-based layout
    return fallbackLayout(individuals, relationships, nodeWidth, nodeHeight, direction);
  }
}

function fallbackLayout(
  individuals: Individual[],
  relationships: Relationship[],
  nodeWidth: number,
  nodeHeight: number,
  direction: 'DOWN' | 'RIGHT'
): LayoutResult {
  // Group by generation
  const generationMap = new Map<number, Individual[]>();
  individuals.forEach(ind => {
    const gen = ind.generation || 0;
    if (!generationMap.has(gen)) {
      generationMap.set(gen, []);
    }
    generationMap.get(gen)!.push(ind);
  });

  const nodes: LayoutNode[] = [];
  const generations = Array.from(generationMap.keys()).sort((a, b) => a - b);
  
  const layerSpacing = 250;
  const nodeSpacing = 300;

  generations.forEach((gen, genIndex) => {
    const indsInGen = generationMap.get(gen)!;
    indsInGen.forEach((ind, indIndex) => {
      if (direction === 'DOWN') {
        nodes.push({
          id: ind.id,
          individual: ind,
          x: indIndex * nodeSpacing,
          y: genIndex * layerSpacing,
          width: nodeWidth,
          height: nodeHeight,
        });
      } else {
        nodes.push({
          id: ind.id,
          individual: ind,
          x: genIndex * layerSpacing,
          y: indIndex * nodeSpacing,
          width: nodeWidth,
          height: nodeHeight,
        });
      }
    });
  });

  const edges: LayoutEdge[] = relationships.map((rel, idx) => {
    let source = '';
    let target = '';
    let type: 'marriage' | 'parent-child' | 'sibling' = 'parent-child';

    if (rel.type === 'parent-child' && rel.parentId && rel.childId) {
      source = rel.parentId;
      target = rel.childId;
      type = 'parent-child';
    } else if (rel.type === 'marriage' && rel.person1Id && rel.person2Id) {
      source = rel.person1Id;
      target = rel.person2Id;
      type = 'marriage';
    } else if (rel.type === 'sibling' && rel.person1Id && rel.person2Id) {
      source = rel.person1Id;
      target = rel.person2Id;
      type = 'sibling';
    }

    return {
      id: rel.id || `edge-${idx}`,
      source,
      target,
      type,
      relationship: rel,
    };
  });

  const maxX = Math.max(...nodes.map(n => n.x + n.width), 1000);
  const maxY = Math.max(...nodes.map(n => n.y + n.height), 1000);

  return {
    nodes,
    edges,
    width: maxX,
    height: maxY,
  };
}
