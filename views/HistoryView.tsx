
import React, { useState, useMemo, useEffect } from 'react';
import { AppState, FoodEntry, WorkoutPlan, MetricEntry, View } from '../types';
import { getHistoryFeedback } from '../services/geminiService';

interface HistoryViewProps {
  state: AppState;
  onUpdateSleep: (hours: number, date?: string) => void;
  setView: (view: View) => void;
}

const HistoryView: React.FC<HistoryViewProps> = ({ state, onUpdateSleep, setView }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [feedbackTab, setFeedbackTab] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [feedback, setFeedback] = useState<string>('');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  
  // Sleep state
  const [sleepInput, setSleepInput] = useState<string>('0');
  const [startTime, setStartTime] = useState<string>('22:00');
  const [endTime, setEndTime] = useState<string>('07:00');

  const daysInMonth = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }
    for (let i = 1; i <= totalDays; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  }, [currentDate]);

  const monthName = currentDate.toLocaleString('default', { month: 'long' });
  const year = currentDate.getFullYear();

  const changeMonth = (offset: number) => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1));
  };

  const getDayActivities = (date: Date | null) => {
    if (!date) return { food: [], workout: null, metrics: null };
    
    const dateStr = date.toDateString();
    const isoDate = date.toISOString().split('T')[0];
    
    const food = state.foodLogs.filter(log => new Date(log.timestamp).toDateString() === dateStr);
    const workout = state.workouts.find(w => w.dayIndex === date.getDay() && w.completed);
    const metrics = state.metrics.find(m => m.date === isoDate);
    
    return { food, workout, metrics };
  };

  const selectedActivities = useMemo(() => getDayActivities(selectedDate), [selectedDate, state]);

  const totalCalsForDay = selectedActivities.food.reduce((acc, curr) => acc + curr.calories, 0);

  // Automatic calculation of sleep hours
  useEffect(() => {
    if (startTime && endTime) {
      const [sH, sM] = startTime.split(':').map(Number);
      const [eH, eM] = endTime.split(':').map(Number);
      
      let startMinutes = sH * 60 + sM;
      let endMinutes = eH * 60 + eM;
      
      let diff = endMinutes - startMinutes;
      if (diff < 0) diff += 24 * 60; // Crossed midnight
      
      const hours = (diff / 60).toFixed(1);
      setSleepInput(hours);
    }
  }, [startTime, endTime]);

  // Sync sleep input when selected date changes
  useEffect(() => {
    const existingSleep = selectedActivities.metrics?.sleep;
    if (existingSleep !== undefined) {
      setSleepInput(existingSleep.toString());
    }
  }, [selectedActivities.metrics?.sleep]);

  const handleSleepUpdate = () => {
    const hours = parseFloat(sleepInput);
    if (!isNaN(hours) && hours >= 0 && hours <= 24) {
      const isoDate = selectedDate.toISOString().split('T')[0];
      onUpdateSleep(hours, isoDate);
    }
  };

  // Last 7 days sleep trend
  const sleepTrend = useMemo(() => {
    const trend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const metric = state.metrics.find(m => m.date === iso);
      trend.push({
        date: iso,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        hours: metric?.sleep || 0
      });
    }
    return trend;
  }, [state.metrics]);

  useEffect(() => {
    const fetchFeedback = async () => {
      setLoadingFeedback(true);
      try {
        let relevantData: any;
        
        const lastNDaysDates = (n: number) => {
          const dates = [];
          for (let i = 0; i < n; i++) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            dates.push(d.toDateString());
          }
          return dates;
        };

        if (feedbackTab === 'daily') {
          relevantData = {
            ...selectedActivities,
            calorieTarget: state.profile.dailyCalorieTarget,
            proteinTarget: state.profile.dailyProteinTarget
          };
        } else if (feedbackTab === 'weekly') {
          const dates = lastNDaysDates(7);
          relevantData = {
            metrics: state.metrics.slice(-7),
            nutrition: state.foodLogs
              .filter(log => dates.includes(new Date(log.timestamp).toDateString()))
              .map(log => ({ name: log.name, calories: log.calories, protein: log.protein, date: new Date(log.timestamp).toDateString() })),
            targets: { calories: state.profile.dailyCalorieTarget, protein: state.profile.dailyProteinTarget }
          };
        } else {
          const dates = lastNDaysDates(30);
          relevantData = {
            metrics: state.metrics.slice(-30),
            nutrition: state.foodLogs
              .filter(log => dates.includes(new Date(log.timestamp).toDateString()))
              .map(log => ({ name: log.name, calories: log.calories, protein: log.protein, date: new Date(log.timestamp).toDateString() })),
            targets: { calories: state.profile.dailyCalorieTarget, protein: state.profile.dailyProteinTarget }
          };
        }
        
        const response = await getHistoryFeedback(feedbackTab, relevantData);
        setFeedback(response || 'No feedback available at the moment.');
      } catch (err) {
        console.error("Feedback fetch error:", err);
        setFeedback('Could not fetch coach feedback.');
      } finally {
        setLoadingFeedback(false);
      }
    };

    fetchFeedback();
  }, [feedbackTab, selectedDate, state.metrics, state.foodLogs, state.profile]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activity <span className="text-blue-400">History</span></h1>
          <p className="text-sm text-slate-400 mt-1">Review your consistency and progress</p>
        </div>
      </header>

      {/* Calendar Card */}
      <div className="glass rounded-3xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span className="text-blue-400">{monthName}</span> {year}
          </h2>
          <div className="flex gap-2">
            <button onClick={() => changeMonth(-1)} className="p-2 bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <button onClick={() => changeMonth(1)} className="p-2 bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
            <div key={d} className="text-center text-[10px] font-bold text-slate-500 uppercase tracking-widest py-2">
              {d}
            </div>
          ))}
          {daysInMonth.map((date, i) => {
            if (!date) return <div key={`empty-${i}`} className="aspect-square"></div>;
            const isSelected = selectedDate.toDateString() === date.toDateString();
            const isToday = new Date().toDateString() === date.toDateString();
            const activities = getDayActivities(date);
            return (
              <button
                key={date.toISOString()}
                onClick={() => setSelectedDate(date)}
                className={`aspect-square rounded-xl flex flex-col items-center justify-center relative transition-all border ${
                  isSelected 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-lg shadow-blue-500/20 scale-105' 
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-600 text-slate-300'
                } ${isToday && !isSelected ? 'ring-1 ring-blue-500' : ''}`}
              >
                <span className="text-sm font-bold">{date.getDate()}</span>
                <div className="flex gap-0.5 mt-1">
                  {activities.workout && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : (activities.workout.isRestDay ? 'bg-green-400' : 'bg-blue-400')}`}></div>}
                  {activities.food.length > 0 && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-green-400'}`}></div>}
                  {activities.metrics?.water && <div className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-cyan-400'}`}></div>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          Details for <span className="text-blue-400">{selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
           <div className="glass p-4 rounded-2xl">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Steps</span>
              </div>
              <p className="text-xl font-bold">{selectedActivities.metrics?.steps.toLocaleString() || '0'}</p>
           </div>
           <div className="glass p-4 rounded-2xl">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Sleep</span>
              </div>
              <p className="text-xl font-bold">{selectedActivities.metrics?.sleep.toFixed(1) || '0.0'}h</p>
           </div>
           <div className="glass p-4 rounded-2xl">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.022.547l-2.387.477a6 6 0 00-3.86-.517" /></svg>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Water</span>
              </div>
              <p className="text-xl font-bold">{selectedActivities.metrics?.water || '0'} ml</p>
           </div>
           <div className="glass p-4 rounded-2xl">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5" /></svg>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Cals</span>
              </div>
              <p className="text-xl font-bold">{totalCalsForDay}</p>
           </div>
           <div className="glass p-4 rounded-2xl">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Activity</span>
              </div>
              <p className="text-xs font-bold truncate">
                {selectedActivities.workout ? (selectedActivities.workout.isRestDay ? 'Recovery' : 'Training') : 'Rest'}
              </p>
           </div>
        </div>

        {/* Activity Detail Card */}
        {selectedActivities.workout && (
          <div 
            onClick={() => setView('workout')}
            className={`glass p-5 rounded-3xl border-l-4 ${selectedActivities.workout.isRestDay ? 'border-green-500' : 'border-blue-500'} flex justify-between items-center group cursor-pointer hover:bg-slate-800/80 transition-all animate-in slide-in-from-top-2 duration-300`}
          >
            <div>
              <p className={`text-[10px] font-bold ${selectedActivities.workout.isRestDay ? 'text-green-400' : 'text-blue-400'} uppercase tracking-widest mb-1 flex items-center gap-1`}>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                {selectedActivities.workout.isRestDay ? 'Recovery Activity Logged' : 'Workout Session Completed'}
              </p>
              <h4 className="font-bold text-xl">{selectedActivities.workout.title}</h4>
              <p className="text-sm text-slate-400 mt-1 flex items-center gap-1">
                <span className="text-orange-400 font-bold">🔥 {selectedActivities.workout.caloriesBurned}</span> 
                <span className="text-slate-500">estimated kcal burned</span>
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className={`w-12 h-12 rounded-full ${selectedActivities.workout.isRestDay ? 'bg-green-600/20 text-green-400 group-hover:bg-green-600' : 'bg-blue-600/20 text-blue-400 group-hover:bg-blue-600'} flex items-center justify-center group-hover:text-white transition-all shadow-lg group-active:scale-95`}>
                 <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </div>
              <span className="text-[9px] font-bold text-slate-500 uppercase opacity-0 group-hover:opacity-100 transition-opacity">View Details</span>
            </div>
          </div>
        )}
      </div>

      {/* Sleep Center Section */}
      <section className="glass rounded-3xl p-6 shadow-xl border border-indigo-500/10">
        <div className="flex items-center justify-between mb-6">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-indigo-600/20 flex items-center justify-center text-indigo-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
              </div>
              <div>
                <h2 className="text-xl font-bold">Sleep <span className="text-indigo-400">Tracker</span></h2>
                <p className="text-xs text-slate-500">Log and analyze your rest cycles</p>
              </div>
           </div>
           <div className="text-right">
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mb-1">Weekly Avg</p>
              <p className="text-xl font-black text-indigo-400">
                 {(sleepTrend.reduce((acc, curr) => acc + curr.hours, 0) / 7).toFixed(1)}h
              </p>
           </div>
        </div>

        {/* 7-Day Trend Chart */}
        <div className="flex items-end justify-between gap-1 h-32 mb-8 px-2">
           {sleepTrend.map((day, idx) => (
             <div key={idx} className="flex-1 flex flex-col items-center gap-2 group">
                <div className="w-full relative flex items-end justify-center">
                   <div 
                     className={`w-full max-w-[24px] rounded-t-lg transition-all duration-700 ${
                        day.hours >= 7 ? 'bg-indigo-500' : 'bg-indigo-500/40'
                     } group-hover:scale-y-110`}
                     style={{ height: `${(day.hours / 12) * 100}%`, minHeight: '4px' }}
                   ></div>
                   <div className="absolute -top-6 opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold text-white bg-slate-800 px-1.5 py-0.5 rounded pointer-events-none">
                      {day.hours}h
                   </div>
                </div>
                <span className="text-[9px] font-bold text-slate-500 uppercase">{day.label}</span>
             </div>
           ))}
        </div>

        {/* Manual Logging Input */}
        <div className="p-4 bg-slate-900/50 rounded-2xl border border-slate-800 flex flex-col gap-6">
           <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">
                 Log hours for {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </p>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase font-bold px-1">Went to bed</label>
                  <input 
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-lg font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase font-bold px-1">Woke up</label>
                  <input 
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-lg font-bold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
           </div>

           <div className="flex flex-col md:flex-row items-center gap-4 border-t border-slate-800 pt-6">
              <div className="flex-1 flex items-center justify-between bg-slate-800/50 px-6 py-3 rounded-2xl border border-slate-700 w-full">
                 <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Calculated Duration</span>
                 <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-indigo-400">{sleepInput}</span>
                    <span className="text-sm font-bold text-slate-500 uppercase">hours</span>
                 </div>
              </div>
              <button 
                onClick={handleSleepUpdate}
                className="w-full md:w-auto bg-indigo-600 px-8 py-4 rounded-2xl font-bold text-white hover:bg-indigo-500 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
              >
                Save Entry
              </button>
           </div>
        </div>
      </section>

      {/* Insights Section */}
      <section className="glass rounded-3xl overflow-hidden shadow-2xl border-t border-blue-500/20 p-6">
        <div className="flex items-center justify-between mb-6">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-purple-600/20 flex items-center justify-center text-purple-400">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1" /></svg>
              </div>
              <div>
                <h2 className="text-xl font-bold">Coach's <span className="text-purple-400">Insights</span></h2>
                <p className="text-xs text-slate-500">Analysis of your habits</p>
              </div>
           </div>
           <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-800">
              {(['daily', 'weekly', 'monthly'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setFeedbackTab(tab)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all ${
                    feedbackTab === tab ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
           </div>
        </div>
        <div className="min-h-[100px] flex items-center justify-center">
           {loadingFeedback ? (
              <div className="flex flex-col items-center gap-4 py-8 animate-pulse">
                 <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                 <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">Analyzing Patterns...</p>
              </div>
           ) : (
              <p className="text-slate-300 leading-relaxed text-sm italic">"{feedback}"</p>
           )}
        </div>
      </section>
    </div>
  );
};

export default HistoryView;
