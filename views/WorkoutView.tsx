
import React, { useState, useEffect, useMemo } from 'react';
import { AppState, Exercise, WorkoutPlan } from '../types';
import { getExerciseSuggestions } from '../services/geminiService';

interface WorkoutViewProps {
  state: AppState;
  onToggle: (id: string) => void;
  onToggleDayStatus: (dayIndex: number) => void;
  onUpdateExercises: (workoutId: string, exercises: Exercise[]) => void;
  onUpdateType: (workoutId: string, type: string) => void;
  onUpdateEnvironment: (env: 'anywhere' | 'gym') => void;
  onRegenerate?: () => void;
  onLogRecovery?: (workoutId: string, activityName: string, calories: number) => void;
  isUpdating?: boolean;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const WorkoutView: React.FC<WorkoutViewProps> = ({ 
  state, 
  onToggle, 
  onToggleDayStatus, 
  onUpdateExercises, 
  onUpdateType,
  onUpdateEnvironment,
  onRegenerate,
  onLogRecovery,
  isUpdating 
}) => {
  const [selectedDay, setSelectedDay] = useState(new Date().getDay());
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<Exercise[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExCategory, setNewExCategory] = useState<'push' | 'pull' | 'legs' | 'core' | 'back' | 'shoulders' | 'arms' | 'other'>('push');
  const [celebrate, setCelebrate] = useState(false);
  const [expandedExerciseIdx, setExpandedExerciseIdx] = useState<number | null>(null);

  const currentWorkout = state.workouts.find(w => w.dayIndex === selectedDay);

  const playChime = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
      oscillator.frequency.exponentialRampToValueAtTime(1320, audioCtx.currentTime + 0.1); 
      
      gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.4);
    } catch (e) {
      console.warn("Audio chime could not be played:", e);
    }
  };

  const dailySmartFocus = useMemo(() => {
    const epochDays = Math.floor(Date.now() / 86400000);
    const rotation = ['Push', 'Pull', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio'];
    return rotation[epochDays % rotation.length];
  }, []);

  useEffect(() => {
    if (currentWorkout && !currentWorkout.isRestDay && (currentWorkout.type === 'Active' || currentWorkout.type === 'New Workout Day')) {
        onUpdateType(currentWorkout.id, dailySmartFocus);
    }
  }, [selectedDay, dailySmartFocus]);

  const handleToggle = (id: string) => {
    const wasCompleted = currentWorkout?.completed;
    onToggle(id);
    if (!wasCompleted) {
      playChime();
      setCelebrate(true);
      setTimeout(() => setCelebrate(false), 3500);
    }
  };

  const handleUpdateExercise = (exIdx: number, field: keyof Exercise, value: any) => {
    if (!currentWorkout) return;
    const updatedExercises = [...currentWorkout.exercises];
    updatedExercises[exIdx] = { ...updatedExercises[exIdx], [field]: value };
    onUpdateExercises(currentWorkout.id, updatedExercises);
  };

  const handleAddExercise = (ex: Exercise) => {
    if (!currentWorkout) return;
    onUpdateExercises(currentWorkout.id, [...currentWorkout.exercises, ex]);
    setSuggestions(prev => prev.filter(p => p.name !== ex.name));
  };

  const fetchSuggestions = async () => {
    if (!currentWorkout) return;
    setLoadingSuggestions(true);
    try {
      const category = currentWorkout.type.toLowerCase();
      const existing = currentWorkout.exercises.map(e => e.name);
      const data = await getExerciseSuggestions(category, existing, state.profile.goal, state.profile.workoutEnvironment);
      setSuggestions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'push': return 'bg-blue-400';
      case 'pull': return 'bg-purple-400';
      case 'back': return 'bg-orange-400';
      case 'shoulders': return 'bg-cyan-400';
      case 'arms': return 'bg-rose-400';
      case 'legs': return 'bg-green-400';
      case 'core': return 'bg-yellow-400';
      default: return 'bg-slate-400';
    }
  };

  const goalLabel = state.profile.goal.replace('_', ' ');

  return (
    <div className="space-y-6 animate-in fade-in duration-500 relative pb-10">
      {celebrate && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none overflow-hidden">
          <div className="bg-green-500/10 backdrop-blur-sm inset-0 absolute animate-pulse"></div>
          <div className="relative animate-in zoom-in-50 fade-in slide-in-from-bottom-10 duration-500 flex flex-col items-center text-center px-6">
             <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(34,197,94,0.5)]">
               <svg className="w-16 h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
               </svg>
             </div>
             <h2 className="text-4xl font-black mt-6 text-white drop-shadow-lg tracking-tight uppercase">Activity Logged!</h2>
             <p className="text-green-400 font-bold mt-2 uppercase tracking-widest text-sm">Great for your recovery</p>
          </div>
        </div>
      )}

      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Training <span className="text-blue-400">Plan</span></h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-widest text-[10px] font-black">
            Optimized for: <span className="text-white">{goalLabel}</span>
          </p>
        </div>
        <button 
          onClick={onRegenerate}
          disabled={isUpdating}
          className="p-3 bg-slate-800 rounded-2xl border border-slate-700 hover:bg-slate-700 transition-all text-blue-400 disabled:opacity-50 shadow-lg shadow-blue-500/10"
          title="Regenerate whole week"
        >
          <svg className={`w-5 h-5 ${isUpdating ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
        </button>
      </header>

      {/* Environment Toggle Section */}
      <div className="bg-slate-900/40 p-1.5 rounded-2xl border border-slate-800/50 flex items-center gap-2">
         <button 
           onClick={() => onUpdateEnvironment('anywhere')}
           className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${state.profile.workoutEnvironment === 'anywhere' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-500 hover:text-slate-300'}`}
         >
           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
           Anywhere
         </button>
         <button 
           onClick={() => onUpdateEnvironment('gym')}
           className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${state.profile.workoutEnvironment === 'gym' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/20' : 'text-slate-500 hover:text-slate-300'}`}
         >
           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
           Gym Only
         </button>
      </div>

      <div className="flex justify-between bg-slate-900/50 p-1.5 rounded-3xl border border-slate-800 shadow-inner">
        {WEEKDAYS.map((day, idx) => (
          <button
            key={day}
            onClick={() => {
                setSelectedDay(idx);
                setSuggestions([]);
                setExpandedExerciseIdx(null);
            }}
            className={`flex-1 py-4 rounded-2xl transition-all flex flex-col items-center gap-1.5 ${
              selectedDay === idx ? 'bg-slate-800 text-blue-400 shadow-xl border border-slate-700' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <span className="text-[10px] font-black uppercase tracking-widest">{day}</span>
            <div className={`w-1.5 h-1.5 rounded-full transition-all ${state.workouts[idx].completed ? 'bg-green-400' : 'bg-slate-700'}`}></div>
          </button>
        ))}
      </div>

      {currentWorkout && (
        <div className="space-y-6">
          <div className={`glass p-6 rounded-[2rem] relative overflow-hidden transition-all duration-500 border-b-4 ${currentWorkout.completed ? 'border-green-500' : 'border-blue-500'}`}>
             <div className="flex justify-between items-start relative z-10">
                <div className="flex-1">
                   <div className="flex flex-wrap gap-2 items-center">
                      <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${currentWorkout.isRestDay ? 'bg-green-500/10 text-green-400 border-green-500/30' : (state.profile.workoutEnvironment === 'gym' ? 'bg-purple-500/10 text-purple-400 border-purple-500/30' : 'bg-blue-500/10 text-blue-400 border-blue-500/30')}`}>
                         {currentWorkout.isRestDay ? 'RECOVERY' : (state.profile.workoutEnvironment === 'gym' ? 'GYM ONLY' : 'Anywhere')}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 text-[9px] font-black uppercase tracking-widest border border-slate-700">
                         {currentWorkout.type}
                      </span>
                   </div>
                   <h2 className="text-3xl font-black mt-3 leading-tight">{currentWorkout.title}</h2>
                   <p className="text-slate-400 text-sm mt-1 flex items-center gap-2">
                      <svg className="w-4 h-4 text-orange-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M12.395 2.553a1 1 0 00-1.45-.385c-.345.23-.614.558-.822.88-.214.33-.403.713-.57 1.116-.334.804-.614 1.768-.84 2.734a31.365 31.365 0 00-.613 3.58 2.64 2.64 0 01-.945-1.067c-.328-.68-.398-1.534-.398-2.654A1 1 0 005.05 6.05 6.981 6.981 0 003 11a7 7 0 1014 0c0-1.187-.249-2.315-.697-3.336a1 1 0 00-1.719-.106 4.148 4.148 0 01-1.154 1.141 3.974 3.974 0 01-2.035.752 4.158 4.158 0 00-1.002-3.898z" clipRule="evenodd" /></svg>
                      ~{currentWorkout.caloriesBurned} kcal
                   </p>
                </div>
                <button 
                  onClick={() => onToggleDayStatus(selectedDay)}
                  className={`p-3 rounded-2xl transition-all ${
                    currentWorkout.isRestDay ? 'bg-blue-600/20 text-blue-400' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }`}
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                </button>
             </div>
             {!currentWorkout.isRestDay && (
                <div className="mt-8">
                  <button 
                    onClick={() => handleToggle(currentWorkout.id)}
                    className={`w-full py-5 rounded-[1.5rem] font-black uppercase tracking-widest text-sm transition-all flex items-center justify-center gap-3 active:scale-95 shadow-2xl ${
                      currentWorkout.completed 
                        ? 'bg-green-500 text-white shadow-green-500/30' 
                        : 'bg-white text-slate-900 shadow-white/10 hover:bg-slate-100'
                    }`}
                  >
                    {currentWorkout.completed ? (
                      <>Session Completed <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></>
                    ) : 'Start Session'}
                  </button>
                </div>
             )}
          </div>

          {!currentWorkout.isRestDay && (
            <div className="space-y-4">
              <div className="flex justify-between items-center px-2">
                <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Routine List</h3>
                <button 
                  onClick={() => setShowAddForm(!showAddForm)}
                  className="text-[10px] text-blue-400 hover:text-blue-300 font-black uppercase tracking-widest px-3 py-1 bg-blue-500/10 rounded-full"
                >
                  {showAddForm ? 'Close' : '+ Manual'}
                </button>
              </div>

              {currentWorkout.exercises.map((ex, i) => {
                const isExpanded = expandedExerciseIdx === i;
                return (
                  <div key={i} className={`glass rounded-3xl overflow-hidden transition-all duration-300 border border-transparent hover:border-slate-800 ${currentWorkout.completed ? 'opacity-50' : ''}`}>
                    <div 
                      className="p-5 flex items-center justify-between group cursor-pointer" 
                      onClick={() => setExpandedExerciseIdx(isExpanded ? null : i)}
                    >
                       <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <span className={`w-3 h-3 rounded-full shadow-lg ${getCategoryColor(ex.category)}`}></span>
                            <h4 className="font-bold text-lg leading-tight flex items-center gap-2">
                              {ex.name}
                              <svg className={`w-4 h-4 text-slate-500 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </h4>
                          </div>
                          <div className="flex gap-6 mt-3">
                            <div className="flex flex-col">
                              <span className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Sets</span>
                              <input 
                                type="number" 
                                disabled={currentWorkout.completed}
                                value={ex.sets}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleUpdateExercise(i, 'sets', parseInt(e.target.value) || 0)}
                                className="bg-transparent text-xl font-black text-blue-400 w-12 outline-none"
                              />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Reps</span>
                              <input 
                                type="text" 
                                disabled={currentWorkout.completed}
                                value={ex.reps}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleUpdateExercise(i, 'reps', e.target.value)}
                                className="bg-transparent text-xl font-black text-white w-20 outline-none"
                              />
                            </div>
                            <div className="flex flex-col">
                               <span className="text-[9px] text-slate-500 uppercase font-black tracking-widest">Rest</span>
                               <div className="flex items-baseline gap-1">
                                  <span className="text-xl font-black text-slate-400">{ex.rest}</span>
                                  <span className="text-[10px] font-bold text-slate-600">s</span>
                               </div>
                            </div>
                          </div>
                       </div>
                       {!currentWorkout.completed && (
                         <button 
                           onClick={(e) => {
                             e.stopPropagation();
                             const next = currentWorkout.exercises.filter((_, idx) => idx !== i);
                             onUpdateExercises(currentWorkout.id, next);
                             if (isExpanded) setExpandedExerciseIdx(null);
                           }}
                           className="p-3 text-slate-700 hover:text-red-500 transition-colors"
                         >
                           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                         </button>
                       )}
                    </div>
                    
                    {/* Expandable Details Area */}
                    {isExpanded && (
                      <div className="px-5 pb-5 pt-0 animate-in slide-in-from-top-2 duration-300">
                        <div className="p-4 bg-slate-900/50 rounded-2xl border border-slate-800 space-y-4">
                           {ex.imageUrl && (
                             <div className="w-full aspect-video rounded-xl overflow-hidden mb-2">
                               <img src={ex.imageUrl} alt={ex.name} className="w-full h-full object-cover" onError={(e) => e.currentTarget.style.display = 'none'} />
                             </div>
                           )}
                           {ex.description && (
                             <div>
                               <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">How to perform</p>
                               <p className="text-sm text-slate-300 leading-relaxed italic">"{ex.description}"</p>
                             </div>
                           )}
                           {ex.rationale && (
                             <div className="pt-2 border-t border-slate-800/50">
                               <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">Coach Insight</p>
                               <p className="text-xs text-blue-400/80 font-medium">
                                 <span className="font-black uppercase mr-1">Goal Fit:</span> {ex.rationale}
                               </p>
                             </div>
                           )}
                           {!ex.description && !ex.rationale && (
                             <p className="text-[10px] text-slate-500 uppercase tracking-widest text-center py-2 italic opacity-50">No additional details recorded for this movement.</p>
                           )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {!currentWorkout.completed && (
                <div className="pt-8 space-y-4">
                  <div className="flex items-center justify-between px-2">
                      <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">AI Recommendations</h3>
                      <button 
                        onClick={fetchSuggestions}
                        disabled={loadingSuggestions}
                        className={`text-[10px] flex items-center gap-2 font-black uppercase tracking-widest px-4 py-2 rounded-full transition-all border ${state.profile.workoutEnvironment === 'gym' ? 'bg-purple-500/10 text-purple-400 border-purple-500/30' : 'bg-blue-500/10 text-blue-400 border-blue-500/30'} hover:scale-105 active:scale-95 disabled:opacity-50`}
                      >
                        {loadingSuggestions ? 'Analyzing...' : 'Refresh AI'}
                      </button>
                  </div>

                  {suggestions.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in slide-in-from-bottom-4 duration-500">
                        {suggestions.map((s, i) => (
                          <div key={i} className="glass p-5 rounded-[2rem] flex flex-col justify-between border-t-2 border-blue-500/50 shadow-xl">
                            <div className="space-y-3">
                                {s.imageUrl && (
                                  <div className="w-full aspect-[16/9] rounded-2xl overflow-hidden mb-2 bg-slate-900">
                                    <img src={s.imageUrl} alt={s.name} className="w-full h-full object-cover" onError={(e) => e.currentTarget.style.display = 'none'} />
                                  </div>
                                )}
                                <div className="flex items-center justify-between">
                                  <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${getCategoryColor(s.category)} text-white`}>{s.category}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest bg-white/10 text-white border border-white/20">{goalLabel} Optimized</span>
                                </div>
                                <h4 className="font-bold text-sm leading-tight">{s.name}</h4>
                                <div className="flex gap-4 text-[10px] font-black text-slate-400">
                                  <span>{s.sets} Sets</span>
                                  <span>{s.reps} Reps</span>
                                  <span>{s.rest}s Rest</span>
                                </div>
                                <p className="text-[10px] text-slate-300 leading-relaxed italic">"{s.description}"</p>
                            </div>
                            <button 
                              onClick={() => handleAddExercise(s)}
                              className="mt-4 w-full py-3 bg-slate-800 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 transition-colors border border-slate-700"
                            >
                              Add to Routine
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WorkoutView;
