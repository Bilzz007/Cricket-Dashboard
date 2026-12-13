'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  Connection,
  addEdge,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Individual, Relationship } from '@/lib/types';
import { calculateFamilyTreeLayout } from '@/lib/layout-engine';
import PersonNode from './PersonNode';

interface FamilyTreeViewerProps {
  individuals: Individual[];
  relationships: Relationship[];
  onPersonClick?: (individual: Individual) => void;
  onPersonDoubleClick?: (individual: Individual) => void;
  selectedPersonId?: string;
  highlightedPath?: string[];
  direction?: 'DOWN' | 'RIGHT';
}

const nodeTypes = {
  person: PersonNode,
};

export default function FamilyTreeViewer({
  individuals,
  relationships,
  onPersonClick,
  onPersonDoubleClick,
  selectedPersonId,
  highlightedPath = [],
  direction = 'DOWN',
}: FamilyTreeViewerProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Calculate layout when data changes
  useEffect(() => {
    const calculateLayout = async () => {
      setIsLoading(true);
      try {
        const layout = await calculateFamilyTreeLayout(individuals, relationships, direction);

        // Convert layout nodes to React Flow nodes
        const flowNodes: Node[] = layout.nodes.map(node => ({
          id: node.id,
          type: 'person',
          position: { x: node.x, y: node.y },
          data: {
            individual: node.individual,
            isSelected: node.id === selectedPersonId,
            isHighlighted: highlightedPath.includes(node.id),
            onClick: () => onPersonClick?.(node.individual),
            onDoubleClick: () => onPersonDoubleClick?.(node.individual),
          },
          style: {
            width: node.width,
            height: node.height,
          },
        }));

        // Convert layout edges to React Flow edges
        const flowEdges: Edge[] = layout.edges.map(edge => {
          const isHighlighted = highlightedPath.includes(edge.source) && 
                                highlightedPath.includes(edge.target);
          
          let style: React.CSSProperties = {
            strokeWidth: isHighlighted ? 3 : 2,
          };
          
          let animated = false;
          
          if (edge.type === 'marriage') {
            style.stroke = '#d97706'; // amber-600
            style.strokeDasharray = '5,5';
          } else if (edge.type === 'parent-child') {
            style.stroke = '#1e40af'; // blue-800
          } else if (edge.type === 'sibling') {
            style.stroke = '#059669'; // green-600
            style.strokeDasharray = '3,3';
          }
          
          if (isHighlighted) {
            style.stroke = '#dc2626'; // red-600
            animated = true;
          }

          return {
            id: edge.id,
            source: edge.source,
            target: edge.target,
            type: edge.type === 'parent-child' ? 'smoothstep' : 'default',
            animated,
            style,
            markerEnd: edge.type === 'parent-child' ? {
              type: MarkerType.ArrowClosed,
              color: isHighlighted ? '#dc2626' : '#1e40af',
            } : undefined,
          };
        });

        setNodes(flowNodes);
        setEdges(flowEdges);
      } catch (error) {
        console.error('Error calculating layout:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (individuals.length > 0) {
      calculateLayout();
    } else {
      setNodes([]);
      setEdges([]);
      setIsLoading(false);
    }
  }, [individuals, relationships, direction, selectedPersonId, highlightedPath]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge(connection, eds));
    },
    [setEdges]
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-800 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading family tree...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        minZoom={0.1}
        maxZoom={4}
        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
        className="bg-gray-50 dark:bg-gray-900"
      >
        <Background color="#aaa" gap={16} />
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            const individual = node.data.individual as Individual;
            if (individual.status === 'deceased') return '#6b7280';
            if (individual.gender === 'male') return '#3b82f6';
            if (individual.gender === 'female') return '#ec4899';
            return '#8b5cf6';
          }}
          className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700"
        />
      </ReactFlow>
    </div>
  );
}
