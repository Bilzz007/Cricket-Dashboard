import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
} from 'react-native';
import { Individual } from '../types/types';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

export default function DashboardScreen() {
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const [individuals, setIndividuals] = useState<Individual[]>([]);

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
  }, []);

  const stats = {
    total: individuals.length,
    living: individuals.filter(i => i.status === 'living').length,
    deceased: individuals.filter(i => i.status === 'deceased').length,
    generations: Math.max(...individuals.map(i => i.generation || 0)),
    marriages: familyData.relationships.filter(r => r.type === 'marriage').length,
    branches: ['Mirza', 'Qureshi', 'Rania', 'Sana'],
  };

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.text }]}>Family Dashboard</Text>
      
      {/* Main Stats */}
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { backgroundColor: '#3b82f6' }]}>
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total Members</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#10b981' }]}>
          <Text style={styles.statValue}>{stats.living}</Text>
          <Text style={styles.statLabel}>Living</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#8b5cf6' }]}>
          <Text style={styles.statValue}>{stats.generations}</Text>
          <Text style={styles.statLabel}>Generations</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: '#ec4899' }]}>
          <Text style={styles.statValue}>{stats.marriages}</Text>
          <Text style={styles.statLabel}>Marriages</Text>
        </View>
      </View>

      {/* Status Breakdown */}
      <View style={[styles.section, { backgroundColor: colors.card }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Status Breakdown
        </Text>
        <View style={styles.progressItem}>
          <View style={styles.progressHeader}>
            <Text style={{ color: colors.text }}>Living</Text>
            <Text style={{ color: '#10b981', fontWeight: 'bold' }}>
              {stats.living}
            </Text>
          </View>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: '#10b981',
                  width: `${(stats.living / stats.total) * 100}%`,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.progressItem}>
          <View style={styles.progressHeader}>
            <Text style={{ color: colors.text }}>Deceased</Text>
            <Text style={{ color: '#6b7280', fontWeight: 'bold' }}>
              {stats.deceased}
            </Text>
          </View>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: '#6b7280',
                  width: `${(stats.deceased / stats.total) * 100}%`,
                },
              ]}
            />
          </View>
        </View>
      </View>

      {/* Family Branches */}
      <View style={[styles.section, { backgroundColor: colors.card }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Family Branches
        </Text>
        {stats.branches.map(branch => {
          const count = individuals.filter(i => i.branch === branch).length;
          return (
            <View key={branch} style={styles.branchRow}>
              <Text style={[styles.branchName, { color: colors.text }]}>
                {branch}
              </Text>
              <View style={[styles.branchBadge, { backgroundColor: colors.secondary }]}>
                <Text style={styles.branchCount}>{count}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Generation Distribution */}
      <View style={[styles.section, { backgroundColor: colors.card }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Generation Distribution
        </Text>
        {Array.from({ length: stats.generations }, (_, i) => i + 1).map(gen => {
          const count = individuals.filter(i => i.generation === gen).length;
          if (count === 0) return null;
          return (
            <View key={gen} style={styles.progressItem}>
              <View style={styles.progressHeader}>
                <Text style={{ color: colors.text }}>Generation {gen}</Text>
                <Text style={{ color: colors.secondary, fontWeight: 'bold' }}>
                  {count}
                </Text>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: colors.secondary,
                      width: `${(count / stats.total) * 100}%`,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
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
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#ffffff',
    opacity: 0.9,
  },
  section: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  progressItem: {
    marginBottom: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  branchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  branchName: {
    fontSize: 16,
    fontWeight: '600',
  },
  branchBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  branchCount: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
