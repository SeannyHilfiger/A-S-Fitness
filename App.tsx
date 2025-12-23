
import React, { useState, useEffect } from 'react';
import { View, UserProfile, AppState, FoodEntry, WorkoutPlan, SavedFood, MetricEntry, Exercise } from './types';
import Navigation from './components/Navigation';
import HomeView from './views/HomeView';
import WorkoutView from './views/WorkoutView';
import NutritionView from './views/NutritionView';
import CoachView from './views/CoachView';
import ProfileView from './views/ProfileView';
import HistoryView from './views/HistoryView';
import { generateWorkoutPlan } from './services/geminiService';

const DEFAULT_PROFILE: UserProfile = {
  name: 'Fitness Pro',
  age: 28,
  gender: 'male',
  weight: 75,
  weightUnit: 'kg',
  height: 180,
  bodyFatPercentage: 15,
  activityLevel: 'moderate',
  goal: 'muscle_gain',
  workoutEnvironment: 'gym',
  dailyCalorieTarget: 2500,
  dailyProteinTarget: 160,
  goalWeight: 72,
  goalBodyFat: 12,
  goalSleep: 8,
  goalMaxLift: 100,
  daysPerWeek: 4,
  trainingDays: [1, 2, 4, 5], // Mon, Tue, Thu, Fri
  targetBodyParts: ['Chest', 'Back', 'Legs'],
  stepGoal: 10000,
  waterGoal: 3000,
  theme: 'dark'
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('home');
  const [isUpdatingWorkouts, setIsUpdatingWorkouts] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('as_fitness_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!parsed.savedFoods) parsed.savedFoods = [];
      if (parsed.dailySteps === undefined) parsed.dailySteps = 4230;
      if (parsed.dailyWaterIntake === undefined) parsed.dailyWaterIntake = 0;
      if (parsed.profile) {
        if (!parsed.profile.stepGoal) parsed.profile.stepGoal = 10000;
        if (!parsed.profile.waterGoal) parsed.profile.waterGoal = 3000;
        if (!parsed.profile.weightUnit) parsed.profile.weightUnit = 'kg';
        if (!parsed.profile.gender) parsed.profile.gender = 'male';
        if (!parsed.profile.theme) parsed.profile.theme = 'dark';
        if (!parsed.profile.workoutEnvironment) parsed.profile.workoutEnvironment = 'gym';
      }
      if (!parsed.metrics) parsed.metrics = [];
      
      const lastReset = localStorage.getItem('as_fitness_last_reset');
      const today = new Date().toDateString();
      if (lastReset !== today) {
        parsed.dailyWaterIntake = 0;
        parsed.dailySteps = 0;
        localStorage.setItem('as_fitness_last_reset', today);
      }
      return parsed;
    }
    return {
      profile: DEFAULT_PROFILE,
      foodLogs: [],
      savedFoods: [],
      metrics: [],
      workouts: Array.from({ length: 7 }, (_, i) => ({
        id: Math.random().toString(36).substr(2, 9),
        title: [1, 2, 4, 5].includes(i) ? 'Full Body Blast' : 'Active Recovery',
        type: [1, 2, 4, 5].includes(i) ? 'Push' : 'Rest',
        isRestDay: ![1, 2, 4, 5].includes(i),
        caloriesBurned: [1, 2, 4, 5].includes(i) ? 350 : 0,
        exercises: [1, 2, 4, 5].includes(i) ? [
          { name: 'Pushups', sets: 3, reps: '15', rest: 60, category: 'push' },
          { name: 'Pullups', sets: 3, reps: '8', rest: 60, category: 'pull' },
        ] : [],
        date: new Date().toISOString(),
        dayIndex: i,
        completed: false,
        environment: 'gym'
      })),
      sleepHours: 7.5,
      recoveryScore: 88,
      dailySteps: 4230,
      dailyWaterIntake: 0,
    };
  });

  useEffect(() => {
    localStorage.setItem('as_fitness_state', JSON.stringify(state));
    if (state.profile.theme === 'light') {
      document.body.classList.add('theme-light');
    } else {
      document.body.classList.remove('theme-light');
    }
  }, [state]);

  const updateProfile = (profile: UserProfile) => {
    setState(prev => ({ ...prev, profile }));
  };

  const updateWater = (amount: number) => {
    setState(prev => {
      const newIntake = prev.dailyWaterIntake + amount;
      const todayStr = new Date().toISOString().split('T')[0];
      const newMetrics = [...prev.metrics];
      const existingMetricIndex = newMetrics.findIndex(m => m.date === todayStr);
      if (existingMetricIndex >= 0) {
        newMetrics[existingMetricIndex] = { ...newMetrics[existingMetricIndex], water: newIntake };
      } else {
        newMetrics.push({ date: todayStr, steps: prev.dailySteps, sleep: prev.sleepHours, water: newIntake });
      }
      return { ...prev, dailyWaterIntake: newIntake, metrics: newMetrics };
    });
  };

  const updateSleep = (hours: number, dateStr?: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const targetDate = dateStr || todayStr;
    setState(prev => {
      const newMetrics = [...prev.metrics];
      const existingMetricIndex = newMetrics.findIndex(m => m.date === targetDate);
      const updatedEntry = existingMetricIndex >= 0 
        ? { ...newMetrics[existingMetricIndex], sleep: hours }
        : { date: targetDate, steps: 0, sleep: hours, water: 0 };
      if (existingMetricIndex >= 0) {
        newMetrics[existingMetricIndex] = updatedEntry;
      } else {
        newMetrics.push(updatedEntry);
      }
      const isToday = targetDate === todayStr;
      return { ...prev, metrics: newMetrics, ...(isToday ? { sleepHours: hours } : {}) };
    });
  };

  const regenerateWorkouts = async () => {
    setIsUpdatingWorkouts(true);
    try {
      const newWeeklyPlan = await generateWorkoutPlan(state.profile);
      setState(prev => ({ ...prev, workouts: newWeeklyPlan }));
      setCurrentView('workout');
    } catch (error) {
      console.error("Failed to generate workout:", error);
    } finally {
      setIsUpdatingWorkouts(false);
    }
  };

  const syncHealthData = async () => {
    setIsSyncing(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    const randomSteps = Math.floor(Math.random() * 5000) + 5000;
    const randomSleep = (Math.random() * 3) + 6;
    const todayStr = new Date().toISOString().split('T')[0];
    setState(prev => {
      const existingMetricIndex = prev.metrics.findIndex(m => m.date === todayStr);
      const newMetrics = [...prev.metrics];
      const entry = { date: todayStr, steps: randomSteps, sleep: randomSleep, water: prev.dailyWaterIntake };
      if (existingMetricIndex >= 0) {
        newMetrics[existingMetricIndex] = entry;
      } else {
        newMetrics.push(entry);
      }
      return { ...prev, dailySteps: randomSteps, sleepHours: randomSleep, metrics: newMetrics };
    });
    setIsSyncing(false);
  };

  const addFood = (food: Omit<FoodEntry, 'id' | 'timestamp'>) => {
    const newEntry: FoodEntry = { ...food, id: Math.random().toString(36).substr(2, 9), timestamp: Date.now() };
    setState(prev => ({ ...prev, foodLogs: [newEntry, ...prev.foodLogs] }));
  };

  const saveFoodItem = (food: Omit<SavedFood, 'id'>) => {
    const newSaved: SavedFood = { ...food, id: Math.random().toString(36).substr(2, 9) };
    setState(prev => ({ ...prev, savedFoods: [newSaved, ...prev.savedFoods] }));
  };

  const removeSavedFood = (id: string) => {
    setState(prev => ({ ...prev, savedFoods: prev.savedFoods.filter(f => f.id !== id) }));
  };

  const toggleWorkoutCompletion = (id: string) => {
    setState(prev => ({
      ...prev,
      workouts: prev.workouts.map(w => w.id === id ? { ...w, completed: !w.completed } : w)
    }));
  };

  const handleLogRecovery = (workoutId: string, activityName: string, calories: number) => {
    setState(prev => ({
      ...prev,
      workouts: prev.workouts.map(w => w.id === workoutId ? { ...w, title: activityName, caloriesBurned: calories, completed: true } : w)
    }));
  };

  const updateWorkoutExercises = (workoutId: string, exercises: Exercise[]) => {
    setState(prev => ({
      ...prev,
      workouts: prev.workouts.map(w => w.id === workoutId ? { ...w, exercises } : w)
    }));
  };

  const updateWorkoutType = (workoutId: string, type: string) => {
    setState(prev => ({
      ...prev,
      workouts: prev.workouts.map(w => w.id === workoutId ? { ...w, type, title: `${type} Session` } : w)
    }));
  };

  const toggleDayStatus = (dayIndex: number) => {
    const isCurrentlyTraining = state.profile.trainingDays.includes(dayIndex);
    const nextTrainingDays = isCurrentlyTraining 
      ? state.profile.trainingDays.filter(d => d !== dayIndex)
      : [...state.profile.trainingDays, dayIndex].sort();
    setState(prev => ({
      ...prev,
      profile: { ...prev.profile, trainingDays: nextTrainingDays, daysPerWeek: nextTrainingDays.length },
      workouts: prev.workouts.map(w => {
        if (w.dayIndex === dayIndex) {
          return { ...w, isRestDay: isCurrentlyTraining, type: isCurrentlyTraining ? 'Rest' : 'Active', title: isCurrentlyTraining ? 'Active Recovery' : 'New Workout Day' };
        }
        return w;
      })
    }));
  };

  const updateWorkoutEnvironment = (env: 'anywhere' | 'gym') => {
    setState(prev => ({ ...prev, profile: { ...prev.profile, workoutEnvironment: env } }));
  };

  const renderView = () => {
    switch (currentView) {
      case 'home': return <HomeView state={state} setView={setCurrentView} onSync={syncHealthData} isSyncing={isSyncing} onAddWater={updateWater} />;
      case 'workout': return <WorkoutView state={state} onToggle={toggleWorkoutCompletion} onToggleDayStatus={toggleDayStatus} onUpdateExercises={updateWorkoutExercises} onUpdateType={updateWorkoutType} onUpdateEnvironment={updateWorkoutEnvironment} onRegenerate={regenerateWorkouts} onLogRecovery={handleLogRecovery} isUpdating={isUpdatingWorkouts} />;
      case 'nutrition': return <NutritionView foodLogs={state.foodLogs} savedFoods={state.savedFoods} onAddFood={addFood} onSaveFood={saveFoodItem} onUnsaveFood={removeSavedFood} />;
      case 'history': return <HistoryView state={state} onUpdateSleep={updateSleep} setView={setCurrentView} />;
      case 'coach': return <CoachView state={state} />;
      case 'profile': return <ProfileView profile={state.profile} onUpdate={updateProfile} onRegenerateWorkout={regenerateWorkouts} isUpdating={isUpdatingWorkouts} state={state} />;
      default: return <HomeView state={state} setView={setCurrentView} onSync={syncHealthData} isSyncing={isSyncing} onAddWater={updateWater} />;
    }
  };

  return (
    <div className="min-h-screen pb-24 md:pb-0 md:pl-20">
      <main className="max-w-4xl mx-auto px-4 py-8">{renderView()}</main>
      <Navigation currentView={currentView} setView={setCurrentView} />
    </div>
  );
};

export default App;
