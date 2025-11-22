
export enum Gender {
  MALE = 'Masculino',
  FEMALE = 'Feminino'
}

export enum Goal {
  LOSE_WEIGHT = 'Perder Peso',
  GAIN_MUSCLE = 'Ganhar Massa',
  MAINTAIN = 'Manter Peso',
  DEFINE = 'Definir Musculatura'
}

export type CardioType = 'running' | 'walking' | 'cycling' | 'football' | 'beachtennis' | 'swimming' | 'crossfit' | 'tennis' | 'yoga' | 'other';

export interface CardioSession {
  id: string;
  date: string;
  type: CardioType;
  distanceKm?: number;
  durationMinutes: number;
  caloriesBurned: number;
  pace?: string; // min/km
  avgSpeed?: number; // km/h
}

export interface WorkoutSession {
  id: string;
  date: string;
  type: string; // "Treino A", "Corrida", "Manual"
  durationMinutes: number;
  caloriesBurned: number;
  details?: string; // For share summaries
}

export interface WeightPoint {
  date: string;
  weight: number;
}

// --- NEW BIOIMPEDANCE TYPES ---

export interface BioMetric {
  value: number;
  unit: string;
  evaluation: 'low' | 'normal' | 'high' | 'very_high';
  ideal_min?: number;
  ideal_max?: number;
}

export interface BioData {
  score: number; // 0-100
  bodyType: string; // e.g., "Muscular", "Standard", "Obese", "Hidden Obesity"
  
  // Main Composition
  weight: BioMetric;
  bmi: BioMetric;
  bodyFat: BioMetric; // %
  muscleMass: BioMetric; // kg or %
  
  // Detailed Analysis
  visceralFat: number; // Level 1-20
  boneMass: number; // kg
  bodyWater: number; // %
  protein: number; // %
  bmr: number; // kcal
  metabolicAge: number; // years
  subcutaneousFat: number; // %
  
  // Textual
  analysis: string;
  recommendation: string;
}

export interface BodyScan {
  id: string;
  date: string;
  images: {
    front?: string;
    side?: string;
    back?: string;
  };
  bioData?: BioData; // New detailed structure
}

export interface UserProfile {
  name: string;
  age: number;
  height: number; // cm
  weight: number; // kg
  gender: Gender;
  goal: Goal;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  bmr: number; // Taxa Metabólica Basal
  tdee: number; // Gasto Energético Total Diário
  
  avatar?: string; // Foto de perfil em Base64
  isPremium: boolean;
  
  // Gamificação & Histórico
  xp: number;
  level: number;
  badges: string[];
  weightHistory: WeightPoint[];
  workoutHistory: WorkoutSession[];
  scanHistory: BodyScan[];
  
  // Cache latest bio data for easy access
  latestBio?: BioData;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  tip: string;
  completed?: boolean;
}

export interface WorkoutDay {
  id: string; // "A", "B", "C"
  focus: string; // "Peito e Tríceps"
  caloriesEstimate: number;
  exercises: Exercise[];
}

export interface WorkoutPlan {
  name: string; // "ABC Hipertrofia"
  location: 'gym' | 'home';
  days: WorkoutDay[];
}

export interface DailyLog {
  date: string;
  caloriesIn: number;
  caloriesOut: number;
  protein: number;
  carbs: number;
  fats: number;
  steps: number;
  cardioDistance: number; // km
  workoutCompleted: boolean;
  meals: Meal[];
}

export interface Meal {
  id: string;
  slotId: string; // Links to DietSlot (e.g., 'breakfast')
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  image?: string;
  timestamp: number;
}

// --- DIET TYPES ---

export interface DietPreferences {
  mealsPerDay: number;
  allergies: string;
  budget: 'low' | 'medium' | 'high'; // Baixo, Médio, Alto
  cookingTime: 'fast' | 'elaborate'; // Rápido vs Elaborado
  preferredTimes: string; // ex: "08:00, 12:00, 19:00"
}

export interface DietMealSlot {
  id: string; // "breakfast", "lunch", "snack1", "dinner"
  name: string; // "Café da Manhã"
  time: string; // "08:00"
  targetCalories: number;
  suggestions: string[]; // Food examples
}

export interface DietPlan {
  totalCalories: number;
  macros: { p: number, c: number, f: number };
  slots: DietMealSlot[];
  analysis: string; // Explanation of the strategy
}

export enum Tab {
  DASHBOARD = 'Início',
  PROFILE = 'Perfil',
  WORKOUT = 'Treino',
  CARDIO = 'Cardio',
  DIET = 'Dieta'
}