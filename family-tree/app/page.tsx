'use client';

import React, { useState, useEffect } from 'react';
import { Individual, Relationship } from '@/lib/types';
import { RelationshipCalculator } from '@/lib/relationship-calculator';
import FamilyTreeViewer from '@/components/FamilyTreeViewer';
import PersonProfile from '@/components/PersonProfile';
import RelationshipFinder from '@/components/RelationshipFinder';
import Dashboard from '@/components/Dashboard';
import { 
  Search, Settings, Download, 
  Moon, Sun, Menu, X, TreePine, Activity 
} from 'lucide-react';

type ViewMode = 'tree' | 'dashboard' | 'finder';

function mapFamilyPayload(familyData: {
  individuals: any[];
  relationships: any[];
}): { inds: Individual[]; rels: Relationship[] } {
  const inds: Individual[] = familyData.individuals.map((ind: any) => ({
    id: ind.id,
    legacyId: ind.id,
    fullName: ind.fullName,
    nickname: ind.nickname || undefined,
    gender: ind.gender as Individual['gender'],
    dateOfBirth: ind.dateOfBirth || undefined,
    dateOfDeath: ind.dateOfDeath || undefined,
    status: ind.isDeceased ? 'deceased' : 'living',
    birthplace: ind.birthplace || undefined,
    currentResidence: ind.currentResidence || undefined,
    occupation: ind.occupation || undefined,
    biography: ind.biography || undefined,
    familyNotes: ind.familyNotes || '',
    generation: ind.generation,
    chartOrder: ind.chartOrder,
    branch: ind.branch,
    photoUrl: ind.photoUrl || undefined,
    confirmed: ind.confirmed !== false,
    highlight: !!ind.highlight,
  }));

  const rels: Relationship[] = familyData.relationships.map((rel: any) => ({
    id: rel.id,
    legacyId: rel.id,
    type: rel.type,
    person1Id: rel.person1Id,
    person2Id: rel.person2Id,
    parentId: rel.parentId,
    childId: rel.childId,
    startDate: rel.startDate || undefined,
    endDate: rel.endDate || undefined,
    notes: rel.notes,
    confirmed: rel.confirmed !== false,
  }));

  return { inds, rels };
}

export default function HomePage() {
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<Individual | null>(null);
  const [highlightedPath, setHighlightedPath] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('tree');
  // Chart is left-to-right generations
  const [direction, setDirection] = useState<'DOWN' | 'RIGHT'>('RIGHT');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfile, setShowProfile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/family-data', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const familyData = await res.json();
        if (cancelled) return;
        const { inds, rels } = mapFamilyPayload(familyData);
        setIndividuals(inds);
        setRelationships(rels);
        setLoadError(null);
      } catch (err) {
        console.error(err);
        if (!cancelled) setLoadError('Could not load family data.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Dark mode toggle
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handlePersonClick = (individual: Individual) => {
    setSelectedPerson(individual);
    setShowProfile(true);
  };

  const handlePersonDoubleClick = (individual: Individual) => {
    // Could implement focusing/collapsing here
    setSelectedPerson(individual);
  };

  const getPersonRelationships = (personId: string) => {
    const calculator = new RelationshipCalculator(individuals, relationships);
    return {
      parents: calculator.getParents(personId),
      siblings: calculator.getSiblings(personId),
      spouses: calculator.getSpouses(personId),
      children: calculator.getChildren(personId),
    };
  };

  const filteredIndividuals = individuals.filter(ind =>
    ind.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (ind.nickname && ind.nickname.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-navy-900 text-white transform transition-transform duration-300
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-6 border-b border-navy-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <TreePine className="w-8 h-8 text-gold-500" />
                <h1 className="text-xl font-bold">Our Family Tree</h1>
              </div>
              <button
                onClick={() => setIsSidebarOpen(false)}
                className="lg:hidden p-2 hover:bg-navy-800 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <button
              onClick={() => setViewMode('tree')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${
                viewMode === 'tree' 
                  ? 'bg-navy-800 text-white' 
                  : 'hover:bg-navy-800/50'
              }`}
            >
              <TreePine className="w-5 h-5" />
              <span>Family Tree</span>
            </button>

            <button
              onClick={() => setViewMode('dashboard')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${
                viewMode === 'dashboard' 
                  ? 'bg-navy-800 text-white' 
                  : 'hover:bg-navy-800/50'
              }`}
            >
              <Activity className="w-5 h-5" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setViewMode('finder')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition ${
                viewMode === 'finder' 
                  ? 'bg-navy-800 text-white' 
                  : 'hover:bg-navy-800/50'
              }`}
            >
              <Search className="w-5 h-5" />
              <span>Find Relationship</span>
            </button>

            <div className="pt-4 border-t border-navy-800 mt-4">
              <h3 className="px-4 text-xs font-semibold text-navy-400 uppercase mb-2">
                Quick Search
              </h3>
              <div className="px-2">
                <input
                  type="text"
                  placeholder="Search family..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-3 py-2 bg-navy-800 rounded text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                />
              </div>
              
              {searchQuery && (
                <div className="mt-2 max-h-64 overflow-y-auto">
                  {filteredIndividuals.slice(0, 10).map(ind => (
                    <button
                      key={ind.id}
                      onClick={() => {
                        handlePersonClick(ind);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-navy-800 transition"
                    >
                      {ind.fullName}
                      {ind.nickname && (
                        <span className="text-xs text-navy-400 ml-2">
                          ({ind.nickname})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-navy-800 space-y-2">
            <button
              onClick={() => setDirection(direction === 'DOWN' ? 'RIGHT' : 'DOWN')}
              className="w-full flex items-center justify-between px-4 py-2 hover:bg-navy-800 rounded transition text-sm"
            >
              <span>Tree Direction</span>
              <span className="text-gold-500 font-semibold">
                {direction === 'DOWN' ? 'Vertical' : 'Horizontal'}
              </span>
            </button>

            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="w-full flex items-center justify-between px-4 py-2 hover:bg-navy-800 rounded transition"
            >
              <span>Theme</span>
              {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>

            <div className="text-xs text-navy-400 px-4 pt-2">
              {individuals.length} family members
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              {viewMode === 'tree' ? 'Family Tree' : 
               viewMode === 'dashboard' ? 'Dashboard' : 
               'Relationship Finder'}
            </h2>
          </div>

          <div className="flex items-center space-x-2">
            <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
              <Download className="w-5 h-5" />
            </button>
            <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 relative overflow-hidden">
          {loadError && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-ivory-100 text-navy-900 p-6 text-center">
              {loadError}
            </div>
          )}
          {viewMode === 'tree' && (
            <FamilyTreeViewer
              individuals={individuals}
              relationships={relationships}
              onPersonClick={handlePersonClick}
              onPersonDoubleClick={handlePersonDoubleClick}
              selectedPersonId={selectedPerson?.id}
              highlightedPath={highlightedPath}
              direction={direction}
            />
          )}

          {viewMode === 'dashboard' && (
            <div className="h-full overflow-y-auto">
              <Dashboard individuals={individuals} relationships={relationships} />
            </div>
          )}

          {viewMode === 'finder' && (
            <div className="h-full overflow-y-auto p-6">
              <RelationshipFinder
                individuals={individuals}
                relationships={relationships}
                onPathHighlight={setHighlightedPath}
              />
            </div>
          )}
        </div>
      </main>

      {/* Profile Modal */}
      {showProfile && selectedPerson && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <PersonProfile
            individual={selectedPerson}
            relationships={getPersonRelationships(selectedPerson.id)}
            onClose={() => setShowProfile(false)}
            onPersonClick={(person) => {
              setSelectedPerson(person);
            }}
          />
        </div>
      )}

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
}
