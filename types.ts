
export interface UserProfile {
  name: string;
  age: number;
  gender: 'male' | 'female';
  weight: number; // Stored in kg
  weightUnit: 'kg' | 'lbs';
  height: number; // cm
  bodyFatPercentage?: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goal: 'weight_loss' | 'muscle_gain' | 'maintenance' | 'endurance';
  workoutEnvironment: 'anywhere' | 'gym';
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  goalWeight?: number;
  goalBodyFat?: number;
  goalMaxLift?: number; // Strength goal
  goalSleep?: number;
  daysPerWeek: number;
  trainingDays: number[]; // 0 for Sunday, 1 for Monday, etc.
  targetBodyParts: string[];
  stepGoal: number;
  waterGoal: number; // in ml
  theme: 'light' | 'dark';
  avatarUrl?: string;
}

export interface FoodEntry {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  timestamp: number;
  source: 'text' | 'image' | 'barcode';
}

export interface MetricEntry {
  date: string; // YYYY-MM-DD
  steps: number;
  sleep: number;
  water: number; // in ml
}

export interface SavedFood {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: number; // seconds
  category: 'push' | 'pull' | 'legs' | 'core' | 'back' | 'shoulders' | 'arms' | 'other';
  description?: string;
  rationale?: string;
  imageUrl?: string;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  type: string; // e.g., "Push", "Pull", "Legs", "Rest"
  exercises: Exercise[];
  date: string;
  dayIndex: number; // 0 (Sun) to 6 (Sat)
  completed: boolean;
  isRestDay: boolean;
  caloriesBurned: number; // Estimated Active Kcal
  environment: 'anywhere' | 'gym';
}

export interface AppState {
  profile: UserProfile;
  foodLogs: FoodEntry[];
  savedFoods: SavedFood[];
  workouts: WorkoutPlan[];
  metrics: MetricEntry[];
  sleepHours: number;
  recoveryScore: number; // 0-100
  dailySteps: number;
  dailyWaterIntake: number; // in ml
}

export type View = 'home' | 'nutrition' | 'workout' | 'coach' | 'profile' | 'history';
