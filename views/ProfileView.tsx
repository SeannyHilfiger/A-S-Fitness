
import React, { useState, useRef, useMemo } from 'react';
import { UserProfile, AppState } from '../types';
import CameraModal from '../components/CameraModal';

interface ProfileViewProps {
  profile: UserProfile;
  onUpdate: (profile: UserProfile) => void;
  onRegenerateWorkout: () => void;
  isUpdating?: boolean;
  state: AppState;
}

interface WeightFeedback {
  type: 'success' | 'alert';
  show: boolean;
  label: string;
}

const DAYS = [
  { label: 'S', index: 0, full: 'Sunday' },
  { label: 'M', index: 1, full: 'Monday' },
  { label: 'T', index: 2, full: 'Tuesday' },
  { label: 'W', index: 3, full: 'Wednesday' },
  { label: 'T', index: 4, full: 'Thursday' },
  { label: 'F', index: 5, full: 'Friday' },
  { label: 'S', index: 6, full: 'Saturday' },
];

const KG_TO_LBS = 2.20462;

const InfoTooltip: React.FC<{ text: string }> = ({ text }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-block ml-1.5 group">
      <button 
        type="button"
        onClick={() => setShow(!show)}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className="w-4 h-4 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center text-[10px] font-bold border border-slate-700 hover:text-blue-400 hover:border-blue-400 transition-all cursor-help"
      >
        ?
      </button>
      {show && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-3 glass rounded-xl text-[11px] leading-relaxed text-slate-200 z-[200] shadow-2xl animate-in fade-in zoom-in-95 duration-200 pointer-events-none">
          <div className="font-bold text-blue-400 mb-1 uppercase tracking-wider">What is BFI?</div>
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900/90"></div>
        </div>
      )}
    </div>
  );
};

const BFI_EXPLANATION = "Body Fat Percentage (BFI) measures fat vs total body mass. Unlike BMI, it differentiates between muscle and fat. It's vital for setting accurate nutrition targets (bulking vs cutting) and assessing overall metabolic health.";

const ProfileView: React.FC<ProfileViewProps> = ({ profile, onUpdate, onRegenerateWorkout, isUpdating, state }) => {
  const [feedback, setFeedback] = useState<WeightFeedback>({ type: 'success', show: false, label: '' });
  const [showCalculator, setShowCalculator] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevWeightRef = useRef(profile.weight);

  const displayWeight = profile.weightUnit === 'lbs' 
    ? (profile.weight * KG_TO_LBS).toFixed(1)
    : profile.weight.toString();

  const estimatedBFI = useMemo(() => {
    const heightInM = profile.height / 100;
    if (!heightInM || !profile.weight || !profile.age) return 0;
    
    const bmi = profile.weight / (heightInM * heightInM);
    const genderValue = profile.gender === 'male' ? 1 : 0;
    const bfi = (1.39 * bmi) + (0.16 * profile.age) - (10.34 * genderValue) - 9;
    
    return Math.max(2, Math.min(60, Math.round(bfi * 10) / 10));
  }, [profile.weight, profile.height, profile.age, profile.gender]);

  const bfiStatus = useMemo(() => {
    const val = profile.bodyFatPercentage || estimatedBFI;
    if (!val) return { level: 'neutral', message: '' };

    if (profile.gender === 'male') {
      if (val < 6) return { level: 'warning', message: 'Calculated BFI is very low for an adult male.' };
      if (val > 25) return { level: 'notice', message: 'BFI is above athletic range.' };
      return { level: 'healthy', message: 'Healthy range.' };
    } else {
      if (val < 14) return { level: 'warning', message: 'Calculated BFI is very low for an adult female.' };
      if (val > 32) return { level: 'notice', message: 'BFI is above athletic range.' };
      return { level: 'healthy', message: 'Healthy range.' };
    }
  }, [profile.bodyFatPercentage, estimatedBFI, profile.gender]);

  const averages = useMemo(() => {
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toDateString();
    });

    const weeklyFood = state.foodLogs.filter(log => last7Days.includes(new Date(log.timestamp).toDateString()));
    const avgCalories = weeklyFood.length > 0 ? weeklyFood.reduce((a, b) => a + b.calories, 0) / 7 : 0;
    const avgProtein = weeklyFood.length > 0 ? weeklyFood.reduce((a, b) => a + b.protein, 0) / 7 : 0;

    const weeklyMetrics = state.metrics.filter(m => last7Days.includes(new Date(m.date).toDateString()));
    const avgSleep = weeklyMetrics.length > 0 ? weeklyMetrics.reduce((a, b) => a + b.sleep, 0) / weeklyMetrics.length : 0;

    return {
      calories: Math.round(avgCalories),
      protein: Math.round(avgProtein),
      sleep: parseFloat(avgSleep.toFixed(1))
    };
  }, [state.foodLogs, state.metrics]);

  const handleWeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (isNaN(val)) return;
    
    const newWeightKg = profile.weightUnit === 'lbs' ? val / KG_TO_LBS : val;
    const prevWeightKg = prevWeightRef.current;
    
    if (Math.abs(newWeightKg - prevWeightKg) > 0.1) {
      const isIncrease = newWeightKg > prevWeightKg;
      let isSuccess = false;
      let label = "";

      if (profile.goal === 'weight_loss') {
        isSuccess = !isIncrease;
        label = isSuccess ? "Great Progress!" : "Keep Working!";
      } else if (profile.goal === 'muscle_gain') {
        isSuccess = isIncrease;
        label = isSuccess ? "Bulk in Progress!" : "Refocus Nutrition!";
      } else {
        isSuccess = true;
        label = "Weight Updated";
      }

      setFeedback({ 
        type: isSuccess ? 'success' : 'alert', 
        show: true,
        label: label
      });
      
      prevWeightRef.current = newWeightKg;
      setTimeout(() => setFeedback(prev => ({ ...prev, show: false })), 2000);
    }
    
    onUpdate({ ...profile, weight: newWeightKg });
  };

  const handleChange = (field: keyof UserProfile, value: any) => {
    onUpdate({ ...profile, [field]: value });
  };

  const toggleTrainingDay = (dayIndex: number) => {
    const currentDays = profile.trainingDays || [];
    const nextDays = currentDays.includes(dayIndex)
      ? currentDays.filter(d => d !== dayIndex)
      : [...currentDays, dayIndex].sort();
    onUpdate({ ...profile, trainingDays: nextDays, daysPerWeek: nextDays.length });
  };

  const toggleUnit = () => {
    onUpdate({ ...profile, weightUnit: profile.weightUnit === 'kg' ? 'lbs' : 'kg' });
  };

  const calculateProgress = (current: number, goal: number, inverted: boolean = false) => {
    if (!goal || goal === 0) return 0;
    if (inverted) {
        if (current <= goal) return 100;
        const diff = current - goal;
        return Math.max(0, 100 - (diff / goal) * 100);
    }
    return Math.min(100, (current / goal) * 100);
  };

  const handleAvatarCapture = (base64: string) => {
    onUpdate({ ...profile, avatarUrl: `data:image/jpeg;base64,${base64}` });
    setShowCamera(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpdate({ ...profile, avatarUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const removeAvatar = () => {
    if (window.confirm("Remove your profile picture?")) {
      onUpdate({ ...profile, avatarUrl: undefined });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 relative pb-20">
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />

      {showCamera && (
        <CameraModal onCapture={handleAvatarCapture} onClose={() => setShowCamera(false)} title="Capture Portrait" />
      )}

      {/* Dynamic Weight Feedback Overlay */}
      {feedback.show && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center pointer-events-none px-4">
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm animate-in fade-in duration-300"></div>
            <div className="relative flex flex-col items-center animate-in zoom-in slide-in-from-bottom-12 duration-500 ease-out-back">
                <div className={`w-32 h-32 rounded-full flex items-center justify-center shadow-2xl ${
                  feedback.type === 'success' ? 'bg-green-500 shadow-green-500/50' : 'bg-rose-500 shadow-rose-500/50'
                }`}>
                    <svg className="w-16 h-16 text-white" fill="currentColor" viewBox="0 0 20 20">
                        {feedback.type === 'success' ? (
                          <path d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 01-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 1 1 0 00-1 1v.667a4 4 0 01-.8 2.4L6.8 10.333a2 2 0 00-.8 0z" />
                        ) : (
                          <path d="M18 9.5a1.5 1.5 0 11-3 0v-6a1.5 1.5 0 013 0v6zM14 9.667v-5.43a2 2 0 00-1.106-1.79l-.05-.025A4 4 0 0011.057 2H5.64a2 2 0 00-1.962 1.608l-1.2 6A2 2 0 004.44 12H8v4a2 2 0 002 2 1 1 0 001-1v-.667a4 4 0 01.8-2.4l1.4-1.866a2 2 0 00.8 0z" />
                        )}
                    </svg>
                </div>
                <div className="mt-6 text-center">
                  <h2 className={`text-4xl font-black uppercase tracking-tighter drop-shadow-md ${feedback.type === 'success' ? 'text-green-400' : 'text-rose-400'}`}>
                    {feedback.label}
                  </h2>
                  <p className="text-white/60 text-xs font-bold uppercase tracking-widest mt-1">Goal: {profile.goal.replace('_', ' ')}</p>
                </div>
            </div>
        </div>
      )}

      <h1 className="text-3xl font-bold">Health <span className="text-slate-400">Profile</span></h1>

      {/* CORE PROFILE SETTINGS */}
      <section className="glass p-6 rounded-3xl space-y-6">
        <div className="flex items-center gap-6">
          <div className="relative group">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-green-400 to-blue-500 p-1 shadow-2xl transition-all group-hover:shadow-blue-500/20">
               <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center text-3xl font-black overflow-hidden border-4 border-slate-950">
                 {profile.avatarUrl ? (
                   <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover animate-in fade-in duration-500" />
                 ) : (
                   <span className="gradient-text">{profile.name ? profile.name[0] : 'U'}</span>
                 )}
               </div>
            </div>
            
            <div className="absolute -bottom-1 -right-1 flex flex-col gap-1">
              <button 
                onClick={() => setShowCamera(true)}
                className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xl border-2 border-slate-950 hover:bg-blue-500 hover:scale-110 transition-all"
                title="Take Portrait"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </button>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-9 h-9 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center shadow-xl border-2 border-slate-950 hover:bg-slate-700 hover:text-white hover:scale-110 transition-all"
                title="Upload Photo"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              </button>
              {profile.avatarUrl && (
                <button 
                  onClick={removeAvatar}
                  className="w-9 h-9 rounded-full bg-rose-900/40 text-rose-400 flex items-center justify-center shadow-xl border-2 border-slate-950 hover:bg-rose-600 hover:text-white hover:scale-110 transition-all"
                  title="Remove Photo"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
              )}
            </div>
          </div>
          <div className="flex-1">
             <label className="text-xs text-slate-500 uppercase tracking-widest font-black">Display Name</label>
             <input 
               type="text" 
               value={profile.name}
               onChange={(e) => handleChange('name', e.target.value)}
               className="block w-full bg-transparent text-3xl font-black border-b border-slate-800 focus:border-blue-500 outline-none transition-all py-2 placeholder:opacity-20"
               placeholder="Your Name"
             />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Age</label>
            <input 
              type="number" 
              value={profile.age}
              onChange={(e) => handleChange('age', Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-800 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div className="space-y-2 col-span-2 md:col-span-1">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Gender</label>
            <div className="flex bg-slate-900 rounded-xl p-1 border border-slate-800">
                <button onClick={() => handleChange('gender', 'male')} className={`flex-1 py-2 text-xs font-bold uppercase rounded-lg transition-all ${profile.gender === 'male' ? 'bg-blue-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>Male</button>
                <button onClick={() => handleChange('gender', 'female')} className={`flex-1 py-2 text-xs font-bold uppercase rounded-lg transition-all ${profile.gender === 'female' ? 'bg-pink-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>Female</button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Water Goal (ml)</label>
            <input 
              type="number" 
              step="100"
              value={profile.waterGoal}
              onChange={(e) => handleChange('waterGoal', Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-800 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Weight</label>
              <button onClick={toggleUnit} className="text-[10px] font-black uppercase bg-slate-800 px-2 py-1 rounded-lg border border-slate-700 hover:border-blue-500 text-blue-400 transition-all">{profile.weightUnit === 'kg' ? 'To LBS' : 'To KG'}</button>
            </div>
            <div className="rounded-xl relative">
                <input type="number" step="0.1" value={displayWeight} onChange={handleWeightChange} className="w-full bg-slate-900 border border-slate-800 p-3 pr-12 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-500 uppercase tracking-widest">{profile.weightUnit}</span>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Height (cm)</label>
            <input type="number" value={profile.height} onChange={(e) => handleChange('height', Number(e.target.value))} className="w-full bg-slate-900 border border-slate-800 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
        </div>

        <div className="space-y-4">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Weekly Schedule</label>
            <div className="p-4 bg-slate-900/50 rounded-2xl border border-slate-800 flex justify-between gap-1">
                {DAYS.map(day => {
                  const isActive = (profile.trainingDays || []).includes(day.index);
                  return (
                    <button key={day.full} onClick={() => toggleTrainingDay(day.index)} className={`flex-1 aspect-square rounded-xl flex items-center justify-center font-bold text-sm transition-all border ${isActive ? 'bg-blue-600 border-blue-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-500 hover:border-slate-600'}`}>
                      {day.label}
                    </button>
                  );
                })}
            </div>
        </div>

        <div className="space-y-2">
            <label className="text-xs text-slate-500 font-bold uppercase tracking-widest">Primary Goal</label>
            <select value={profile.goal} onChange={(e) => handleChange('goal', e.target.value)} className="w-full bg-slate-900 border border-slate-800 p-3 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none">
              <option value="weight_loss">Lose Weight</option>
              <option value="muscle_gain">Build Muscle</option>
              <option value="maintenance">Maintenance</option>
              <option value="endurance">Endurance</option>
            </select>
        </div>
      </section>

      {/* GOALS SECTION */}
      <section className="glass p-6 rounded-[2rem] space-y-6 border-l-4 border-green-500 shadow-xl">
        <div className="flex items-center justify-between">
           <h2 className="text-xl font-black uppercase tracking-tight">Personal <span className="text-green-400">Goals</span></h2>
           <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Weekly Averages</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between items-end">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Goal Weight ({profile.weightUnit})</label>
              <span className="text-xs font-bold">{displayWeight} / {profile.goalWeight || '--'}</span>
            </div>
            <input 
              type="number"
              value={profile.goalWeight || ''}
              onChange={(e) => handleChange('goalWeight', Number(e.target.value))}
              className="w-full bg-slate-900/50 border border-slate-800 p-2 rounded-xl text-sm focus:ring-1 focus:ring-green-500 outline-none"
              placeholder="Set Target"
            />
            <div className="h-2 w-full bg-slate-800 rounded-full mt-2 relative overflow-hidden">
               <div 
                 className={`h-full transition-all duration-1000 ${calculateProgress(profile.weight, profile.goalWeight || 0) >= 100 ? 'bg-green-400 animate-pulse' : 'bg-blue-500'}`}
                 style={{ width: `${calculateProgress(profile.weight, profile.goalWeight || 0)}%` }}
               />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Goal Body Fat %</label>
              <span className="text-xs font-bold">{profile.bodyFatPercentage || '--'}% / {profile.goalBodyFat || '--'}%</span>
            </div>
            <input 
              type="number"
              value={profile.goalBodyFat || ''}
              onChange={(e) => handleChange('goalBodyFat', Number(e.target.value))}
              className="w-full bg-slate-900/50 border border-slate-800 p-2 rounded-xl text-sm focus:ring-1 focus:ring-green-500 outline-none"
              placeholder="Set Target"
            />
            <div className="h-2 w-full bg-slate-800 rounded-full mt-2 relative overflow-hidden">
               <div 
                 className={`h-full transition-all duration-1000 ${calculateProgress(profile.bodyFatPercentage || 0, profile.goalBodyFat || 0, true) >= 100 ? 'bg-green-400 animate-pulse' : 'bg-purple-500'}`}
                 style={{ width: `${calculateProgress(profile.bodyFatPercentage || 0, profile.goalBodyFat || 0, true)}%` }}
               />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Max Lift Target</label>
              <span className="text-xs font-bold">{profile.goalMaxLift || '0'} {profile.weightUnit}</span>
            </div>
            <input 
              type="number"
              value={profile.goalMaxLift || ''}
              onChange={(e) => handleChange('goalMaxLift', Number(e.target.value))}
              className="w-full bg-slate-900/50 border border-slate-800 p-2 rounded-xl text-sm focus:ring-1 focus:ring-green-500 outline-none"
              placeholder="e.g. 100"
            />
            <div className="h-2 w-full bg-slate-800 rounded-full mt-2 overflow-hidden">
               <div className="h-full bg-orange-500 transition-all duration-1000" style={{ width: '40%' }} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-end">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Sleep Target (h)</label>
              <span className="text-xs font-bold">{averages.sleep} / {profile.goalSleep || '--'}h</span>
            </div>
            <input 
              type="number"
              step="0.5"
              value={profile.goalSleep || ''}
              onChange={(e) => handleChange('goalSleep', Number(e.target.value))}
              className="w-full bg-slate-900/50 border border-slate-800 p-2 rounded-xl text-sm focus:ring-1 focus:ring-green-500 outline-none"
              placeholder="Hours per night"
            />
            <div className="h-2 w-full bg-slate-800 rounded-full mt-2 relative overflow-hidden">
               <div 
                 className={`h-full transition-all duration-1000 ${calculateProgress(averages.sleep, profile.goalSleep || 0) >= 100 ? 'bg-green-400 animate-pulse' : 'bg-indigo-500'}`}
                 style={{ width: `${calculateProgress(averages.sleep, profile.goalSleep || 0)}%` }}
               />
            </div>
          </div>
        </div>
      </section>

      {/* Body Comp Section */}
      <section className="glass p-6 rounded-3xl relative overflow-visible">
         <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold flex items-center">
              Body Composition
              <InfoTooltip text={BFI_EXPLANATION} />
            </h2>
            <div className="flex items-center gap-3">
               <button onClick={() => setShowCalculator(!showCalculator)} className="text-[10px] font-black uppercase tracking-widest bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700 hover:bg-slate-700 text-purple-400 transition-colors">Calculator</button>
               <div className="relative">
                    <span className="text-2xl font-bold gradient-text">{profile.bodyFatPercentage || '--'}%</span>
               </div>
            </div>
         </div>

         {bfiStatus.level !== 'healthy' && bfiStatus.message && (
            <div className={`mb-4 p-3 rounded-xl border text-xs flex items-start gap-2 ${bfiStatus.level === 'warning' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-orange-500/10 border-orange-500/30 text-orange-400'}`}>
                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                <p>{bfiStatus.message}</p>
            </div>
         )}

         {showCalculator && (
           <div className="mb-8 p-4 bg-purple-500/5 border border-purple-500/20 rounded-2xl animate-in slide-in-from-top-4 duration-300">
              <div className="flex items-center justify-between mb-2">
                 <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center">
                    Estimated BFI
                    <InfoTooltip text="Calculated via US Navy Body Fat Formula using your current BMI, Age, and Gender." />
                 </span>
                 <span className="text-xl font-black text-white">{estimatedBFI}%</span>
              </div>
              <button onClick={() => { handleChange('bodyFatPercentage', estimatedBFI); setShowCalculator(false); }} className="w-full bg-purple-600 py-2.5 rounded-xl text-xs font-bold text-white hover:bg-purple-500 transition-all shadow-lg shadow-purple-500/20">Apply Estimate</button>
           </div>
         )}

         <div className="space-y-6">
            <div className="space-y-2">
               <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest px-1 flex items-center">
                  Adjust Current Body Fat %
                  <InfoTooltip text="Accurate BFI is critical for determining how many calories your body requires to build muscle or lose fat effectively." />
               </label>
               <input type="range" min="5" max="50" step="0.5" value={profile.bodyFatPercentage || 15} onChange={(e) => handleChange('bodyFatPercentage', Number(e.target.value))} className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-green-500" />
            </div>
            <button onClick={onRegenerateWorkout} disabled={isUpdating} className="w-full py-4 bg-blue-600 rounded-2xl font-black uppercase tracking-widest text-sm text-white hover:bg-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20">
               {isUpdating ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : 'Regenerate Workout Program'}
            </button>
         </div>
      </section>
    </div>
  );
};

export default ProfileView;
