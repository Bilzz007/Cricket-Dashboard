import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Individual } from '../types/types';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

export default function SearchScreen() {
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredIndividuals, setFilteredIndividuals] = useState<Individual[]>([]);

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
    setIndividuals(inds);
    setFilteredIndividuals(inds);
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredIndividuals(individuals);
    } else {
      const filtered = individuals.filter(
        ind =>
          ind.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (ind.nickname && ind.nickname.toLowerCase().includes(searchQuery.toLowerCase()))
      );
      setFilteredIndividuals(filtered);
    }
  }, [searchQuery, individuals]);

  const renderPerson = ({ item }: { item: Individual }) => (
    <TouchableOpacity
      style={[styles.personCard, { backgroundColor: colors.card }]}
      onPress={() => navigation.navigate('Profile' as never, { personId: item.id } as never)}
    >
      <View
        style={[
          styles.avatar,
          { backgroundColor: item.gender === 'male' ? '#3b82f6' : '#ec4899' },
        ]}
      >
        <Text style={styles.avatarText}>{item.fullName.charAt(0)}</Text>
      </View>
      <View style={styles.personInfo}>
        <Text style={[styles.personName, { color: colors.text }]}>
          {item.fullName}
        </Text>
        {item.nickname && (
          <Text style={[styles.personNickname, { color: colors.textSecondary }]}>
            "{item.nickname}"
          </Text>
        )}
        <View style={styles.personMeta}>
          {item.dateOfBirth && (
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              b. {new Date(item.dateOfBirth).getFullYear()}
            </Text>
          )}
          {item.branch && (
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              • {item.branch}
            </Text>
          )}
          {item.generation && (
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              • Gen {item.generation}
            </Text>
          )}
        </View>
      </View>
      {item.status === 'deceased' && (
        <View style={[styles.statusBadge, { backgroundColor: '#6b7280' }]}>
          <Text style={styles.statusText}>✝</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.searchBar}>
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: colors.card,
              color: colors.text,
              borderColor: colors.border,
            },
          ]}
          placeholder="Search by name or nickname..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.results}>
        <Text style={[styles.resultsText, { color: colors.textSecondary }]}>
          {filteredIndividuals.length} result{filteredIndividuals.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <FlatList
        data={filteredIndividuals}
        renderItem={renderPerson}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBar: {
    padding: 16,
  },
  searchInput: {
    height: 50,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    borderWidth: 1,
  },
  results: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  resultsText: {
    fontSize: 14,
  },
  list: {
    padding: 16,
    gap: 12,
  },
  personCard: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    gap: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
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
    marginBottom: 4,
  },
  personMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  metaText: {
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
