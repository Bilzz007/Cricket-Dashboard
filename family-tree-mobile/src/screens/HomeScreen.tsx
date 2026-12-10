import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Individual } from '../types/types';
import { getColors } from '../utils/colors';
import familyData from '../data/family_tree_data.json';

export default function HomeScreen() {
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
  const colors = getColors(colorScheme === 'dark');
  const [individuals, setIndividuals] = useState<Individual[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    living: 0,
    deceased: 0,
    generations: 0,
  });

  useEffect(() => {
    // Load family data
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

    // Calculate stats
    const living = inds.filter(i => i.status === 'living').length;
    const deceased = inds.filter(i => i.status === 'deceased').length;
    const gens = Math.max(...inds.map(i => i.generation || 0));

    setStats({
      total: inds.length,
      living,
      deceased,
      generations: gens,
    });
  }, []);

  const StatCard = ({ title, value, subtitle, color }: any) => (
    <View style={[styles.statCard, { backgroundColor: colors.card }]}>
      <Text style={[styles.statTitle, { color: colors.textSecondary }]}>
        {title}
      </Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      {subtitle && (
        <Text style={[styles.statSubtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      )}
    </View>
  );

  const ActionButton = ({ title, icon, onPress, color }: any) => (
    <TouchableOpacity
      style={[styles.actionButton, { backgroundColor: color || colors.primary }]}
      onPress={onPress}
    >
      <Text style={styles.actionButtonText}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>
          Welcome to Our Family Tree
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Explore your family history and connections
        </Text>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <StatCard
          title="Total Members"
          value={stats.total}
          subtitle="Across all branches"
          color="#3b82f6"
        />
        <StatCard
          title="Living"
          value={stats.living}
          subtitle={`${Math.round((stats.living / stats.total) * 100)}% of total`}
          color="#10b981"
        />
        <StatCard
          title="Generations"
          value={stats.generations}
          subtitle="Family lineage"
          color="#8b5cf6"
        />
        <StatCard
          title="Deceased"
          value={stats.deceased}
          subtitle="In loving memory"
          color="#6b7280"
        />
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Quick Actions
        </Text>
        <View style={styles.actionsGrid}>
          <ActionButton
            title="View Family Tree"
            onPress={() => navigation.navigate('Tree' as never)}
            color="#1a2b3f"
          />
          <ActionButton
            title="Search Family"
            onPress={() => navigation.navigate('Search' as never)}
            color="#059669"
          />
          <ActionButton
            title="Find Relationship"
            onPress={() => navigation.navigate('RelationshipFinder' as never)}
            color="#d97706"
          />
          <ActionButton
            title="View Dashboard"
            onPress={() => navigation.navigate('Dashboard' as never)}
            color="#7c3aed"
          />
        </View>
      </View>

      {/* Recent Updates */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Family Branches
        </Text>
        {['Mirza', 'Qureshi', 'Rania', 'Sana'].map(branch => {
          const count = individuals.filter(i => i.branch === branch).length;
          return (
            <View 
              key={branch}
              style={[styles.branchCard, { backgroundColor: colors.card }]}
            >
              <Text style={[styles.branchName, { color: colors.text }]}>
                {branch}
              </Text>
              <Text style={[styles.branchCount, { color: colors.secondary }]}>
                {count} members
              </Text>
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
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statTitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statSubtitle: {
    fontSize: 12,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  actionsGrid: {
    gap: 12,
  },
  actionButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  branchCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  branchName: {
    fontSize: 16,
    fontWeight: '600',
  },
  branchCount: {
    fontSize: 14,
    fontWeight: '600',
  },
});
