import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  useColorScheme,
} from 'react-native';
import { Individual, Relationship } from '../types/types';
import { RelationshipCalculator } from '../lib/relationship-calculator';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

export default function RelationshipFinderScreen() {
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [person1, setPerson1] = useState<Individual | null>(null);
  const [person2, setPerson2] = useState<Individual | null>(null);
  const [search1, setSearch1] = useState('');
  const [search2, setSearch2] = useState('');
  const [showDropdown1, setShowDropdown1] = useState(false);
  const [showDropdown2, setShowDropdown2] = useState(false);
  const [relationshipPath, setRelationshipPath] = useState<any>(null);

  useEffect(() => {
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

  const filteredIndividuals1 = individuals.filter(
    ind =>
      ind.fullName.toLowerCase().includes(search1.toLowerCase()) ||
      (ind.nickname && ind.nickname.toLowerCase().includes(search1.toLowerCase()))
  );

  const filteredIndividuals2 = individuals.filter(
    ind =>
      ind.fullName.toLowerCase().includes(search2.toLowerCase()) ||
      (ind.nickname && ind.nickname.toLowerCase().includes(search2.toLowerCase()))
  );

  const handleFindRelationship = () => {
    if (!person1 || !person2) return;

    const calculator = new RelationshipCalculator(individuals, relationships);
    const path = calculator.getRelationship(person1.id, person2.id);
    setRelationshipPath(path);
  };

  const handleReset = () => {
    setPerson1(null);
    setPerson2(null);
    setSearch1('');
    setSearch2('');
    setRelationshipPath(null);
  };

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.text }]}>
        Relationship Finder
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Select two family members to discover how they are related.
      </Text>

      {/* Person 1 Selection */}
      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>First Person</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.text }]}
          placeholder="Search for a person..."
          placeholderTextColor={colors.textSecondary}
          value={person1?.fullName || search1}
          onChangeText={text => {
            setSearch1(text);
            setShowDropdown1(true);
            if (!text) setPerson1(null);
          }}
          onFocus={() => setShowDropdown1(true)}
        />
        
        {showDropdown1 && search1 && !person1 && (
          <View style={[styles.dropdown, { backgroundColor: colors.card }]}>
            {filteredIndividuals1.slice(0, 5).map(ind => (
              <TouchableOpacity
                key={ind.id}
                style={styles.dropdownItem}
                onPress={() => {
                  setPerson1(ind);
                  setSearch1('');
                  setShowDropdown1(false);
                }}
              >
                <Text style={[styles.dropdownText, { color: colors.text }]}>
                  {ind.fullName}
                </Text>
                {ind.dateOfBirth && (
                  <Text style={[styles.dropdownMeta, { color: colors.textSecondary }]}>
                    b. {new Date(ind.dateOfBirth).getFullYear()}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Person 2 Selection */}
      <View style={styles.section}>
        <Text style={[styles.label, { color: colors.text }]}>Second Person</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.text }]}
          placeholder="Search for a person..."
          placeholderTextColor={colors.textSecondary}
          value={person2?.fullName || search2}
          onChangeText={text => {
            setSearch2(text);
            setShowDropdown2(true);
            if (!text) setPerson2(null);
          }}
          onFocus={() => setShowDropdown2(true)}
        />
        
        {showDropdown2 && search2 && !person2 && (
          <View style={[styles.dropdown, { backgroundColor: colors.card }]}>
            {filteredIndividuals2.slice(0, 5).map(ind => (
              <TouchableOpacity
                key={ind.id}
                style={styles.dropdownItem}
                onPress={() => {
                  setPerson2(ind);
                  setSearch2('');
                  setShowDropdown2(false);
                }}
              >
                <Text style={[styles.dropdownText, { color: colors.text }]}>
                  {ind.fullName}
                </Text>
                {ind.dateOfBirth && (
                  <Text style={[styles.dropdownMeta, { color: colors.textSecondary }]}>
                    b. {new Date(ind.dateOfBirth).getFullYear()}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.buttons}>
        <TouchableOpacity
          style={[
            styles.button,
            styles.primaryButton,
            (!person1 || !person2) && styles.buttonDisabled,
          ]}
          onPress={handleFindRelationship}
          disabled={!person1 || !person2}
        >
          <Text style={styles.buttonText}>Find Relationship</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, styles.secondaryButton]}
          onPress={handleReset}
        >
          <Text style={styles.buttonText}>Reset</Text>
        </TouchableOpacity>
      </View>

      {/* Results */}
      {relationshipPath && (
        <View style={[styles.result, { backgroundColor: colors.card }]}>
          <Text style={[styles.resultTitle, { color: colors.text }]}>
            Relationship Found
          </Text>
          <View style={styles.relationshipBox}>
            <Text style={[styles.relationshipText, { color: colors.secondary }]}>
              {relationshipPath.description}
            </Text>
          </View>

          {relationshipPath.individuals && relationshipPath.individuals.length > 0 && (
            <View style={styles.pathSection}>
              <Text style={[styles.pathTitle, { color: colors.text }]}>Path:</Text>
              {relationshipPath.individuals.map((ind: Individual, idx: number) => (
                <View key={ind.id} style={styles.pathItem}>
                  <Text style={[styles.pathPersonName, { color: colors.text }]}>
                    {ind.fullName}
                  </Text>
                  {idx < relationshipPath.individuals.length - 1 && (
                    <Text style={[styles.pathArrow, { color: colors.secondary }]}>
                      ↓
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 24,
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  dropdown: {
    marginTop: 8,
    borderRadius: 12,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dropdownItem: {
    padding: 12,
    borderRadius: 8,
  },
  dropdownText: {
    fontSize: 16,
    fontWeight: '600',
  },
  dropdownMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  button: {
    flex: 1,
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#1a2b3f',
  },
  secondaryButton: {
    backgroundColor: '#6b7280',
  },
  buttonDisabled: {
    backgroundColor: '#9ca3af',
    opacity: 0.5,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  result: {
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  relationshipBox: {
    padding: 16,
    backgroundColor: '#1a2b3f',
    borderRadius: 8,
    marginBottom: 16,
  },
  relationshipText: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  pathSection: {
    marginTop: 16,
  },
  pathTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  pathItem: {
    marginBottom: 8,
  },
  pathPersonName: {
    fontSize: 15,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(212, 175, 55, 0.1)',
    borderRadius: 8,
  },
  pathArrow: {
    fontSize: 20,
    textAlign: 'center',
    marginVertical: 4,
  },
});
