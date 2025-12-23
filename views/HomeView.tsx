
import React, { useState, useEffect } from 'react';
import { AppState, View } from '../types';

interface HomeViewProps {
  state: AppState;
  setView: (view: View) => void;
  onSync?: () => void;
  isSyncing?: boolean;
  onAddWater: (amount: number) => void;
}

const HomeView: React.FC<HomeViewProps> = ({ state, setView, onSync, isSyncing, onAddWater }) => {
  const [showSplash, setShowSplash] = useState(false);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  
  const todayLogs = state.foodLogs.filter(log => {
    const logDate = new Date(log.timestamp).toDateString();
    return logDate === new Date().toDateString();
  });

  const consumedCalories = todayLogs.reduce((acc, curr) => acc + curr.calories, 0);
  const totalProtein = todayLogs.reduce((acc, curr) => acc + curr.protein, 0);
  
  const workoutBurn = state.workouts
    .filter(w => w.completed && new Date(w.date).toDateString() === new Date().toDateString())
    .reduce((acc, curr) => acc + (curr.caloriesBurned || 0), 0);
  
  const stepBurn = Math.floor(state.dailySteps * 0.04);
  const activeBurn = workoutBurn + stepBurn;
  
  const netCalories = consumedCalories - activeBurn;
  const calPercent = Math.min(100, (netCalories / state.profile.dailyCalorieTarget) * 100);
  const protPercent = Math.min(100, (totalProtein / state.profile.dailyProteinTarget) * 100);
  const stepPercent = Math.min(100, (state.dailySteps / state.profile.stepGoal) * 100);
  const waterPercent = Math.min(100, (state.dailyWaterIntake / state.profile.waterGoal) * 100);
  const isWaterGoalReached = state.dailyWaterIntake >= state.profile.waterGoal;

  // Trigger splash effect when goal is reached
  useEffect(() => {
    if (isWaterGoalReached && !showSplash) {
      setShowSplash(true);
      const timer = setTimeout(() => setShowSplash(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isWaterGoalReached]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <header className="flex justify-between items-center">
        <div className="flex items-center gap-4">
           <button 
             onClick={() => setView('profile')}
             className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-tr from-green-400 to-blue-500 shadow-lg active:scale-95 transition-transform"
           >
             {state.profile.avatarUrl ? (
               <img src={state.profile.avatarUrl} alt="Profile" className="w-full h-full rounded-full object-cover border-2 border-slate-950" />
             ) : (
               <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center border-2 border-slate-950">
                 <span className="text-xl font-black text-white">{state.profile.name[0]}</span>
               </div>
             )}
           </button>
           <div>
            <p className="text-slate-400 font-medium text-sm">{today}</p>
            <h1 className="text-3xl font-bold">
              Hello, <span className="gradient-text">{state.profile.name}</span>
            </h1>
          </div>
        </div>
        <button 
          onClick={onSync}
          disabled={isSyncing}
          className="flex items-center gap-2 bg-slate-800/50 hover:bg-slate-800 px-4 py-2 rounded-xl border border-slate-700 transition-all text-xs font-bold text-slate-300 active:scale-95"
        >
          <svg className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {isSyncing ? 'Syncing...' : 'Sync Health'}
        </button>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass p-4 rounded-2xl relative overflow-hidden">
          <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Net Calories</p>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold">{netCalories}</span>
            <span className="text-xs text-slate-500">/ {state.profile.dailyCalorieTarget}</span>
          </div>
          <p className="text-[10px] text-orange-400 mt-1">🔥 {activeBurn} kcal burned</p>
          <div className="h-1.5 w-full bg-slate-800 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-blue-500 transition-all duration-1000" style={{ width: `${calPercent}%` }}></div>
          </div>
        </div>

        <div className="glass p-4 rounded-2xl">
          <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Daily Steps</p>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold">{state.dailySteps.toLocaleString()}</span>
            <span className="text-xs text-slate-500">/ {state.profile.stepGoal / 1000}k</span>
          </div>
          <p className="text-[10px] text-green-400 mt-1">+{stepBurn} kcal from movement</p>
          <div className="h-1.5 w-full bg-slate-800 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-green-400 transition-all duration-1000" style={{ width: `${stepPercent}%` }}></div>
          </div>
        </div>

        <div className="glass p-4 rounded-2xl">
          <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Protein</p>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-bold">{totalProtein}g</span>
            <span className="text-xs text-slate-500">/ {state.profile.dailyProteinTarget}g</span>
          </div>
          <div className="h-1.5 w-full bg-slate-800 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-purple-500 transition-all duration-1000" style={{ width: `${protPercent}%` }}></div>
          </div>
        </div>

        <div className="glass p-4 rounded-2xl">
          <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Recovery</p>
          <div className="mt-1">
            <span className="text-2xl font-bold">{state.recoveryScore}%</span>
          </div>
          <p className="text-[10px] text-blue-400 mt-2 flex items-center gap-1">
             Ready for high load
          </p>
        </div>
      </div>

      {/* Hydration Section */}
      <section className={`glass p-6 rounded-3xl overflow-hidden relative transition-all duration-500 ${isWaterGoalReached ? 'border-blue-400/50 shadow-[0_0_20px_rgba(59,130,246,0.1)]' : ''}`}>
         {/* Confetti-like celebration effect when hitting goal */}
         {showSplash && (
           <div className="absolute inset-0 pointer-events-none z-0">
             {[...Array(12)].map((_, i) => (
               <div 
                 key={i}
                 className="absolute w-2 h-2 bg-blue-400 rounded-full animate-ping"
                 style={{
                   top: `${Math.random() * 100}%`,
                   left: `${Math.random() * 100}%`,
                   animationDelay: `${Math.random() * 2}s`,
                   animationDuration: '1.5s'
                 }}
               />
             ))}
           </div>
         )}

         <div className="flex justify-between items-center mb-6 relative z-10">
            <div>
               <h2 className="text-xl font-bold flex items-center gap-2">
                 Daily <span className="text-blue-400">Hydration</span>
                 <svg className={`w-5 h-5 transition-all duration-500 ${isWaterGoalReached ? 'text-blue-400 scale-125' : 'text-slate-600'}`} fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" />
                 </svg>
               </h2>
               <p className="text-xs text-slate-500 font-medium">Goal: {state.profile.waterGoal}ml</p>
            </div>
            <div className="text-right">
               <span className={`text-3xl font-black transition-colors duration-500 ${isWaterGoalReached ? 'text-blue-400' : ''}`}>{state.dailyWaterIntake}</span>
               <span className="text-xs text-slate-500 font-bold ml-1 uppercase">ml</span>
            </div>
         </div>

         <div className="flex items-center gap-8 relative z-10">
            <div className={`w-24 h-32 bg-slate-900 border transition-all duration-500 rounded-2xl relative overflow-hidden group ${isWaterGoalReached ? 'border-blue-400/50 shadow-[0_0_15px_rgba(59,130,246,0.3)] scale-105' : 'border-slate-800'}`}>
               <div 
                 className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-blue-600 to-blue-400 transition-all duration-1000 flex items-center justify-center ${isWaterGoalReached ? 'animate-pulse' : ''}`} 
                 style={{ height: `${waterPercent}%` }}
               >
                  <div className="absolute top-0 left-0 right-0 h-4 w-full bg-white/20 animate-pulse"></div>
               </div>
               <div className={`absolute inset-0 flex items-center justify-center font-black text-xl transition-all duration-500 ${isWaterGoalReached ? 'text-white' : 'text-white/50'} mix-blend-overlay`}>
                  {Math.round(waterPercent)}%
               </div>
               {isWaterGoalReached && (
                 <div className="absolute inset-0 bg-blue-400/10 animate-pulse pointer-events-none"></div>
               )}
            </div>

            <div className="flex-1 space-y-3">
               {isWaterGoalReached ? (
                 <div className="bg-blue-400/10 border border-blue-400/20 p-3 rounded-2xl animate-in zoom-in duration-300">
                    <p className="text-xs font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                       <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                       Daily Goal Reached!
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">Excellent consistency. Your muscles are well hydrated.</p>
                 </div>
               ) : (
                 <p className="text-sm text-slate-400">Add common amounts to your daily intake</p>
               )}
               
               <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => onAddWater(250)}
                    className="flex flex-col items-center gap-1 py-3 bg-slate-800 rounded-2xl border border-slate-700 hover:border-blue-500 hover:bg-slate-700 transition-all group active:scale-95"
                  >
                     <span className="text-lg font-bold group-hover:text-blue-400">+250</span>
                     <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Small Glass</span>
                  </button>
                  <button 
                    onClick={() => onAddWater(500)}
                    className="flex flex-col items-center gap-1 py-3 bg-slate-800 rounded-2xl border border-slate-700 hover:border-blue-500 hover:bg-slate-700 transition-all group active:scale-95"
                  >
                     <span className="text-lg font-bold group-hover:text-blue-400">+500</span>
                     <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Bottle</span>
                  </button>
               </div>
               <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full transition-all duration-1000 ${isWaterGoalReached ? 'bg-blue-400' : 'bg-blue-500'}`} style={{ width: `${waterPercent}%` }}></div>
               </div>
            </div>
         </div>
      </section>

      {/* Active Workout */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Today's Session</h2>
          <button onClick={() => setView('workout')} className="text-sm text-blue-400 font-medium hover:underline">View Week</button>
        </div>
        {state.workouts.filter(w => w.dayIndex === new Date().getDay()).map(workout => (
          <div key={workout.id} className="glass p-6 rounded-3xl flex items-center justify-between group cursor-pointer hover:bg-slate-800/80 transition-all" onClick={() => setView('workout')}>
            <div>
              <div className="flex gap-2">
                <span className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-[10px] font-bold uppercase tracking-widest">{workout.type}</span>
                <span className="px-2 py-1 rounded bg-orange-500/20 text-orange-400 text-[10px] font-bold uppercase tracking-widest">🔥 {workout.caloriesBurned} kcal</span>
              </div>
              <h3 className="text-xl font-bold mt-2">{workout.title}</h3>
              <p className="text-slate-400 text-sm mt-1">{workout.exercises.length} Exercises • High Intensity</p>
            </div>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform ${workout.completed ? 'bg-green-500/20 text-green-500' : 'bg-blue-600 text-white shadow-blue-500/20 group-hover:scale-110'}`}>
              {workout.completed ? (
                 <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /></svg>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-4">
         <button onClick={() => setView('nutrition')} className="glass p-4 rounded-2xl flex items-center gap-3 hover:bg-slate-800 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center text-green-500">
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            </div>
            <span className="font-semibold">Log Food</span>
         </button>
         <button onClick={() => setView('coach')} className="glass p-4 rounded-2xl flex items-center gap-3 hover:bg-slate-800 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-500">
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2V6a2 2h14a2 2v8a2 2h-5l-5 5v-5z" />
               </svg>
            </div>
            <span className="font-semibold">Ask Coach</span>
         </button>
      </section>
    </div>
  );
};

export default HomeView;
