'use client';

import React, { useState } from 'react';
import { Individual, Relationship } from '@/lib/types';
import { RelationshipCalculator } from '@/lib/relationship-calculator';
import { Search, X, ArrowRight } from 'lucide-react';

interface RelationshipFinderProps {
  individuals: Individual[];
  relationships: Relationship[];
  onPathHighlight?: (path: string[]) => void;
  onClose?: () => void;
}

export default function RelationshipFinder({
  individuals,
  relationships,
  onPathHighlight,
  onClose,
}: RelationshipFinderProps) {
  const [person1, setPerson1] = useState<Individual | null>(null);
  const [person2, setPerson2] = useState<Individual | null>(null);
  const [relationshipPath, setRelationshipPath] = useState<any>(null);
  const [searchQuery1, setSearchQuery1] = useState('');
  const [searchQuery2, setSearchQuery2] = useState('');
  const [showDropdown1, setShowDropdown1] = useState(false);
  const [showDropdown2, setShowDropdown2] = useState(false);

  const filteredIndividuals1 = individuals.filter(ind =>
    ind.fullName.toLowerCase().includes(searchQuery1.toLowerCase()) ||
    (ind.nickname && ind.nickname.toLowerCase().includes(searchQuery1.toLowerCase()))
  );

  const filteredIndividuals2 = individuals.filter(ind =>
    ind.fullName.toLowerCase().includes(searchQuery2.toLowerCase()) ||
    (ind.nickname && ind.nickname.toLowerCase().includes(searchQuery2.toLowerCase()))
  );

  const handleFindRelationship = () => {
    if (!person1 || !person2) return;

    const calculator = new RelationshipCalculator(individuals, relationships);
    const path = calculator.getRelationship(person1.id, person2.id);
    
    setRelationshipPath(path);
    
    if (path && onPathHighlight) {
      onPathHighlight(path.individuals.map(ind => ind.id));
    }
  };

  const handleReset = () => {
    setPerson1(null);
    setPerson2(null);
    setRelationshipPath(null);
    setSearchQuery1('');
    setSearchQuery2('');
    if (onPathHighlight) {
      onPathHighlight([]);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 max-w-3xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Relationship Finder
        </h2>
        {onClose && (
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Select two family members to discover how they are related.
      </p>

      {/* Person Selection */}
      <div className="grid md:grid-cols-2 gap-6 mb-6">
        {/* Person 1 */}
        <div className="relative">
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
            First Person
          </label>
          <div className="relative">
            <input
              type="text"
              value={person1?.fullName || searchQuery1}
              onChange={(e) => {
                setSearchQuery1(e.target.value);
                setShowDropdown1(true);
                if (!e.target.value) setPerson1(null);
              }}
              onFocus={() => setShowDropdown1(true)}
              placeholder="Search for a person..."
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            />
            <Search className="absolute right-3 top-2.5 w-5 h-5 text-gray-400" />
          </div>
          
          {showDropdown1 && searchQuery1 && !person1 && (
            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredIndividuals1.slice(0, 10).map(ind => (
                <button
                  key={ind.id}
                  onClick={() => {
                    setPerson1(ind);
                    setSearchQuery1('');
                    setShowDropdown1(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                >
                  <div className="font-medium text-gray-900 dark:text-white">
                    {ind.fullName}
                  </div>
                  {ind.dateOfBirth && (
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      b. {new Date(ind.dateOfBirth).getFullYear()}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Person 2 */}
        <div className="relative">
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
            Second Person
          </label>
          <div className="relative">
            <input
              type="text"
              value={person2?.fullName || searchQuery2}
              onChange={(e) => {
                setSearchQuery2(e.target.value);
                setShowDropdown2(true);
                if (!e.target.value) setPerson2(null);
              }}
              onFocus={() => setShowDropdown2(true)}
              placeholder="Search for a person..."
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
            />
            <Search className="absolute right-3 top-2.5 w-5 h-5 text-gray-400" />
          </div>
          
          {showDropdown2 && searchQuery2 && !person2 && (
            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredIndividuals2.slice(0, 10).map(ind => (
                <button
                  key={ind.id}
                  onClick={() => {
                    setPerson2(ind);
                    setSearchQuery2('');
                    setShowDropdown2(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                >
                  <div className="font-medium text-gray-900 dark:text-white">
                    {ind.fullName}
                  </div>
                  {ind.dateOfBirth && (
                    <div className="text-xs text-gray-600 dark:text-gray-400">
                      b. {new Date(ind.dateOfBirth).getFullYear()}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-3 mb-6">
        <button
          onClick={handleFindRelationship}
          disabled={!person1 || !person2}
          className="flex-1 bg-blue-800 hover:bg-blue-900 disabled:bg-gray-400 disabled:cursor-not-allowed text-white px-6 py-2 rounded-lg font-semibold transition flex items-center justify-center space-x-2"
        >
          <Search className="w-5 h-5" />
          <span>Find Relationship</span>
        </button>
        <button
          onClick={handleReset}
          className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-semibold transition"
        >
          Reset
        </button>
      </div>

      {/* Results */}
      {relationshipPath && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
          <h3 className="text-lg font-bold text-blue-900 dark:text-blue-100 mb-4">
            Relationship Found
          </h3>
          
          <div className="mb-4">
            <div className="text-2xl font-bold text-blue-800 dark:text-blue-300 text-center py-3">
              {relationshipPath.description}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-gray-700 dark:text-gray-300">Path:</h4>
            <div className="flex items-center flex-wrap gap-2">
              {relationshipPath.individuals.map((ind: Individual, idx: number) => (
                <React.Fragment key={ind.id}>
                  <div className="bg-white dark:bg-gray-700 px-3 py-2 rounded shadow">
                    <span className="font-medium text-gray-900 dark:text-white">
                      {ind.fullName}
                    </span>
                  </div>
                  {idx < relationshipPath.individuals.length - 1 && (
                    <ArrowRight className="w-5 h-5 text-blue-600" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {relationshipPath.relationships.length > 0 && (
            <div className="mt-4">
              <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Connection Details:
              </h4>
              <ul className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                {relationshipPath.relationships.map((rel: Relationship, idx: number) => (
                  <li key={rel.id}>
                    • {rel.type === 'parent-child' ? 'Parent-Child' : 
                       rel.type === 'marriage' ? 'Marriage' : 'Sibling'} relationship
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {person1 && person2 && !relationshipPath && (
        <div className="bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg p-4 text-center text-gray-600 dark:text-gray-400">
          Click "Find Relationship" to see how these people are related.
        </div>
      )}
    </div>
  );
}
