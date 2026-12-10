'use client';

import React from 'react';
import { Individual, Relationship, FamilyStatistics } from '@/lib/types';
import { Users, Heart, TrendingUp, AlertCircle, Home } from 'lucide-react';

interface DashboardProps {
  individuals: Individual[];
  relationships: Relationship[];
}

export default function Dashboard({ individuals, relationships }: DashboardProps) {
  const calculateStatistics = (): FamilyStatistics => {
    const living = individuals.filter(i => i.status === 'living').length;
    const deceased = individuals.filter(i => i.status === 'deceased').length;
    const unknown = individuals.filter(i => i.status === 'unknown').length;
    
    const generations = Math.max(...individuals.map(i => i.generation || 0));
    const marriages = relationships.filter(r => r.type === 'marriage').length;
    
    const branches = Array.from(new Set(individuals.map(i => i.branch).filter(Boolean)));
    
    const missingInfo = individuals.filter(i =>
      !i.dateOfBirth || !i.birthplace || !i.occupation || !i.biography || !i.confirmed
    ).length;

    return {
      totalMembers: individuals.length,
      livingMembers: living,
      deceasedMembers: deceased,
      unknownStatusMembers: unknown,
      totalGenerations: generations,
      totalMarriages: marriages,
      branches: branches as string[],
      missingInformation: missingInfo,
    };
  };

  const stats = calculateStatistics();

  const StatCard = ({ 
    title, 
    value, 
    icon: Icon, 
    color, 
    subtitle 
  }: { 
    title: string; 
    value: string | number; 
    icon: any; 
    color: string;
    subtitle?: string;
  }) => (
    <div className={`bg-gradient-to-br ${color} rounded-lg shadow-lg p-6 text-white`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold uppercase opacity-90">{title}</h3>
        <Icon className="w-6 h-6 opacity-75" />
      </div>
      <div className="text-3xl font-bold mb-1">{value}</div>
      {subtitle && <div className="text-sm opacity-75">{subtitle}</div>}
    </div>
  );

  return (
    <div className="p-6 space-y-6 bg-gray-50 dark:bg-gray-900 min-h-screen">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Family Dashboard
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Overview of your family tree statistics and insights
        </p>
      </div>

      {/* Main Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Members"
          value={stats.totalMembers}
          icon={Users}
          color="from-blue-800 to-blue-900"
          subtitle="Across all branches"
        />
        
        <StatCard
          title="Living Members"
          value={stats.livingMembers}
          icon={Users}
          color="from-green-600 to-green-700"
          subtitle={`${((stats.livingMembers / stats.totalMembers) * 100).toFixed(0)}% of total`}
        />
        
        <StatCard
          title="Generations"
          value={stats.totalGenerations}
          icon={TrendingUp}
          color="from-purple-600 to-purple-700"
          subtitle="Family lineage depth"
        />
        
        <StatCard
          title="Marriages"
          value={stats.totalMarriages}
          icon={Heart}
          color="from-pink-600 to-pink-700"
          subtitle="Total unions"
        />
      </div>

      {/* Additional Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Breakdown */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            Status Breakdown
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-700 dark:text-gray-300">Living</span>
                <span className="font-semibold text-green-600">{stats.livingMembers}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                <div
                  className="bg-green-600 h-3 rounded-full transition-all"
                  style={{ width: `${(stats.livingMembers / stats.totalMembers) * 100}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-700 dark:text-gray-300">Deceased</span>
                <span className="font-semibold text-gray-600">{stats.deceasedMembers}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                <div
                  className="bg-gray-600 h-3 rounded-full transition-all"
                  style={{ width: `${(stats.deceasedMembers / stats.totalMembers) * 100}%` }}
                ></div>
              </div>
            </div>

            {stats.unknownStatusMembers > 0 && (
              <div>
                <div className="flex justify-between mb-2">
                  <span className="text-gray-700 dark:text-gray-300">Unknown</span>
                  <span className="font-semibold text-yellow-600">{stats.unknownStatusMembers}</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                  <div
                    className="bg-yellow-600 h-3 rounded-full transition-all"
                    style={{ width: `${(stats.unknownStatusMembers / stats.totalMembers) * 100}%` }}
                  ></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Family Branches */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 flex items-center">
            <Home className="w-5 h-5 mr-2" />
            Family Branches
          </h3>
          <div className="space-y-3">
            {stats.branches.map(branch => {
              const count = individuals.filter(i => i.branch === branch).length;
              return (
                <div key={branch} className="flex justify-between items-center">
                  <span className="text-gray-700 dark:text-gray-300 font-medium">{branch}</span>
                  <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-3 py-1 rounded-full text-sm font-semibold">
                    {count} member{count !== 1 ? 's' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Missing Information Alert */}
      {stats.missingInformation > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-6 h-6 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                Missing Information
              </h3>
              <p className="text-yellow-700 dark:text-yellow-300">
                {stats.missingInformation} family member{stats.missingInformation !== 1 ? 's have' : ' has'} incomplete 
                information or unconfirmed details. Consider updating these records to maintain a complete family history.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Generation Distribution */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          Generation Distribution
        </h3>
        <div className="space-y-3">
          {Array.from({ length: stats.totalGenerations }, (_, i) => i + 1).map(gen => {
            const count = individuals.filter(i => i.generation === gen).length;
            if (count === 0) return null;
            return (
              <div key={gen}>
                <div className="flex justify-between mb-2">
                  <span className="text-gray-700 dark:text-gray-300">Generation {gen}</span>
                  <span className="font-semibold text-blue-800 dark:text-blue-400">{count} members</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                  <div
                    className="bg-blue-800 dark:bg-blue-600 h-3 rounded-full transition-all"
                    style={{ width: `${(count / stats.totalMembers) * 100}%` }}
                  ></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
