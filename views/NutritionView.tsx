
import React, { useState } from 'react';
import { FoodEntry, SavedFood } from '../types';
import { searchFoodDatabase, identifyFoodFromImage, estimateNutritionFromName } from '../services/geminiService';
import CameraModal from '../components/CameraModal';

interface NutritionViewProps {
  foodLogs: FoodEntry[];
  savedFoods: SavedFood[];
  onAddFood: (food: Omit<FoodEntry, 'id' | 'timestamp'>) => void;
  onSaveFood: (food: Omit<SavedFood, 'id'>) => void;
  onUnsaveFood: (id: string) => void;
}

const NutritionView: React.FC<NutritionViewProps> = ({ foodLogs, savedFoods, onAddFood, onSaveFood, onUnsaveFood }) => {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [estimating, setEstimating] = useState(false);
  const [cameraMode, setCameraMode] = useState<'barcode' | 'image' | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom Food Form State
  const [customFood, setCustomFood] = useState({
    name: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: ''
  });

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    setLoading(true);
    try {
      const data = await searchFoodDatabase(search);
      setResults(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoEstimate = async () => {
    if (!customFood.name.trim() || estimating) return;
    setEstimating(true);
    try {
      const data = await estimateNutritionFromName(customFood.name);
      setCustomFood(prev => ({
        ...prev,
        calories: data.calories.toString(),
        protein: data.protein.toString(),
        carbs: data.carbs.toString(),
        fat: data.fat.toString()
      }));
    } catch (err) {
      console.error("Estimation failed:", err);
    } finally {
      setEstimating(false);
    }
  };

  const handleImageCapture = async (base64: string) => {
    setLoading(true);
    setCameraMode(null);
    try {
      const data = await identifyFoodFromImage(base64);
      setResults([data]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCustom = (logImmediately: boolean = false) => {
    const foodData = {
      name: customFood.name || 'Custom Food',
      calories: parseFloat(customFood.calories) || 0,
      protein: parseFloat(customFood.protein) || 0,
      carbs: parseFloat(customFood.carbs) || 0,
      fat: parseFloat(customFood.fat) || 0,
    };

    onSaveFood(foodData);
    
    if (logImmediately) {
      onAddFood({ ...foodData, source: 'text' });
    }

    setCustomFood({ name: '', calories: '', protein: '', carbs: '', fat: '' });
    setShowCustomForm(false);
  };

  const isSaved = (name: string) => savedFoods.some(f => f.name.toLowerCase() === name.toLowerCase());

  return (
    <div className="space-y-6 pb-20">
      <h1 className="text-3xl font-bold">Nutrition <span className="text-green-400">Tracker</span></h1>
      
      {/* Search Bar */}
      <div className="space-y-4">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search food database..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500 transition-all shadow-inner"
          />
          <button 
            type="submit"
            className="bg-green-600 px-6 rounded-xl font-bold hover:bg-green-500 transition-all active:scale-95 shadow-lg shadow-green-600/20"
          >
            Search
          </button>
        </form>

        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          <button 
            onClick={() => setCameraMode('barcode')}
            className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-slate-800 rounded-full text-sm font-bold hover:bg-slate-700 transition-colors border border-slate-700"
          >
            <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" /></svg>
            Barcode
          </button>
          <button 
            onClick={() => setCameraMode('image')}
            className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-slate-800 rounded-full text-sm font-bold hover:bg-slate-700 transition-colors border border-slate-700"
          >
            <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            Image AI
          </button>
          <button 
            onClick={() => setShowCustomForm(!showCustomForm)}
            className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all border ${showCustomForm ? 'bg-green-600 border-green-400 text-white' : 'bg-slate-800 border-slate-700 text-green-400 hover:bg-slate-700'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            Create Custom
          </button>
        </div>
      </div>

      {/* Custom Food Creator Form */}
      {showCustomForm && (
        <div className="glass p-6 rounded-3xl space-y-4 animate-in slide-in-from-top-4 duration-300 border-2 border-green-500/20">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-bold">New Food Entry</h3>
            <button onClick={() => setShowCustomForm(false)} className="text-slate-500 hover:text-white">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          
          <div className="space-y-4">
            <div className="relative">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Food Name</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  placeholder="e.g. My Custom Smoothie"
                  value={customFood.name}
                  onChange={(e) => setCustomFood({...customFood, name: e.target.value})}
                  className="flex-1 bg-slate-900/50 border border-slate-700 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                />
                <button 
                  onClick={handleAutoEstimate}
                  disabled={!customFood.name.trim() || estimating}
                  className={`px-4 rounded-xl border font-bold text-xs uppercase tracking-widest transition-all ${
                    estimating 
                      ? 'bg-purple-600/50 border-purple-500/30 text-white cursor-not-allowed animate-pulse' 
                      : 'bg-purple-600/10 border-purple-500/30 text-purple-400 hover:bg-purple-600 hover:text-white'
                  }`}
                  title="Estimate macros with AI"
                >
                  {estimating ? '...' : '✨ Auto-Estimate'}
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className={estimating ? 'animate-pulse opacity-50' : ''}>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Calories</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={customFood.calories}
                  onChange={(e) => setCustomFood({...customFood, calories: e.target.value})}
                  className="w-full bg-slate-900/50 border border-slate-700 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>
              <div className={estimating ? 'animate-pulse opacity-50' : ''}>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Protein (g)</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={customFood.protein}
                  onChange={(e) => setCustomFood({...customFood, protein: e.target.value})}
                  className="w-full bg-slate-900/50 border border-slate-700 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>
              <div className={estimating ? 'animate-pulse opacity-50' : ''}>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Carbs (g)</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={customFood.carbs}
                  onChange={(e) => setCustomFood({...customFood, carbs: e.target.value})}
                  className="w-full bg-slate-900/50 border border-slate-700 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>
              <div className={estimating ? 'animate-pulse opacity-50' : ''}>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">Fat (g)</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={customFood.fat}
                  onChange={(e) => setCustomFood({...customFood, fat: e.target.value})}
                  className="w-full bg-slate-900/50 border border-slate-700 p-3 rounded-xl focus:ring-2 focus:ring-green-500 outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button 
                onClick={() => handleCreateCustom(false)}
                className="flex-1 py-3 bg-slate-800 rounded-xl font-bold hover:bg-slate-700 transition-colors border border-slate-700"
              >
                Add to Favorites
              </button>
              <button 
                onClick={() => handleCreateCustom(true)}
                className="flex-1 py-3 bg-green-600 rounded-xl font-bold hover:bg-green-500 transition-all shadow-lg shadow-green-600/20 text-white"
              >
                Log & Save
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-10">
          <div className="w-10 h-10 border-4 border-green-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}

      {/* Search Results */}
      {results.length > 0 && !loading && (
        <div className="space-y-3">
          <div className="flex justify-between items-center px-2">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Search Results</h3>
            <button onClick={() => setResults([])} className="text-xs text-slate-500 hover:text-slate-300">Clear</button>
          </div>
          {results.map((food, i) => (
            <div key={i} className="glass p-4 rounded-2xl flex items-center justify-between animate-in slide-in-from-bottom-2 duration-300 border-l-4 border-green-500">
              <div>
                <h4 className="font-bold">{food.name}</h4>
                <p className="text-sm text-slate-400">
                  {food.calories} kcal • P: {food.protein}g • C: {food.carbs}g • F: {food.fat}g
                </p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => {
                    const alreadySaved = isSaved(food.name);
                    if (alreadySaved) {
                      const item = savedFoods.find(f => f.name.toLowerCase() === food.name.toLowerCase());
                      if (item) onUnsaveFood(item.id);
                    } else {
                      onSaveFood({ name: food.name, calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat });
                    }
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    isSaved(food.name) ? 'bg-red-500/20 text-red-500' : 'bg-slate-700 text-slate-400 hover:text-red-400'
                  }`}
                  title={isSaved(food.name) ? "Remove from Favorites" : "Save to Favorites"}
                >
                  <svg className="w-5 h-5" fill={isSaved(food.name) ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </button>
                <button 
                  onClick={() => {
                    onAddFood({ ...food, source: 'text' });
                    setResults([]);
                    setSearch('');
                  }}
                  className="w-10 h-10 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center hover:bg-green-500 hover:text-white transition-all shadow-md"
                  title="Add to Log"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Saved Foods Section */}
      <div className="space-y-4 pt-4">
        <div className="flex justify-between items-center px-2">
          <h2 className="text-xl font-bold">Favorite Foods</h2>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">{savedFoods.length} items</span>
        </div>
        {savedFoods.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedFoods.map(food => (
              <div key={food.id} className="glass p-4 rounded-2xl flex items-center justify-between group hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-700">
                <div>
                  <h4 className="font-bold text-sm">{food.name}</h4>
                  <div className="flex gap-2 text-[10px] text-slate-500 font-bold mt-1">
                    <span className="text-green-400">{food.calories} KCAL</span>
                    <span>{food.protein}g P</span>
                  </div>
                </div>
                <div className="flex gap-2">
                   <button 
                    onClick={() => onUnsaveFood(food.id)}
                    className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all border border-slate-700"
                    title="Remove Favorite"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                  <button 
                    onClick={() => onAddFood({ ...food, source: 'text' })}
                    className="w-8 h-8 rounded-full bg-green-500/10 text-green-500 flex items-center justify-center hover:bg-green-500 hover:text-white transition-all border border-green-500/20 shadow-sm"
                    title="Add to Log"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 glass rounded-3xl opacity-50 border-2 border-dashed border-slate-700">
            <p className="text-sm">Search or create custom foods to save them here for quick logging.</p>
          </div>
        )}
      </div>

      {/* History */}
      <div className="space-y-4 pt-4">
        <h2 className="text-xl font-bold px-2">Recent Logs</h2>
        {foodLogs.length > 0 ? (
          <div className="space-y-3">
            {foodLogs.slice(0, 10).map(log => (
              <div key={log.id} className="glass p-4 rounded-2xl flex items-center justify-between group border border-transparent hover:border-slate-800">
                <div>
                  <h4 className="font-bold">{log.name}</h4>
                  <p className="text-xs text-slate-500 font-medium">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-bold text-green-400">{log.calories} kcal</p>
                    <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{log.protein}g protein</p>
                  </div>
                  {!isSaved(log.name) && (
                    <button 
                      onClick={() => onSaveFood({ name: log.name, calories: log.calories, protein: log.protein, carbs: log.carbs, fat: log.fat })}
                      className="w-8 h-8 rounded-full bg-slate-800 text-slate-500 hover:text-red-400 transition-all border border-slate-700"
                      title="Add to Favorites"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" /></svg>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 glass rounded-3xl opacity-50 border border-slate-800">
            <p className="text-sm">No food logged today yet. Use the search or AI scanner to get started!</p>
          </div>
        )}
      </div>

      {cameraMode && (
        <CameraModal 
          title={cameraMode === 'barcode' ? 'Scan Barcode' : 'Analyze Food Image'}
          onCapture={handleImageCapture}
          onClose={() => setCameraMode(null)}
        />
      )}
    </div>
  );
};

export default NutritionView;
