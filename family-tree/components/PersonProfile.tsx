'use client';

import React from 'react';
import { Individual, Relationship } from '@/lib/types';
import { 
  User, Calendar, MapPin, Briefcase, Heart, Users, 
  X, Edit, Trash2, UserCircle, Home 
} from 'lucide-react';

interface PersonProfileProps {
  individual: Individual;
  relationships: {
    parents: Individual[];
    siblings: Individual[];
    spouses: Individual[];
    children: Individual[];
  };
  onClose?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onPersonClick?: (person: Individual) => void;
}

export default function PersonProfile({
  individual,
  relationships,
  onClose,
  onEdit,
  onDelete,
  onPersonClick,
}: PersonProfileProps) {
  const formatDate = (date?: string) => {
    if (!date) return 'Unknown';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  };

  const calculateAge = () => {
    if (!individual.dateOfBirth) return null;
    const birth = new Date(individual.dateOfBirth);
    const end = individual.dateOfDeath ? new Date(individual.dateOfDeath) : new Date();
    const age = end.getFullYear() - birth.getFullYear();
    return age;
  };

  const age = calculateAge();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl mx-auto max-h-[90vh] overflow-y-auto">
      {/* Header */}
      <div className="relative bg-gradient-to-r from-blue-800 to-blue-900 dark:from-blue-900 dark:to-blue-950 p-6 text-white">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-white/20 rounded-full transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-4">
          <div className="w-24 h-24 rounded-full bg-white flex items-center justify-center overflow-hidden">
            {individual.photoUrl ? (
              <img 
                src={individual.photoUrl} 
                alt={individual.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserCircle className="w-20 h-20 text-blue-800" />
            )}
          </div>

          <div>
            <h2 className="text-2xl font-bold">{individual.fullName}</h2>
            {individual.nickname && (
              <p className="text-blue-200 italic">"{individual.nickname}"</p>
            )}
            <div className="flex items-center space-x-2 mt-2">
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                individual.status === 'living' ? 'bg-green-500' :
                individual.status === 'deceased' ? 'bg-gray-500' :
                'bg-yellow-500'
              }`}>
                {individual.status.toUpperCase()}
              </span>
              {individual.generation && (
                <span className="px-3 py-1 bg-blue-600 rounded-full text-xs font-semibold">
                  Generation {individual.generation}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 space-y-6">
        {/* Basic Information */}
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
            <User className="w-5 h-5 mr-2" />
            Basic Information
          </h3>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <label className="text-gray-600 dark:text-gray-400">Date of Birth</label>
              <p className="font-semibold text-gray-900 dark:text-white">
                {formatDate(individual.dateOfBirth)}
              </p>
            </div>

            {individual.status === 'deceased' && (
              <div>
                <label className="text-gray-600 dark:text-gray-400">Date of Death</label>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {formatDate(individual.dateOfDeath)}
                </p>
              </div>
            )}

            {age !== null && (
              <div>
                <label className="text-gray-600 dark:text-gray-400">
                  {individual.status === 'deceased' ? 'Age at Death' : 'Current Age'}
                </label>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {age} years
                </p>
              </div>
            )}

            <div>
              <label className="text-gray-600 dark:text-gray-400">Gender</label>
              <p className="font-semibold text-gray-900 dark:text-white capitalize">
                {individual.gender}
              </p>
            </div>

            {individual.branch && (
              <div>
                <label className="text-gray-600 dark:text-gray-400">Family Branch</label>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {individual.branch}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Location */}
        {(individual.birthplace || individual.currentResidence) && (
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
              <MapPin className="w-5 h-5 mr-2" />
              Location
            </h3>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              {individual.birthplace && (
                <div>
                  <label className="text-gray-600 dark:text-gray-400">Birthplace</label>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {individual.birthplace}
                  </p>
                </div>
              )}

              {individual.currentResidence && (
                <div>
                  <label className="text-gray-600 dark:text-gray-400">Current Residence</label>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {individual.currentResidence}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Occupation */}
        {individual.occupation && (
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
              <Briefcase className="w-5 h-5 mr-2" />
              Occupation
            </h3>
            <p className="text-gray-900 dark:text-white">{individual.occupation}</p>
          </div>
        )}

        {/* Biography */}
        {individual.biography && (
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Biography</h3>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              {individual.biography}
            </p>
          </div>
        )}

        {/* Family Notes */}
        {individual.familyNotes && (
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Family Notes</h3>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              {individual.familyNotes}
            </p>
          </div>
        )}

        {/* Relationships */}
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
            <Users className="w-5 h-5 mr-2" />
            Family Relationships
          </h3>

          {/* Parents */}
          {relationships.parents.length > 0 && (
            <div>
              <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Parents</h4>
              <div className="space-y-2">
                {relationships.parents.map(parent => (
                  <button
                    key={parent.id}
                    onClick={() => onPersonClick?.(parent)}
                    className="block w-full text-left p-2 bg-gray-50 dark:bg-gray-700 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                  >
                    <span className="text-blue-800 dark:text-blue-400 font-medium">
                      {parent.fullName}
                    </span>
                    {parent.dateOfBirth && (
                      <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                        (b. {new Date(parent.dateOfBirth).getFullYear()})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Spouses */}
          {relationships.spouses.length > 0 && (
            <div>
              <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Spouses</h4>
              <div className="space-y-2">
                {relationships.spouses.map(spouse => (
                  <button
                    key={spouse.id}
                    onClick={() => onPersonClick?.(spouse)}
                    className="block w-full text-left p-2 bg-gray-50 dark:bg-gray-700 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                  >
                    <Heart className="w-4 h-4 inline mr-2 text-red-500" />
                    <span className="text-blue-800 dark:text-blue-400 font-medium">
                      {spouse.fullName}
                    </span>
                    {spouse.dateOfBirth && (
                      <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                        (b. {new Date(spouse.dateOfBirth).getFullYear()})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Siblings */}
          {relationships.siblings.length > 0 && (
            <div>
              <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Siblings</h4>
              <div className="space-y-2">
                {relationships.siblings.map(sibling => (
                  <button
                    key={sibling.id}
                    onClick={() => onPersonClick?.(sibling)}
                    className="block w-full text-left p-2 bg-gray-50 dark:bg-gray-700 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                  >
                    <span className="text-blue-800 dark:text-blue-400 font-medium">
                      {sibling.fullName}
                    </span>
                    {sibling.dateOfBirth && (
                      <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                        (b. {new Date(sibling.dateOfBirth).getFullYear()})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Children */}
          {relationships.children.length > 0 && (
            <div>
              <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Children</h4>
              <div className="space-y-2">
                {relationships.children.map(child => (
                  <button
                    key={child.id}
                    onClick={() => onPersonClick?.(child)}
                    className="block w-full text-left p-2 bg-gray-50 dark:bg-gray-700 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition"
                  >
                    <span className="text-blue-800 dark:text-blue-400 font-medium">
                      {child.fullName}
                    </span>
                    {child.dateOfBirth && (
                      <span className="text-xs text-gray-600 dark:text-gray-400 ml-2">
                        (b. {new Date(child.dateOfBirth).getFullYear()})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Confirmation Status */}
        {!individual.confirmed && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded p-3">
            <p className="text-yellow-800 dark:text-yellow-200 text-sm">
              ⚠️ This information is unconfirmed and may require verification.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        {(onEdit || onDelete) && (
          <div className="flex space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            {onEdit && (
              <button
                onClick={onEdit}
                className="flex-1 bg-blue-800 hover:bg-blue-900 text-white px-4 py-2 rounded-lg flex items-center justify-center space-x-2 transition"
              >
                <Edit className="w-4 h-4" />
                <span>Edit</span>
              </button>
            )}
            {onDelete && (
              <button
                onClick={onDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center justify-center space-x-2 transition"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
