/**
 * SYNTHETIC FAMILY DATA GENERATOR
 * 
 * REQUIREMENT 16: Use synthetic family data for public demonstrations
 * 
 * Generates realistic but completely fictional family trees for:
 * - Public demonstrations
 * - Development environments
 * - Testing
 * - Documentation screenshots
 * 
 * NEVER use real family data in public repositories or demos
 */

import { faker } from '@faker-js/faker';

export interface SyntheticIndividual {
  id: string;
  given_names: string;
  surname: string;
  full_name: string;
  gender: 'male' | 'female';
  date_of_birth_min: string;
  date_of_birth_max: string;
  date_of_death_min?: string;
  date_of_death_max?: string;
  is_living: boolean;
  birth_place_text: string;
  death_place_text?: string;
  occupation?: string;
  biography?: string;
  visibility: 'public' | 'private';
  is_claimed: boolean;
  generation: number;
}

export interface SyntheticRelationship {
  from_individual_id: string;
  to_individual_id: string;
  relationship_type: 'parent' | 'spouse' | 'sibling';
  status: 'verified' | 'proposed';
}

export interface SyntheticFamilyTree {
  individuals: SyntheticIndividual[];
  relationships: SyntheticRelationship[];
  metadata: {
    generated_at: string;
    generator_version: string;
    purpose: string;
    warning: string;
  };
}

/**
 * Generate a complete synthetic family tree
 */
export class SyntheticFamilyGenerator {
  private individuals: Map<string, SyntheticIndividual> = new Map();
  private relationships: SyntheticRelationship[] = [];
  private currentGeneration: number = 0;
  private surnames: string[] = [];

  constructor(
    private config: {
      numGenerations?: number;
      avgChildrenPerCouple?: number;
      marriageRate?: number;
      currentYear?: number;
      startingSurnames?: string[];
      culturalContext?: 'western' | 'south-asian' | 'east-asian' | 'mixed';
    } = {}
  ) {
    this.config = {
      numGenerations: config.numGenerations || 5,
      avgChildrenPerCouple: config.avgChildrenPerCouple || 3,
      marriageRate: config.marriageRate || 0.8,
      currentYear: config.currentYear || new Date().getFullYear(),
      startingSurnames: config.startingSurnames || this.generateSurnames(3),
      culturalContext: config.culturalContext || 'mixed'
    };
  }

  /**
   * Generate complete family tree
   */
  generate(): SyntheticFamilyTree {
    // Reset state
    this.individuals.clear();
    this.relationships = [];
    this.currentGeneration = 0;

    // Generate founding generation (oldest ancestors)
    const founders = this.generateFoundingGeneration();

    // Generate descendants through multiple generations
    for (let gen = 1; gen < (this.config.numGenerations || 5); gen++) {
      this.currentGeneration = gen;
      this.generateNextGeneration();
    }

    return {
      individuals: Array.from(this.individuals.values()),
      relationships: this.relationships,
      metadata: {
        generated_at: new Date().toISOString(),
        generator_version: '1.0.0',
        purpose: 'Development and testing only',
        warning: 'THIS IS SYNTHETIC DATA - Not real people. Generated for demonstration purposes.'
      }
    };
  }

  /**
   * Generate founding generation (great-great-grandparents)
   */
  private generateFoundingGeneration(): SyntheticIndividual[] {
    const founders: SyntheticIndividual[] = [];
    const numCouples = 2; // Start with 2 couples

    for (let i = 0; i < numCouples; i++) {
      const husband = this.generateIndividual({
        gender: 'male',
        generation: 0,
        birthYearRange: [this.config.currentYear! - 150, this.config.currentYear! - 120],
        surname: this.config.startingSurnames![i],
        isLiving: false
      });

      const wife = this.generateIndividual({
        gender: 'female',
        generation: 0,
        birthYearRange: [this.config.currentYear! - 148, this.config.currentYear! - 118],
        maidenName: this.generateSurnames(1)[0],
        surname: husband.surname, // Takes husband's surname (can be culturally adjusted)
        isLiving: false
      });

      founders.push(husband, wife);
      this.individuals.set(husband.id, husband);
      this.individuals.set(wife.id, wife);

      // Create marriage relationship
      this.addSpouseRelationship(husband.id, wife.id);

      // Generate children for this couple
      const numChildren = this.randomInt(2, 4);
      for (let j = 0; j < numChildren; j++) {
        const child = this.generateChild(husband, wife);
        this.individuals.set(child.id, child);
        this.addParentRelationship(husband.id, child.id);
        this.addParentRelationship(wife.id, child.id);
      }
    }

    return founders;
  }

  /**
   * Generate next generation
   */
  private generateNextGeneration(): void {
    const previousGen = Array.from(this.individuals.values())
      .filter(ind => ind.generation === this.currentGeneration - 1)
      .filter(ind => ind.is_living || this.randomBool(0.9)); // Most have children

    // Pair up individuals from previous generation
    const males = previousGen.filter(ind => ind.gender === 'male');
    const females = previousGen.filter(ind => ind.gender === 'female');

    for (const male of males) {
      if (this.randomBool(this.config.marriageRate!)) {
        // Find spouse (random female, could be from same generation or external)
        let spouse: SyntheticIndividual;
        
        if (females.length > 0 && this.randomBool(0.7)) {
          // Marry someone from same generation
          const spouseIndex = this.randomInt(0, females.length - 1);
          spouse = females.splice(spouseIndex, 1)[0];
        } else {
          // Marry someone external (brings new surname into family)
          spouse = this.generateIndividual({
            gender: 'female',
            generation: this.currentGeneration - 1,
            birthYearRange: this.getBirthYearRange(this.currentGeneration - 1),
            maidenName: this.generateSurnames(1)[0],
            surname: male.surname,
            isLiving: this.isGenerationLiving(this.currentGeneration - 1)
          });
          this.individuals.set(spouse.id, spouse);
        }

        // Create marriage
        this.addSpouseRelationship(male.id, spouse.id);

        // Generate children
        const numChildren = this.randomInt(1, this.config.avgChildrenPerCouple! + 2);
        for (let i = 0; i < numChildren; i++) {
          const child = this.generateChild(male, spouse);
          this.individuals.set(child.id, child);
          this.addParentRelationship(male.id, child.id);
          this.addParentRelationship(spouse.id, child.id);

          // Add sibling relationships
          const siblings = Array.from(this.individuals.values())
            .filter(ind => 
              ind.generation === this.currentGeneration &&
              this.hasParent(ind.id, male.id)
            );
          
          for (const sibling of siblings) {
            if (sibling.id !== child.id) {
              this.addSiblingRelationship(child.id, sibling.id);
            }
          }
        }
      }
    }
  }

  /**
   * Generate individual person
   */
  private generateIndividual(params: {
    gender: 'male' | 'female';
    generation: number;
    birthYearRange: [number, number];
    surname: string;
    maidenName?: string;
    isLiving: boolean;
  }): SyntheticIndividual {
    const birthYear = this.randomInt(params.birthYearRange[0], params.birthYearRange[1]);
    const birthDate = this.randomDate(birthYear);
    
    const isLiving = params.isLiving;
    let deathDate: string | undefined;
    
    if (!isLiving) {
      // Generate death date (lived 50-95 years)
      const lifespan = this.randomInt(50, 95);
      const deathYear = birthYear + lifespan;
      deathDate = this.randomDate(deathYear);
    }

    const givenName = this.generateGivenName(params.gender);
    const id = `SYN-${faker.string.uuid()}`;

    return {
      id,
      given_names: givenName,
      surname: params.surname,
      full_name: `${givenName} ${params.surname}`,
      gender: params.gender,
      date_of_birth_min: birthDate,
      date_of_birth_max: birthDate,
      date_of_death_min: deathDate,
      date_of_death_max: deathDate,
      is_living: isLiving,
      birth_place_text: this.generatePlace(),
      death_place_text: !isLiving ? this.generatePlace() : undefined,
      occupation: this.randomBool(0.7) ? this.generateOccupation() : undefined,
      biography: this.randomBool(0.3) ? this.generateBiography(givenName, params.surname) : undefined,
      visibility: isLiving ? 'private' : 'public',
      is_claimed: isLiving && this.randomBool(0.3), // 30% of living are claimed
      generation: params.generation
    };
  }

  /**
   * Generate child from parents
   */
  private generateChild(
    father: SyntheticIndividual,
    mother: SyntheticIndividual
  ): SyntheticIndividual {
    const parentBirthYear = parseInt(father.date_of_birth_min.split('-')[0]);
    const childBirthYear = parentBirthYear + this.randomInt(20, 40); // Parents 20-40 years older
    
    const gender = this.randomBool(0.5) ? 'male' : 'female';
    const isLiving = this.isGenerationLiving(this.currentGeneration);

    return this.generateIndividual({
      gender,
      generation: this.currentGeneration,
      birthYearRange: [childBirthYear, childBirthYear],
      surname: father.surname, // Patrilineal (can be adjusted)
      isLiving
    });
  }

  /**
   * Add spouse relationship (bidirectional)
   */
  private addSpouseRelationship(id1: string, id2: string): void {
    this.relationships.push({
      from_individual_id: id1,
      to_individual_id: id2,
      relationship_type: 'spouse',
      status: 'verified'
    });
    this.relationships.push({
      from_individual_id: id2,
      to_individual_id: id1,
      relationship_type: 'spouse',
      status: 'verified'
    });
  }

  /**
   * Add parent relationship (directional)
   */
  private addParentRelationship(parentId: string, childId: string): void {
    this.relationships.push({
      from_individual_id: parentId,
      to_individual_id: childId,
      relationship_type: 'parent',
      status: 'verified'
    });
  }

  /**
   * Add sibling relationship (bidirectional)
   */
  private addSiblingRelationship(id1: string, id2: string): void {
    // Check if relationship already exists
    const exists = this.relationships.some(rel =>
      (rel.from_individual_id === id1 && rel.to_individual_id === id2) ||
      (rel.from_individual_id === id2 && rel.to_individual_id === id1)
    );

    if (!exists) {
      this.relationships.push({
        from_individual_id: id1,
        to_individual_id: id2,
        relationship_type: 'sibling',
        status: 'verified'
      });
      this.relationships.push({
        from_individual_id: id2,
        to_individual_id: id1,
        relationship_type: 'sibling',
        status: 'verified'
      });
    }
  }

  /**
   * Check if individual has specific parent
   */
  private hasParent(individualId: string, parentId: string): boolean {
    return this.relationships.some(rel =>
      rel.from_individual_id === parentId &&
      rel.to_individual_id === individualId &&
      rel.relationship_type === 'parent'
    );
  }

  /**
   * Determine if generation is living
   */
  private isGenerationLiving(generation: number): boolean {
    // Last 2 generations are mostly living
    return generation >= (this.config.numGenerations! - 2);
  }

  /**
   * Get birth year range for generation
   */
  private getBirthYearRange(generation: number): [number, number] {
    const generationSpan = 25; // Years per generation
    const baseYear = this.config.currentYear! - ((this.config.numGenerations! - generation) * generationSpan);
    return [baseYear - 5, baseYear + 5];
  }

  /**
   * Generate culturally appropriate given name
   */
  private generateGivenName(gender: 'male' | 'female'): string {
    const context = this.config.culturalContext;
    
    if (context === 'south-asian') {
      // South Asian names
      const maleNames = ['Ahmed', 'Ali', 'Hassan', 'Omar', 'Junaid', 'Tariq', 'Yusuf', 'Ibrahim'];
      const femaleNames = ['Yasmin', 'Aisha', 'Zainab', 'Maryam', 'Khadija', 'Sara', 'Amina', 'Hafsa'];
      return gender === 'male' 
        ? maleNames[this.randomInt(0, maleNames.length - 1)]
        : femaleNames[this.randomInt(0, femaleNames.length - 1)];
    }
    
    return gender === 'male' ? faker.person.firstName('male') : faker.person.firstName('female');
  }

  /**
   * Generate culturally appropriate surnames
   */
  private generateSurnames(count: number): string[] {
    const context = this.config.culturalContext;
    
    if (context === 'south-asian') {
      const surnames = ['Khan', 'Ahmed', 'Ali', 'Hassan', 'Shah', 'Malik', 'Sheikh', 'Hussain', 'Raza', 'Abbas'];
      return this.shuffle(surnames).slice(0, count);
    }
    
    return Array.from({ length: count }, () => faker.person.lastName());
  }

  /**
   * Generate place name
   */
  private generatePlace(): string {
    return `${faker.location.city()}, ${faker.location.country()}`;
  }

  /**
   * Generate occupation
   */
  private generateOccupation(): string {
    const occupations = [
      'Teacher', 'Engineer', 'Doctor', 'Lawyer', 'Farmer', 'Merchant',
      'Carpenter', 'Blacksmith', 'Tailor', 'Baker', 'Soldier', 'Clerk',
      'Accountant', 'Manager', 'Shopkeeper', 'Physician', 'Nurse', 'Professor'
    ];
    return occupations[this.randomInt(0, occupations.length - 1)];
  }

  /**
   * Generate biography
   */
  private generateBiography(givenName: string, surname: string): string {
    return faker.lorem.sentences(2);
  }

  /**
   * Generate random date in given year
   */
  private randomDate(year: number): string {
    const month = this.randomInt(1, 12).toString().padStart(2, '0');
    const day = this.randomInt(1, 28).toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Random integer between min and max (inclusive)
   */
  private randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Random boolean with given probability
   */
  private randomBool(probability: number = 0.5): boolean {
    return Math.random() < probability;
  }

  /**
   * Shuffle array
   */
  private shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

/**
 * Quick generate for demos
 */
export function generateSyntheticFamilyTree(
  numGenerations: number = 5,
  culturalContext: 'western' | 'south-asian' | 'east-asian' | 'mixed' = 'mixed'
): SyntheticFamilyTree {
  const generator = new SyntheticFamilyGenerator({
    numGenerations,
    culturalContext,
    avgChildrenPerCouple: 3,
    marriageRate: 0.8
  });
  
  return generator.generate();
}

/**
 * Export synthetic data for use in development
 */
export function exportSyntheticDataAsJSON(): string {
  const tree = generateSyntheticFamilyTree();
  
  return JSON.stringify({
    ...tree,
    _warning: 'THIS IS SYNTHETIC DATA - Generated for development/testing purposes only. Not real people.',
    _generated_at: new Date().toISOString()
  }, null, 2);
}

/**
 * Generate and save synthetic data file
 */
export async function saveSyntheticDataFile(filepath: string): Promise<void> {
  const data = exportSyntheticDataAsJSON();
  
  if (typeof window === 'undefined') {
    // Node.js environment
    const fs = await import('fs/promises');
    await fs.writeFile(filepath, data, 'utf-8');
  } else {
    // Browser environment - download file
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filepath.split('/').pop() || 'synthetic-family-data.json';
    a.click();
    URL.revokeObjectURL(url);
  }
}
