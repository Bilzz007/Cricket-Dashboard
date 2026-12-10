import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Individual, Relationship } from '../types/types';
import { RelationshipCalculator } from '../lib/relationship-calculator';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

export default function ProfileScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const { personId } = route.params as { personId: string };

  const [person, setPerson] = useState<Individual | null>(null);
  const [relationships, setRelationships] = useState<{
    parents: Individual[];
    siblings: Individual[];
    spouses: Individual[];
    children: Individual[];
  }>({ parents: [], siblings: [], spouses: [], children: [] });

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

    const selectedPerson = inds.find(i => i.id === personId);
    setPerson(selectedPerson || null);

    if (selectedPerson) {
      const calculator = new RelationshipCalculator(inds, rels);
      setRelationships({
        parents: calculator.getParents(personId),
        siblings: calculator.getSiblings(personId),
        spouses: calculator.getSpouses(personId),
        children: calculator.getChildren(personId),
      });
    }
  }, [personId]);

  if (!person) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Person not found</Text>
      </View>
    );
  }

  const formatDate = (date?: string) => {
    if (!date) return 'Unknown';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const calculateAge = () => {
    if (!person.dateOfBirth) return null;
    const birth = new Date(person.dateOfBirth);
    const end = person.dateOfDeath ? new Date(person.dateOfDeath) : new Date();
    return end.getFullYear() - birth.getFullYear();
  };

  const RelationshipSection = ({ title, people }: { title: string; people: Individual[] }) => {
    if (people.length === 0) return null;
    return (
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {people.map(p => (
          <TouchableOpacity
            key={p.id}
            style={[styles.relationCard, { backgroundColor: colors.card }]}
            onPress={() => navigation.navigate('Profile' as never, { personId: p.id } as never)}
          >
            <View style={[
              styles.relationAvatar,
              { backgroundColor: p.gender === 'male' ? '#3b82f6' : '#ec4899' }
            ]}>
              <Text style={styles.relationInitial}>{p.fullName.charAt(0)}</Text>
            </View>
            <Text style={[styles.relationName, { color: colors.text }]}>{p.fullName}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const age = calculateAge();

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <View style={styles.avatarLarge}>
          <Text style={styles.avatarText}>{person.fullName.charAt(0)}</Text>
        </View>
        <Text style={styles.headerName}>{person.fullName}</Text>
        {person.nickname && (
          <Text style={styles.headerNickname}>"{person.nickname}"</Text>
        )}
        <View style={styles.badges}>
          <View style={[
            styles.badge,
            { backgroundColor: person.status === 'living' ? '#10b981' : '#6b7280' }
          ]}>
            <Text style={styles.badgeText}>
              {person.status.toUpperCase()}
            </Text>
          </View>
          {person.generation && (
            <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
              <Text style={styles.badgeText}>Gen {person.generation}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Basic Info */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Basic Information
        </Text>
        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
              Date of Birth
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {formatDate(person.dateOfBirth)}
            </Text>
          </View>
          {person.status === 'deceased' && (
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Date of Death
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {formatDate(person.dateOfDeath)}
              </Text>
            </View>
          )}
          {age !== null && (
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                {person.status === 'deceased' ? 'Age at Death' : 'Current Age'}
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {age} years
              </Text>
            </View>
          )}
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
              Gender
            </Text>
            <Text style={[styles.infoValue, { color: colors.text }]}>
              {person.gender}
            </Text>
          </View>
          {person.branch && (
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Family Branch
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {person.branch}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Location */}
      {(person.birthplace || person.currentResidence) && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Location</Text>
          {person.birthplace && (
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Birthplace
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {person.birthplace}
              </Text>
            </View>
          )}
          {person.currentResidence && (
            <View style={styles.infoItem}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Current Residence
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {person.currentResidence}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Occupation */}
      {person.occupation && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Occupation</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>
            {person.occupation}
          </Text>
        </View>
      )}

      {/* Biography */}
      {person.biography && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Biography</Text>
          <Text style={[styles.bioText, { color: colors.text }]}>
            {person.biography}
          </Text>
        </View>
      )}

      {/* Relationships */}
      <RelationshipSection title="Parents" people={relationships.parents} />
      <RelationshipSection title="Spouses" people={relationships.spouses} />
      <RelationshipSection title="Siblings" people={relationships.siblings} />
      <RelationshipSection title="Children" people={relationships.children} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 24,
  },
  header: {
    padding: 24,
    alignItems: 'center',
  },
  avatarLarge: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#d4af37',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  headerName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  headerNickname: {
    fontSize: 16,
    color: '#fffef0',
    fontStyle: 'italic',
    marginBottom: 12,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  infoGrid: {
    gap: 12,
  },
  infoItem: {
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
  },
  bioText: {
    fontSize: 14,
    lineHeight: 22,
  },
  relationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    gap: 12,
  },
  relationAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  relationInitial: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  relationName: {
    fontSize: 16,
    fontWeight: '600',
  },
});
