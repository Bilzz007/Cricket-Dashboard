import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  useColorScheme,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Individual, Relationship } from '../types/types';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

const { width, height } = Dimensions.get('window');

export default function TreeScreen() {
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'generations'>('generations');

  useEffect(() => {
    // Load data
    const inds: Individual[] = familyData.individuals.map((ind: any) => ({
      id: ind.id,
      fullName: ind.fullName,
      nickname: ind.nickname,
      gender: ind.gender as any,
      dateOfBirth: ind.dateOfBirth,
      dateOfDeath: ind.dateOfDeath,
      status: ind.isDeceased ? 'deceased' : 'living',
      birthplace: ind.birthplace,
      currentResidence: ind.currentResidence,
      occupation: ind.occupation,
      biography: ind.biography,
      generation: ind.generation,
      branch: ind.branch,
      photoUrl: ind.photoUrl,
      confirmed: ind.confirmed,
    }));

    const rels: Relationship[] = familyData.relationships.map((rel: any) => ({
      id: rel.id,
      type: rel.type as any,
      person1Id: rel.person1Id,
      person2Id: rel.person2Id,
      parentId: rel.parentId,
      childId: rel.childId,
      startDate: rel.startDate,
      endDate: rel.endDate,
      notes: rel.notes,
      confirmed: rel.confirmed,
    }));

    setIndividuals(inds);
    setRelationships(rels);
  }, []);

  const getGenerationMembers = (gen: number) => {
    return individuals.filter(i => i.generation === gen);
  };

  const PersonCard = ({ person }: { person: Individual }) => (
    <TouchableOpacity
      style={[
        styles.personCard,
        {
          backgroundColor: colors.card,
          borderColor: person.status === 'deceased' ? colors.textSecondary : colors.secondary,
        },
      ]}
      onPress={() => navigation.navigate('Profile' as never, { personId: person.id } as never)}
    >
      <View style={[
        styles.personAvatar,
        { backgroundColor: person.gender === 'male' ? '#3b82f6' : '#ec4899' }
      ]}>
        <Text style={styles.personInitial}>
          {person.fullName.charAt(0)}
        </Text>
      </View>
      <View style={styles.personInfo}>
        <Text 
          style={[styles.personName, { color: colors.text }]}
          numberOfLines={2}
        >
          {person.fullName}
        </Text>
        {person.nickname && (
          <Text style={[styles.personNickname, { color: colors.textSecondary }]}>
            "{person.nickname}"
          </Text>
        )}
        {person.dateOfBirth && (
          <Text style={[styles.personDate, { color: colors.textSecondary }]}>
            b. {new Date(person.dateOfBirth).getFullYear()}
          </Text>
        )}
        {person.status === 'deceased' && person.dateOfDeath && (
          <Text style={[styles.personDate, { color: colors.textSecondary }]}>
            d. {new Date(person.dateOfDeath).getFullYear()}
          </Text>
        )}
      </View>
      {person.status === 'deceased' && (
        <View style={[styles.statusBadge, { backgroundColor: '#6b7280' }]}>
          <Text style={styles.statusText}>✝</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const maxGeneration = Math.max(...individuals.map(i => i.generation || 0));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* View Mode Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'generations' && { backgroundColor: colors.primary },
            { borderColor: colors.border }
          ]}
          onPress={() => setViewMode('generations')}
        >
          <Text
            style={[
              styles.toggleText,
              { color: viewMode === 'generations' ? '#ffffff' : colors.text }
            ]}
          >
            By Generation
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'list' && { backgroundColor: colors.primary },
            { borderColor: colors.border }
          ]}
          onPress={() => setViewMode('list')}
        >
          <Text
            style={[
              styles.toggleText,
              { color: viewMode === 'list' ? '#ffffff' : colors.text }
            ]}
          >
            All Members
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView}>
        {viewMode === 'generations' ? (
          // Generation View
          <>
            {Array.from({ length: maxGeneration }, (_, i) => i + 1).map(gen => {
              const members = getGenerationMembers(gen);
              if (members.length === 0) return null;
              return (
                <View key={gen} style={styles.generationSection}>
                  <Text style={[styles.generationTitle, { color: colors.text }]}>
                    Generation {gen}
                  </Text>
                  <Text style={[styles.generationSubtitle, { color: colors.textSecondary }]}>
                    {members.length} member{members.length !== 1 ? 's' : ''}
                  </Text>
                  <View style={styles.personsGrid}>
                    {members.map(person => (
                      <PersonCard key={person.id} person={person} />
                    ))}
                  </View>
                </View>
              );
            })}
          </>
        ) : (
          // List View
          <View style={styles.personsGrid}>
            {individuals.map(person => (
              <PersonCard key={person.id} person={person} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toggleContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  toggleButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  generationSection: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  generationTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  generationSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  personsGrid: {
    gap: 12,
  },
  personCard: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  personAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personInitial: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  personNickname: {
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 2,
  },
  personDate: {
    fontSize: 11,
  },
  statusBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    color: '#ffffff',
    fontSize: 14,
  },
});
