
import React, { useState, useEffect, useRef } from 'react';
import { Tab, UserProfile, Gender, Goal, DailyLog, Meal, WorkoutPlan, WorkoutSession, BodyScan, WorkoutDay, CardioType, CardioSession, DietPlan, DietPreferences, BioData, BioMetric } from './types';
import { analyzeBodyComposition, analyzeFood, generateWorkoutPlan, generateDietPlan, analyzeFoodText } from './services/geminiService';
import { Button, Input, Label, Card, StatCard, ProgressBar, Badge, LineChart, Modal } from './components/UI';
import { 
  FaDumbbell, FaRunning, FaUtensils, FaUserAstronaut, FaChartLine, 
  FaCamera, FaLock, FaFire, FaPlay, FaStop, FaTrophy, FaCheckCircle, FaBrain,
  FaHome, FaBuilding, FaHistory, FaPlus, FaCalendarCheck, FaImages, FaArrowRight,
  FaLightbulb, FaHeartbeat, FaChevronDown, FaChevronUp, FaMedkit, FaShareAlt, FaClock,
  FaBicycle, FaWalking, FaFutbol, FaSwimmer, FaTableTennis, FaSpa, FaLeaf, FaMoneyBillWave, FaCalculator,
  FaDownload, FaUpload, FaSave, FaPen, FaGoogle, FaFacebook, FaInstagram, FaEnvelope, FaSignOutAlt, FaInfoCircle
} from 'react-icons/fa';

// --- Helper: Calc BMR (Mifflin-St Jeor) ---
const calculateMetrics = (u: Partial<UserProfile>): { bmr: number, tdee: number } => {
  if (!u.weight || !u.height || !u.age || !u.gender) return { bmr: 0, tdee: 0 };
  
  let bmr = (10 * u.weight) + (6.25 * u.height) - (5 * u.age);
  bmr += u.gender === Gender.MALE ? 5 : -161;
  
  // Multipliers
  const multipliers: any = {
    'sedentary': 1.2, 'light': 1.375, 'moderate': 1.55, 'active': 1.725, 'very_active': 1.9
  };
  
  const tdee = Math.round(bmr * (multipliers[u.activityLevel || 'moderate'] || 1.2));
  return { bmr: Math.round(bmr), tdee };
};

// --- Helper: Format Time MM:SS ---
const formatTime = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

// --- Helper: Format Pace (min/km) ---
const formatPace = (seconds: number, km: number) => {
  if (km === 0) return "0:00";
  const paceSec = Math.round(seconds / km);
  const m = Math.floor(paceSec / 60);
  const s = paceSec % 60;
  return `${m}'${s < 10 ? '0' : ''}${s}"`;
};

// --- Helper: Generate Share Image (Canvas) ---
const generateShareImage = async (data: WorkoutDay | CardioSession, locationText: string): Promise<File | null> => {
  const canvas = document.createElement('canvas');
  const width = 1080;
  const height = 1920; // Story format
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Check if it's Cardio or Workout
  const isCardio = 'distanceKm' in data || 'avgSpeed' in data || ('type' in data && ['football', 'beachtennis', 'swimming', 'crossfit', 'tennis', 'yoga', 'other'].includes(data.type as string));

  // 1. Background Gradient
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#0f172a'); // Dark Slate
  gradient.addColorStop(1, '#1e293b'); // Lighter Slate
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // 2. Decorative Circles
  ctx.filter = 'blur(120px)';
  ctx.fillStyle = isCardio ? '#f43f5e' : '#8b5cf6'; // Rose for Cardio, Violet for Workout
  ctx.beginPath();
  ctx.arc(width, 0, 400, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06b6d4'; // Secondary
  ctx.beginPath();
  ctx.arc(0, height, 400, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';

  // 3. Logo & Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 90px Inter, sans-serif';
  ctx.fillText('FitMind', width / 2, 160);
  
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '30px Inter, sans-serif';
  ctx.letterSpacing = '10px';
  ctx.fillText('INTELIGÊNCIA CORPORAL', width / 2, 220);
  ctx.letterSpacing = '0px';

  // 4. Main Card Container
  const cardY = 350;
  const cardHeight = height - 600;
  const cardWidth = width - 100;
  const cardX = 50;
  const radius = 40;

  ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
  ctx.strokeStyle = isCardio ? 'rgba(244, 63, 94, 0.4)' : 'rgba(139, 92, 246, 0.4)';
  ctx.lineWidth = 4;
  
  // Draw Rounded Rect
  ctx.beginPath();
  ctx.moveTo(cardX + radius, cardY);
  ctx.arcTo(cardX + cardWidth, cardY, cardX + cardWidth, cardY + cardHeight, radius);
  ctx.arcTo(cardX + cardWidth, cardY + cardHeight, cardX, cardY + cardHeight, radius);
  ctx.arcTo(cardX, cardY + cardHeight, cardX, cardY, radius);
  ctx.arcTo(cardX, cardY, cardX + cardWidth, cardY, radius);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 5. Content Inside Card
  ctx.textAlign = 'left';
  
  // Title
  ctx.fillStyle = '#06b6d4';
  ctx.font = 'bold 40px Inter, sans-serif';
  const titleText = isCardio ? 'SESSÃO FINALIZADA' : 'TREINO DE HOJE';
  ctx.fillText(titleText, 120, cardY + 100);

  // Focus/Type Text
  ctx.fillStyle = 'white';
  ctx.font = 'bold 60px Inter, sans-serif';
  
  let mainText = '';
  if (isCardio) {
    const cSession = data as CardioSession;
    const mapType: any = { running: 'Corrida', walking: 'Caminhada', cycling: 'Ciclismo', football: 'Futebol', beachtennis: 'Beach Tennis', swimming: 'Natação', crossfit: 'Crossfit', tennis: 'Tênis', yoga: 'Yoga', other: 'Outro' };
    mainText = mapType[cSession.type] || cSession.type;
  } else {
    mainText = (data as WorkoutDay).focus;
  }

  // Wrap logic
  const words = mainText.split(' ');
  let line = '';
  let ly = cardY + 180;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > cardWidth - 140 && n > 0) {
      ctx.fillText(line, 120, ly);
      line = words[n] + ' ';
      ly += 80;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, 120, ly);

  // Location/Sub Badge
  ly += 60;
  ctx.fillStyle = '#334155';
  const badgeW = ctx.measureText(`📍 ${locationText}`).width + 40;
  ctx.fillRect(120, ly - 40, badgeW + 60, 60); // bg
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '30px Inter, sans-serif';
  ctx.fillText(`📍 ${locationText}`, 140, ly);

  // Separator
  ly += 60;
  ctx.beginPath();
  ctx.moveTo(120, ly);
  ctx.lineTo(width - 120, ly);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();

  // SPECIFIC DATA RENDERING
  ly += 100;
  
  if (isCardio) {
     const cSession = data as CardioSession;
     
     // Stat 1: Distance or Time
     ctx.fillStyle = '#fff';
     ctx.font = 'bold 90px Inter, sans-serif';
     const mainStat = cSession.distanceKm ? `${cSession.distanceKm.toFixed(2)} km` : `${cSession.durationMinutes} min`;
     ctx.fillText(mainStat, 120, ly);
     ctx.fillStyle = '#94a3b8';
     ctx.font = '30px Inter, sans-serif';
     ctx.fillText(cSession.distanceKm ? 'DISTÂNCIA' : 'TEMPO TOTAL', 120, ly + 40);

     ly += 150;

     // Stat 2 & 3 Row
     if (cSession.distanceKm) {
       // Pace
       ctx.fillStyle = '#fff';
       ctx.font = 'bold 50px Inter, sans-serif';
       ctx.fillText(cSession.pace || '0:00', 120, ly);
       ctx.fillStyle = '#94a3b8';
       ctx.font = '25px Inter, sans-serif';
       ctx.fillText('RITMO MÉDIO', 120, ly + 35);

       // Cals
       ctx.fillStyle = '#f97316'; 
       ctx.font = 'bold 50px Inter, sans-serif';
       ctx.fillText(`${Math.round(cSession.caloriesBurned)}`, 500, ly);
       ctx.fillStyle = '#94a3b8';
       ctx.font = '25px Inter, sans-serif';
       ctx.fillText('KCAL QUEIMADAS', 500, ly + 35);
     } else {
       // Just Cals for manual
       ctx.fillStyle = '#f97316';
       ctx.font = 'bold 60px Inter, sans-serif';
       ctx.fillText(`${Math.round(cSession.caloriesBurned)} kcal`, 120, ly);
       ctx.fillStyle = '#94a3b8';
       ctx.font = '25px Inter, sans-serif';
       ctx.fillText('ENERGIA GASTA', 120, ly + 35);
     }

  } else {
    // WORKOUT LIST
    const day = data as WorkoutDay;
    day.exercises.forEach((ex, i) => {
        if (ly > cardY + cardHeight - 50) return; // prevent overflow
        
        // Exercise Name
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 40px Inter, sans-serif';
        ctx.fillText(`${i + 1}. ${ex.name}`, 120, ly);
        
        // Details
        ctx.fillStyle = '#94a3b8';
        ctx.font = '30px Inter, sans-serif';
        ctx.fillText(`${ex.sets} séries • ${ex.reps}`, 120, ly + 45);
        
        ly += 110;
    });
  }

  // 6. Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 50px Inter, sans-serif';
  ctx.fillText('Venha treinar comigo! 🚀', width / 2, height - 160);
  
  ctx.fillStyle = '#8b5cf6';
  ctx.font = '35px Inter, sans-serif';
  ctx.fillText('Baixe o app FitMind', width / 2, height - 100);

  // Convert to File
  return new Promise(resolve => {
    canvas.toBlob(blob => {
      if (blob) {
        resolve(new File([blob], 'fitmind_share.png', { type: 'image/png' }));
      } else {
        resolve(null);
      }
    }, 'image/png');
  });
};

// Gamification Config
const XP_PER_LEVEL = 500;
const BADGES_LIST = [
  { id: 'init', name: 'Iniciante', icon: '🥚', req: 0 },
  { id: 'diet', name: 'Nutrição', icon: '🥗', req: 500 },
  { id: 'gym', name: 'Mestre dos Ferros', icon: '💪', req: 1500 },
  { id: 'run', name: 'Maratonista', icon: '🏃', req: 3000 },
  { id: 'pro', name: 'Lenda FitMind', icon: '👑', req: 5000 },
];

// Logo Component
const FitMindLogo = ({ size = "large" }: { size?: "small" | "large" }) => (
  <div className={`flex items-center gap-2 ${size === "large" ? "scale-100" : "scale-90"}`}>
    <div className="relative flex items-center justify-center">
      <div className={`bg-gradient-to-tr from-primary to-secondary rounded-xl rotate-3 shadow-lg shadow-primary/30 ${size === "large" ? "w-12 h-12" : "w-8 h-8"}`}></div>
      <FaBrain className={`absolute text-white drop-shadow-md ${size === "large" ? "text-2xl" : "text-lg"}`} />
      <div className="absolute -bottom-1 -right-1 bg-accent w-3 h-3 rounded-full animate-pulse border border-dark"></div>
    </div>
    <div className="flex flex-col leading-none">
      <span className={`font-black tracking-tighter text-white ${size === "large" ? "text-3xl" : "text-xl"}`}>
        Fit<span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">Mind</span>
      </span>
      {size === "large" && <span className="text-[10px] text-slate-400 tracking-widest uppercase font-medium">Inteligência Corporal</span>}
    </div>
  </div>
);

// Social Button Component
const SocialButton = ({ icon, color, label, onClick }: any) => (
  <button onClick={onClick} className={`w-full flex items-center justify-center gap-3 py-3 rounded-xl border border-slate-700 bg-surface hover:bg-slate-800 transition-all group`}>
     <span className={`text-xl ${color}`}>{icon}</span>
     <span className="text-sm font-bold text-slate-300 group-hover:text-white">{label}</span>
  </button>
);

// Bio Bar Component (InBody Style)
const BioBar = ({ label, metric }: { label: string, metric: BioMetric }) => {
  // Calculate relative position for the dot (approximate logic)
  // If low, pos 10-30%. Normal 40-60%. High 70-90%.
  let percent = 50;
  if (metric.evaluation === 'low') percent = 20;
  if (metric.evaluation === 'normal') percent = 50;
  if (metric.evaluation === 'high') percent = 80;
  if (metric.evaluation === 'very_high') percent = 95;

  return (
    <div className="mb-3">
      <div className="flex justify-between items-end mb-1">
         <span className="text-xs font-bold text-white">{label}</span>
         <span className="text-xs text-slate-400 font-mono">{metric.value} <span className="text-[9px]">{metric.unit}</span></span>
      </div>
      <div className="relative h-3 w-full bg-slate-800 rounded-full overflow-hidden flex">
         {/* Background Zones */}
         <div className="h-full w-1/3 bg-blue-500/20 border-r border-slate-700"></div>
         <div className="h-full w-1/3 bg-emerald-500/20 border-r border-slate-700"></div>
         <div className="h-full w-1/3 bg-rose-500/20"></div>
         
         {/* Labels inside bar */}
         <div className="absolute inset-0 flex justify-between px-2 items-center text-[8px] text-slate-500 font-bold uppercase pointer-events-none">
            <span className="ml-2">Baixo</span>
            <span>Normal</span>
            <span className="mr-2">Alto</span>
         </div>

         {/* The Indicator Dot */}
         <div className={`absolute top-0.5 h-2 w-2 rounded-full shadow-md transition-all duration-1000 ${metric.evaluation === 'normal' ? 'bg-emerald-400' : metric.evaluation === 'low' ? 'bg-blue-400' : 'bg-rose-400'}`} style={{ left: `calc(${percent}% - 4px)` }}></div>
      </div>
    </div>
  );
};

// MET Values for Manual
const METS: Record<string, number> = {
  'football': 7, 'beachtennis': 6, 'swimming': 8, 'crossfit': 8, 
  'tennis': 7, 'yoga': 3, 'other': 5
};

// --- MOCK DATABASE MANAGER (Using LocalStorage with Multi-User support) ---
const DB = {
  getUsers: () => {
    try {
      return JSON.parse(localStorage.getItem('fitmind_users_db') || '{}');
    } catch { return {}; }
  },
  saveUser: (email: string, data: any) => {
    const db = DB.getUsers();
    db[email] = data;
    localStorage.setItem('fitmind_users_db', JSON.stringify(db));
  },
  getUser: (email: string) => {
    const db = DB.getUsers();
    return db[email] || null;
  },
  setCurrentSession: (email: string) => localStorage.setItem('fitmind_session', email),
  getCurrentSession: () => localStorage.getItem('fitmind_session'),
  clearSession: () => localStorage.removeItem('fitmind_session')
};

const App = () => {
  // --- State ---
  const [activeTab, setActiveTab] = useState<Tab>(Tab.DASHBOARD);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [showManualWorkout, setShowManualWorkout] = useState(false);
  
  // Workout Tip Modal State
  const [selectedTip, setSelectedTip] = useState<string | null>(null);

  // Workout Timer & Session State
  const [isWorkoutRunning, setIsWorkoutRunning] = useState(false);
  const [workoutTimer, setWorkoutTimer] = useState(0);
  const [showWorkoutSummary, setShowWorkoutSummary] = useState(false);
  const [finishedSessionData, setFinishedSessionData] = useState<WorkoutSession | null>(null);

  // Cardio States
  const [cardioMode, setCardioMode] = useState<'selection' | 'gps_active' | 'manual_input' | 'summary'>('selection');
  const [selectedCardioType, setSelectedCardioType] = useState<CardioType | null>(null);
  const [cardioTimer, setCardioTimer] = useState(0); // seconds
  const [cardioDistance, setCardioDistance] = useState(0); // km
  const [cardioCalories, setCardioCalories] = useState(0);
  const [lastSpokenKm, setLastSpokenKm] = useState(0);
  const [manualCardioMinutes, setManualCardioMinutes] = useState(30);
  const [cardioResult, setCardioResult] = useState<CardioSession | null>(null);
  
  // GPS Refs
  const watchIdRef = useRef<number | null>(null);
  const lastPosRef = useRef<{lat: number, lng: number} | null>(null);

  // Profile Health Details State
  const [showBioReport, setShowBioReport] = useState(false);
  
  // User Data
  const [user, setUser] = useState<UserProfile>({
    name: '', age: 25, height: 175, weight: 70, gender: Gender.MALE, 
    goal: Goal.MAINTAIN, activityLevel: 'moderate', bmr: 0, tdee: 0, isPremium: false,
    xp: 0, level: 1, badges: ['init'],
    weightHistory: [],
    workoutHistory: [],
    scanHistory: []
  });

  // Manual Workout Form State (Gym)
  const [manualWorkoutData, setManualWorkoutData] = useState({ type: 'Musculação', duration: 45, intensity: 'moderate' });

  // Upload State for Body Scan
  const [uploadImages, setUploadImages] = useState<{front: string | null, side: string | null, back: string | null}>({
    front: null, side: null, back: null
  });

  // Daily Tracking
  const [log, setLog] = useState<DailyLog>({
    date: new Date().toDateString(),
    caloriesIn: 0, caloriesOut: 0, protein: 0, carbs: 0, fats: 0, steps: 0,
    cardioDistance: 0, workoutCompleted: false, meals: []
  });

  // Features Data
  const [workoutPlan, setWorkoutPlan] = useState<WorkoutPlan | null>(null);
  const [activeSplitIndex, setActiveSplitIndex] = useState(0);
  
  // Diet States
  const [dietPlan, setDietPlan] = useState<DietPlan | null>(null);
  const [showDietWizard, setShowDietWizard] = useState(false);
  const [dietPreferences, setDietPreferences] = useState<DietPreferences>({
     mealsPerDay: 3, allergies: '', budget: 'medium', cookingTime: 'fast', preferredTimes: '08:00, 13:00, 20:00'
  });
  const [showDietPlanDetails, setShowDietPlanDetails] = useState(false);
  const [selectedMealSlot, setSelectedMealSlot] = useState<string | null>(null); // For logging
  const [showManualFood, setShowManualFood] = useState(false);
  // Updated manual food state to separate inputs from macros
  const [manualFoodData, setManualFoodData] = useState({ 
    name: '', 
    quantity: '',
    calories: 0, 
    protein: 0, 
    carbs: 0, 
    fat: 0,
    isCalculated: false 
  });

  // --- INITIALIZATION (Check for Session) ---
  useEffect(() => {
    const sessionEmail = DB.getCurrentSession();
    if (sessionEmail) {
      loadUserData(sessionEmail);
    }
  }, []);

  const loadUserData = (userEmail: string) => {
     const userData = DB.getUser(userEmail);
     if (userData) {
        setUser(userData.user);
        setLog(userData.log);
        setWorkoutPlan(userData.workoutPlan);
        setDietPlan(userData.dietPlan);
        setEmail(userEmail);
        setIsAuthenticated(true);
        setIsOnboarded(true);
        
        // Reset daily log if new day
        const today = new Date().toDateString();
        if (userData.log.date !== today) {
             setLog(prev => ({
              ...prev,
              date: today,
              caloriesIn: 0, caloriesOut: 0, protein: 0, carbs: 0, fats: 0, steps: 0,
              cardioDistance: 0, workoutCompleted: false, meals: []
            }));
        }
     }
  };

  // --- PERSISTENCE (Save to specific user slot) ---
  useEffect(() => {
    if (isAuthenticated && email) {
       const fullData = {
          user,
          log,
          workoutPlan,
          dietPlan,
          lastActive: Date.now()
       };
       DB.saveUser(email, fullData);
    }
  }, [user, log, workoutPlan, dietPlan, isAuthenticated, email]);

  // --- Workout Timer Effect ---
  useEffect(() => {
    let interval: any;
    if (isWorkoutRunning) {
      interval = setInterval(() => setWorkoutTimer(t => t + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isWorkoutRunning]);

  // --- Cardio GPS Logic & Audio Feedback ---
  useEffect(() => {
    let interval: any;
    if (cardioMode === 'gps_active') {
      // Timer
      interval = setInterval(() => {
        setCardioTimer(t => t + 1);
      }, 1000);

      // GPS Watcher
      if (navigator.geolocation) {
         watchIdRef.current = navigator.geolocation.watchPosition((pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            
            if (lastPosRef.current) {
              const R = 6371e3; // Earth radius in meters
              const φ1 = lastPosRef.current.lat * Math.PI/180;
              const φ2 = lat * Math.PI/180;
              const Δφ = (lat-lastPosRef.current.lat) * Math.PI/180;
              const Δλ = (lng-lastPosRef.current.lng) * Math.PI/180;

              const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                      Math.cos(φ1) * Math.cos(φ2) *
                      Math.sin(Δλ/2) * Math.sin(Δλ/2);
              const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
              const d = R * c; // Distance in meters

              // Simple noise filter: ignore jumps > 50m in 1 sec (approx 180km/h)
              if (d < 50) { 
                 const addedKm = d/1000;
                 setCardioDistance(prev => {
                    const newDist = prev + addedKm;
                    return newDist;
                 });
                 
                 // Calorie Calc (Incremental)
                 // Run: 1 kcal/kg/km | Walk: 0.5 | Bike: 0.4 (rough estimates)
                 let factor = 0.8; 
                 if (selectedCardioType === 'running') factor = 1.05;
                 if (selectedCardioType === 'walking') factor = 0.5;
                 if (selectedCardioType === 'cycling') factor = 0.35;
                 
                 const addedCals = addedKm * user.weight * factor;
                 setCardioCalories(prev => prev + addedCals);
              }
            }
            lastPosRef.current = { lat, lng };
         }, (err) => console.log(err), { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 });
      }
    } else {
      clearInterval(interval);
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    }
    return () => {
      clearInterval(interval);
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, [cardioMode, selectedCardioType, user.weight]);

  // Audio Feedback Listener
  useEffect(() => {
    if (cardioMode === 'gps_active') {
      const currentKm = Math.floor(cardioDistance);
      if (currentKm > 0 && currentKm > lastSpokenKm) {
         // Trigger Audio
         speakStats(currentKm);
         setLastSpokenKm(currentKm);
      }
    }
  }, [cardioDistance, cardioMode, lastSpokenKm]);

  const speakStats = (km: number) => {
    if (!('speechSynthesis' in window)) return;
    
    const paceVal = formatPace(cardioTimer, cardioDistance); // Current Avg Pace
    // Calc calories for this km (approx) based on avg
    const calsPerKm = cardioCalories / cardioDistance; 
    
    const paceText = paceVal.replace("'", " minutos e ").replace('"', " segundos");
    const text = `Você completou o quilômetro ${km}. Ritmo médio de ${paceText} por quilômetro. Queimou aproximadamente ${Math.round(calsPerKm)} calorias.`;
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.1;
    window.speechSynthesis.speak(utterance);
  };

  // --- AUTH HANDLERS ---

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
       alert("Preencha todos os campos");
       return;
    }

    if (authMode === 'login') {
       const existingData = DB.getUser(email);
       if (existingData) {
          // Simulating password check (In real app, hash compare)
          // We just check existence here as we don't store password in this mock DB securely
          loadUserData(email);
          DB.setCurrentSession(email);
          showNotification(`Bem-vindo de volta, ${existingData.user.name}!`);
       } else {
          alert("Usuário não encontrado. Crie uma conta.");
       }
    } else {
       // Signup
       const existing = DB.getUser(email);
       if (existing) {
          alert("E-mail já cadastrado.");
          return;
       }
       // Create new user session
       setIsAuthenticated(true);
       setIsOnboarded(false);
       DB.setCurrentSession(email);
       // Initialize empty data will happen in Onboarding
    }
  };
  
  const handleSocialLogin = (provider: string) => {
     // Simulated Social Login
     const mockEmail = `user_${provider.toLowerCase()}@example.com`;
     const existing = DB.getUser(mockEmail);
     
     if (existing) {
        loadUserData(mockEmail);
        DB.setCurrentSession(mockEmail);
        showNotification(`Login com ${provider} realizado!`);
     } else {
        setEmail(mockEmail);
        setIsAuthenticated(true);
        setIsOnboarded(false);
        DB.setCurrentSession(mockEmail);
        showNotification(`Conta criada com ${provider}!`);
     }
  };

  const handleLogout = () => {
     setIsAuthenticated(false);
     setIsOnboarded(false);
     DB.clearSession();
     setEmail('');
     setPassword('');
     // Reset states
     setUser({ name: '', age: 25, height: 175, weight: 70, gender: Gender.MALE, goal: Goal.MAINTAIN, activityLevel: 'moderate', bmr: 0, tdee: 0, isPremium: false, xp: 0, level: 1, badges: ['init'], weightHistory: [], workoutHistory: [], scanHistory: [] });
  };

  const handleOnboarding = () => {
    const metrics = calculateMetrics(user);
    // Create mock weight history
    const history = [
      { date: '01/10', weight: user.weight + (user.goal === Goal.LOSE_WEIGHT ? 2 : -1) },
      { date: 'Hoje', weight: user.weight },
    ];

    const newUser = { 
      ...user, ...metrics, 
      xp: 0, level: 1, badges: ['init'],
      weightHistory: history, scanHistory: []
    };
    setUser(newUser);
    setIsOnboarded(true);
    
    // Initial Save
    DB.saveUser(email, {
       user: newUser,
       log,
       workoutPlan: null,
       dietPlan: null,
       lastActive: Date.now()
    });
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'front' | 'side' | 'back') => {
    if (!e.target.files?.[0]) return;
    try {
      const base64 = await fileToBase64(e.target.files[0]);
      setUploadImages(prev => ({...prev, [type]: base64}));
    } catch (err) { console.error(err); }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    try {
      const base64 = await fileToBase64(e.target.files[0]);
      setUser(prev => ({ ...prev, avatar: base64 }));
      showNotification("Foto de perfil atualizada!");
    } catch (err) { console.error(err); }
  };

  const handleBodyAnalysisSubmit = async () => {
    const imagesToSend = [];
    if (uploadImages.front) imagesToSend.push(uploadImages.front);
    if (uploadImages.side) imagesToSend.push(uploadImages.side);
    if (uploadImages.back) imagesToSend.push(uploadImages.back);

    if (imagesToSend.length === 0) {
      alert("Por favor, envie pelo menos uma foto.");
      return;
    }
    setLoading(true);
    try {
      const bioData = await analyzeBodyComposition(imagesToSend, user);
      const newScan: BodyScan = {
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('pt-BR'),
        images: { front: uploadImages.front || undefined, side: uploadImages.side || undefined, back: uploadImages.back || undefined },
        bioData: bioData
      };
      setUser(prev => ({
        ...prev,
        latestBio: bioData,
        scanHistory: [...prev.scanHistory, newScan]
      }));
      setUploadImages({ front: null, side: null, back: null });
      setShowBioReport(true); 
      showNotification("Relatório de Bioimpedância Gerado!");
      addXp(200, "Bioimpedância FitMind Pro");
    } catch (err) { alert("Falha ao analisar. Tente fotos mais claras."); } finally { setLoading(false); }
  };

  const handleFoodScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !selectedMealSlot) return;
    setLoading(true);
    try {
      const base64 = await fileToBase64(e.target.files[0]);
      const result = await analyzeFood(base64);
      const newMeal: Meal = {
        id: Date.now().toString(),
        slotId: selectedMealSlot,
        name: result.foodName || 'Alimento Desconhecido',
        calories: result.calories || 0,
        protein: result.protein || 0,
        carbs: result.carbs || 0,
        fat: result.fats || 0,
        timestamp: Date.now()
      };
      setLog(prev => ({
        ...prev,
        caloriesIn: prev.caloriesIn + newMeal.calories,
        protein: prev.protein + newMeal.protein,
        carbs: prev.carbs + newMeal.carbs,
        fats: prev.fats + newMeal.fat,
        meals: [...prev.meals, newMeal]
      }));
      addXp(25, "Refeição Registrada");
      setSelectedMealSlot(null); // Close modal/state
    } catch (err) { alert("Não foi possível reconhecer o alimento."); } finally { setLoading(false); }
  };

  const handleCalculateFoodMacros = async () => {
     if (!manualFoodData.name || !manualFoodData.quantity) {
       alert("Por favor, preencha o alimento e a quantidade.");
       return;
     }
     setLoading(true);
     try {
       const query = `${manualFoodData.quantity} de ${manualFoodData.name}`;
       const result = await analyzeFoodText(query);
       setManualFoodData(prev => ({
         ...prev,
         calories: result.calories || 0,
         protein: result.protein || 0,
         carbs: result.carbs || 0,
         fat: result.fats || 0,
         name: result.foodName || prev.name, // Use AI normalized name
         isCalculated: true
       }));
     } catch(e) {
       alert("Não consegui calcular os macros. Tente novamente.");
     } finally {
       setLoading(false);
     }
  };

  const handleManualFoodSubmit = () => {
    if (!selectedMealSlot) return;
    const newMeal: Meal = {
      id: Date.now().toString(),
      slotId: selectedMealSlot,
      name: manualFoodData.name,
      calories: manualFoodData.calories,
      protein: manualFoodData.protein,
      carbs: manualFoodData.carbs,
      fat: manualFoodData.fat,
      timestamp: Date.now()
    };
     setLog(prev => ({
        ...prev,
        caloriesIn: prev.caloriesIn + newMeal.calories,
        protein: prev.protein + newMeal.protein,
        carbs: prev.carbs + newMeal.carbs,
        fats: prev.fats + newMeal.fat,
        meals: [...prev.meals, newMeal]
      }));
      setShowManualFood(false);
      setSelectedMealSlot(null);
      setManualFoodData({ name: '', quantity: '', calories: 0, protein: 0, carbs: 0, fat: 0, isCalculated: false });
      addXp(10, "Refeição Registrada");
  };

  const addToHistory = (type: string, duration: number, calories: number) => {
    const newSession: WorkoutSession = {
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('pt-BR'),
      type,
      durationMinutes: Math.round(duration),
      caloriesBurned: Math.round(calories)
    };
    setUser(prev => ({...prev, workoutHistory: [newSession, ...prev.workoutHistory]}));
  };

  // Cardio Handlers
  const startCardio = (type: CardioType) => {
    setSelectedCardioType(type);
    if (['running', 'walking', 'cycling'].includes(type)) {
      // GPS Mode
      setCardioDistance(0);
      setCardioCalories(0);
      setCardioTimer(0);
      setLastSpokenKm(0);
      lastPosRef.current = null;
      setCardioMode('gps_active');
    } else {
      // Manual Input Mode
      setManualCardioMinutes(30);
      setCardioMode('manual_input');
    }
  };

  const finishGpsCardio = () => {
    setCardioMode('summary');
    const session: CardioSession = {
       id: Date.now().toString(),
       date: new Date().toLocaleDateString('pt-BR'),
       type: selectedCardioType!,
       distanceKm: cardioDistance,
       durationMinutes: Math.floor(cardioTimer / 60),
       caloriesBurned: cardioCalories,
       pace: formatPace(cardioTimer, cardioDistance)
    };
    setCardioResult(session);
    
    // Save Log
    addToHistory(session.type, session.durationMinutes, session.caloriesBurned);
    setLog(prev => ({ 
      ...prev, 
      caloriesOut: prev.caloriesOut + session.caloriesBurned,
      cardioDistance: prev.cardioDistance + session.distanceKm!
    }));
    addXp(Math.floor(session.caloriesBurned / 2), "Cardio GPS");
  };

  const finishManualCardio = () => {
     const met = METS[selectedCardioType!] || 5;
     const cals = met * user.weight * (manualCardioMinutes / 60);
     
     const session: CardioSession = {
        id: Date.now().toString(),
        date: new Date().toLocaleDateString('pt-BR'),
        type: selectedCardioType!,
        durationMinutes: manualCardioMinutes,
        caloriesBurned: cals
     };
     setCardioResult(session);
     setCardioMode('summary');

     addToHistory(session.type, session.durationMinutes, session.caloriesBurned);
     setLog(prev => ({ ...prev, caloriesOut: prev.caloriesOut + cals }));
     addXp(Math.floor(cals / 2), "Esporte Manual");
  };

  const resetCardio = () => {
     setCardioMode('selection');
     setSelectedCardioType(null);
     setCardioResult(null);
  };

  // Share Cardio
  const handleShareCardio = async () => {
     if (!cardioResult) return;
     try {
       const locationText = cardioResult.distanceKm ? 'Ao Ar Livre' : 'Esporte';
       const imageFile = await generateShareImage(cardioResult, locationText);
       const text = `Acabei de completar meu cardio de ${cardioResult.type}! 🚀 #FitMind`;
       
       if (navigator.share && imageFile) {
         await navigator.share({ files: [imageFile], title: 'Meu Cardio', text: text });
       } else {
         navigator.clipboard.writeText(text);
         showNotification("Copiado para área de transferência!");
       }
     } catch (e) { console.error(e); }
  };

  // Share Workout
  const handleShareWorkout = async () => {
    if (!workoutPlan) return;
    const safeIndex = (activeSplitIndex < workoutPlan.days.length) ? activeSplitIndex : 0;
    const day = workoutPlan.days[safeIndex];
    if (!day) return;
    showNotification("Gerando imagem...");
    try {
      const locationText = workoutPlan.location === 'gym' ? 'Academia' : 'Casa';
      const imageFile = await generateShareImage(day, locationText);
      const shareText = "Venha treinar comigo! 🚀, baixe o FitMind";
      if (navigator.share && imageFile) {
        try {
          await navigator.share({ files: [imageFile], title: 'Meu Treino FitMind', text: shareText });
        } catch (err) {
           await navigator.share({ title: 'Meu Treino FitMind', text: shareText });
        }
      } else {
        navigator.clipboard.writeText(shareText);
        showNotification('Copiado!');
      }
    } catch (e) { console.error(e); }
  };
  
  // Result Share from Modal
  const handleShareWorkoutResult = async () => {
      if (!finishedSessionData) return;
      const text = `🚀 Treino Finalizado: ${finishedSessionData.type} - ${finishedSessionData.caloriesBurned} kcal`;
      if (navigator.share) await navigator.share({text});
  };

  const handleToggleWorkout = () => {
    if (!workoutPlan) return;
    if (isWorkoutRunning) {
      setIsWorkoutRunning(false);
      const currentDay = workoutPlan.days[activeSplitIndex];
      const duration = Math.ceil(workoutTimer / 60);
      const cals = currentDay.caloriesEstimate || 400;
      const session: WorkoutSession = {
         id: Date.now().toString(),
         date: new Date().toLocaleDateString('pt-BR'),
         type: currentDay.focus,
         durationMinutes: duration,
         caloriesBurned: cals
      };
      setFinishedSessionData(session);
      setShowWorkoutSummary(true);
      addToHistory(session.type, session.durationMinutes, session.caloriesBurned);
      setLog(prev => ({ ...prev, caloriesOut: prev.caloriesOut + cals, workoutCompleted: true }));
      addXp(150, "Treino Finalizado");
      setWorkoutTimer(0);
    } else {
      setIsWorkoutRunning(true);
    }
  };

  const handleManualWorkoutSubmit = () => {
    const calBurn = manualWorkoutData.duration * (manualWorkoutData.intensity === 'high' ? 10 : manualWorkoutData.intensity === 'moderate' ? 7 : 4);
    setLog(prev => ({ ...prev, caloriesOut: prev.caloriesOut + calBurn, workoutCompleted: true }));
    addToHistory(manualWorkoutData.type, manualWorkoutData.duration, calBurn);
    addXp(100, "Treino Manual");
    setShowManualWorkout(false);
  };

  // Workout Generation
  const handleGenerateWorkout = async (location: 'gym' | 'home') => {
    setLoading(true);
    try {
      const plan = await generateWorkoutPlan(user, location);
      setWorkoutPlan({
        name: plan.splitName || (location === 'gym' ? "Treino Academia" : "Treino em Casa"),
        location: location,
        days: plan.days || []
      });
      setActiveSplitIndex(0);
      addXp(20, "Plano Criado");
    } catch (e) { alert("Erro ao gerar treino."); }
    setLoading(false);
  };

  const handleGenerateDiet = async () => {
    setLoading(true);
    try {
      const plan = await generateDietPlan(user, dietPreferences);
      setDietPlan(plan);
      setShowDietWizard(false);
      addXp(50, "Dieta Personalizada");
    } catch (e) { console.error(e); alert("Erro ao gerar dieta."); }
    setLoading(false);
  }
  
  // Gamification
  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const addXp = (amount: number, reason: string) => {
    const newXp = user.xp + amount;
    const newLevel = Math.floor(newXp / XP_PER_LEVEL) + 1;
    let updatedBadges = [...user.badges];
    BADGES_LIST.forEach(b => {
      if (newXp >= b.req && !updatedBadges.includes(b.id)) {
        updatedBadges.push(b.id);
        showNotification(`Nova Conquista: ${b.name}!`);
      }
    });
    if (newLevel > user.level) showNotification(`SUBIU DE NÍVEL! Nível ${newLevel}`);
    else showNotification(`+${amount} XP: ${reason}`);
    setUser(prev => ({ ...prev, xp: newXp, level: newLevel, badges: updatedBadges }));
  };

  // Calculate calories for home display
  const dailyGoal = dietPlan?.totalCalories || user.tdee;
  const remainingCals = Math.round(dailyGoal - log.caloriesIn);

  // --- Views ---

  if (!isAuthenticated) {
    return (
      <div className="h-full flex flex-col justify-center p-8 bg-dark relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
            <div className="absolute top-10 -left-10 w-72 h-72 bg-primary/20 rounded-full blur-3xl"></div>
            <div className="absolute bottom-10 -right-10 w-72 h-72 bg-secondary/20 rounded-full blur-3xl"></div>
        </div>
        <div className="relative z-10 flex flex-col items-center w-full max-w-sm mx-auto">
          <div className="mb-6 scale-150"><FitMindLogo /></div>
          
          <div className="w-full bg-surface/50 backdrop-blur-md border border-slate-700 rounded-3xl p-6 shadow-2xl">
             <h2 className="text-2xl font-bold text-white text-center mb-2">
                {authMode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}
             </h2>
             <p className="text-slate-400 text-center text-sm mb-6">
                {authMode === 'login' ? 'Faça login para continuar sua evolução.' : 'Comece sua jornada de transformação hoje.'}
             </p>

             {/* Social Login */}
             <div className="space-y-3 mb-6">
                <SocialButton onClick={() => handleSocialLogin('Google')} icon={<FaGoogle />} label="Continuar com Google" color="text-white" />
                <SocialButton onClick={() => handleSocialLogin('Facebook')} icon={<FaFacebook />} label="Continuar com Facebook" color="text-blue-500" />
                <SocialButton onClick={() => handleSocialLogin('Instagram')} icon={<FaInstagram />} label="Continuar com Instagram" color="text-pink-500" />
             </div>

             <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-700"></div></div>
                <div className="relative flex justify-center text-sm"><span className="px-2 bg-surface text-slate-500">ou com e-mail</span></div>
             </div>

             <form onSubmit={handleAuth} className="space-y-4">
                <div className="relative">
                   <FaEnvelope className="absolute left-4 top-4 text-slate-500" />
                   <Input className="pl-10" type="email" placeholder="Seu E-mail" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
                <div className="relative">
                   <FaLock className="absolute left-4 top-4 text-slate-500" />
                   <Input className="pl-10" type="password" placeholder="Sua Senha" value={password} onChange={e => setPassword(e.target.value)} required />
                </div>
                <Button type="submit" className="w-full shadow-primary/50 bg-gradient-to-r from-primary to-secondary border-0 py-4 text-lg">
                   {authMode === 'login' ? 'ENTRAR' : 'CRIAR CONTA GRÁTIS'}
                </Button>
             </form>

             <div className="mt-6 text-center">
                <button onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')} className="text-sm text-slate-400 hover:text-white transition-colors">
                   {authMode === 'login' ? 'Não tem uma conta? ' : 'Já tem uma conta? '}
                   <span className="text-primary font-bold underline">{authMode === 'login' ? 'Cadastre-se' : 'Faça Login'}</span>
                </button>
             </div>
          </div>
          <p className="text-[10px] text-slate-600 mt-4 text-center">Ao continuar, você concorda com os Termos de Uso do FitMind.</p>
        </div>
      </div>
    );
  }

  if (!isOnboarded) {
    return (
      <div className="h-full flex flex-col p-6 bg-dark overflow-y-auto">
        <h2 className="text-3xl font-bold text-white mb-2">Criar Perfil</h2>
        <p className="text-slate-400 mb-6">Vamos personalizar o FitMind para você.</p>
        <div className="space-y-4">
          <div><Label>Nome</Label><Input value={user.name} onChange={e => setUser({...user, name: e.target.value})} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Idade</Label><Input type="number" value={user.age} onChange={e => setUser({...user, age: Number(e.target.value)})} /></div>
            <div><Label>Gênero</Label>
              <select className="w-full bg-surface border border-slate-700 rounded-lg px-4 py-3 text-white" value={user.gender} onChange={(e:any) => setUser({...user, gender: e.target.value})}>
                <option value={Gender.MALE}>Masculino</option>
                <option value={Gender.FEMALE}>Feminino</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
             <div><Label>Altura (cm)</Label><Input type="number" value={user.height} onChange={e => setUser({...user, height: Number(e.target.value)})} /></div>
             <div><Label>Peso (kg)</Label><Input type="number" value={user.weight} onChange={e => setUser({...user, weight: Number(e.target.value)})} /></div>
          </div>
          <div><Label>Objetivo</Label>
              <select className="w-full bg-surface border border-slate-700 rounded-lg px-4 py-3 text-white" value={user.goal} onChange={(e:any) => setUser({...user, goal: e.target.value})}>
                <option value={Goal.LOSE_WEIGHT}>{Goal.LOSE_WEIGHT}</option>
                <option value={Goal.GAIN_MUSCLE}>{Goal.GAIN_MUSCLE}</option>
                <option value={Goal.DEFINE}>{Goal.DEFINE}</option>
                <option value={Goal.MAINTAIN}>{Goal.MAINTAIN}</option>
              </select>
            </div>
          <Button onClick={handleOnboarding} className="w-full mt-8 bg-gradient-to-r from-primary to-secondary">Iniciar Jornada</Button>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case Tab.DASHBOARD:
        return (
          <div className="space-y-6 p-1">
            <Card className="bg-gradient-to-br from-surface to-slate-900 border-slate-700">
              <div className="flex justify-between items-end mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary to-secondary flex items-center justify-center text-2xl shadow-lg shadow-primary/20">
                    {user.level > 5 ? '👑' : '🚀'}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">{user.name}</h2>
                    <span className="text-xs bg-white/10 text-white px-2 py-0.5 rounded-full font-bold border border-white/10">Nível {user.level}</span>
                  </div>
                </div>
                <div className="text-right">
                   <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">{user.xp}</div>
                   <div className="text-[10px] text-slate-400 uppercase font-bold">XP Total</div>
                </div>
              </div>
              <ProgressBar current={user.xp % XP_PER_LEVEL} max={XP_PER_LEVEL} level={user.level} label="Progresso do Nível" />
            </Card>

            <div className="flex justify-center py-2 relative">
               {/* Goal Indicator */}
              <div className="absolute top-0 right-0 text-[10px] font-bold text-slate-500 bg-surface px-2 py-1 rounded-full border border-slate-700">Meta: {dailyGoal}</div>
              
              <div className="relative w-48 h-48 rounded-full border-[12px] border-slate-800 flex items-center justify-center flex-col shadow-2xl">
                <div className="text-4xl font-black text-white">{remainingCals}</div>
                <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Kcal Restantes</div>
                <svg className="absolute inset-0 w-full h-full -rotate-90 stroke-primary drop-shadow-[0_0_15px_rgba(139,92,246,0.4)]" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" fill="none" strokeWidth="12" strokeDasharray="276" strokeDashoffset={276 - (276 * (Math.min(log.caloriesIn, dailyGoal) / dailyGoal))} className="transition-all duration-1000 ease-out" />
                </svg>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <StatCard title="Consumido" value={Math.round(log.caloriesIn)} color="text-emerald-400" unit="kcal" />
              <StatCard title="Queimado" value={Math.round(log.caloriesOut + user.bmr)} color="text-orange-400" unit="kcal" />
            </div>

            <Card className="border-slate-700/50">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2"><FaChartLine className="text-secondary"/> Histórico de Peso</h3>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Meta: {user.goal}</span>
              </div>
              <LineChart data={user.weightHistory.map(h => h.weight)} labels={user.weightHistory.map(h => h.date)} />
            </Card>
          </div>
        );
      
      case Tab.PROFILE:
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-4 mb-4">
              <label className="relative w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center border-2 border-secondary shadow-lg shadow-secondary/20 cursor-pointer overflow-hidden group">
                 {user.avatar ? (
                   <img src={`data:image/jpeg;base64,${user.avatar}`} alt="Perfil" className="w-full h-full object-cover" />
                 ) : (
                   <div className="text-4xl">{user.gender === Gender.MALE ? '👨' : '👩'}</div>
                 )}
                 {/* Hover Overlay for visual cue */}
                 <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <FaCamera className="text-white" />
                 </div>
                 <input type="file" accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" onChange={handleAvatarUpload} />
              </label>
              <div>
                <h2 className="text-xl font-bold text-white">{user.name}</h2>
                <div className="text-sm text-slate-400">{user.age} anos • {user.height}cm • {user.weight}kg</div>
                <div className="text-[10px] text-primary mt-1 font-bold">Toque na foto para alterar</div>
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
               {BADGES_LIST.map(badge => (<Badge key={badge.id} name={badge.name} icon={badge.icon} unlocked={user.badges.includes(badge.id)} />))}
            </div>

            {/* NEW BIOIMPEDANCE SCANNER */}
            <Card className="relative overflow-hidden bg-slate-800/50 border border-primary/20">
               <div className="mb-4 border-b border-slate-700 pb-3">
                  <h3 className="font-bold flex items-center gap-2 text-lg text-white"><FaUserAstronaut className="text-primary"/> Scanner FitMind Pro</h3>
                  <p className="text-xs text-slate-400 mt-1">Análise completa de bioimpedância via IA.</p>
               </div>
               {loading ? (
                 <div className="text-center py-8"><div className="animate-spin text-4xl mb-3 mx-auto w-fit">💠</div><div className="animate-pulse text-sm text-primary font-bold">Processando Biometria...</div></div>
               ) : (
                 <>
                   <div className="grid grid-cols-3 gap-2 mb-4">
                      {(['front', 'side', 'back'] as const).map((type) => (
                        <label key={type} className={`relative flex flex-col items-center justify-center p-2 rounded-lg border border-dashed cursor-pointer transition-colors ${uploadImages[type] ? 'border-primary bg-primary/10' : 'border-slate-600 hover:bg-slate-700'}`}>
                          {uploadImages[type] ? <div className="text-primary text-lg">✓</div> : <FaCamera className="text-slate-400 mb-1" />}
                          <span className="text-[10px] uppercase font-bold text-slate-300">{type === 'front' ? 'Frente' : type === 'side' ? 'Lado' : 'Costas'}</span>
                          <input type="file" accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" onChange={(e) => handleImageUpload(e, type)} />
                        </label>
                      ))}
                   </div>
                   <Button onClick={handleBodyAnalysisSubmit} className="w-full text-xs py-2 mb-4 bg-gradient-to-r from-primary to-secondary" disabled={!uploadImages.front && !uploadImages.side && !uploadImages.back}>Gerar Relatório Completo</Button>
                   
                   {user.latestBio && (
                     <div className="mt-2">
                        <div className="flex justify-between items-center bg-surface p-3 rounded-lg border border-slate-700 mb-3">
                           <div className="text-left">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">Sua Pontuação</div>
                              <div className="text-2xl font-black text-white">{user.latestBio.score} <span className="text-sm font-normal text-slate-500">/ 100</span></div>
                           </div>
                           <Button variant="ghost" onClick={() => setShowBioReport(true)} className="text-xs h-8"><FaChartLine className="mr-1"/> Ver Relatório</Button>
                        </div>
                     </div>
                   )}
                 </>
               )}
            </Card>

            <div className="space-y-2">
              <h3 className="font-bold text-white flex items-center gap-2"><FaHistory className="text-primary"/> Histórico</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                {user.workoutHistory.map((session) => (
                    <div key={session.id} className="bg-surface p-3 rounded-xl flex justify-between items-center border border-slate-800">
                      <div><div className="font-bold text-white text-sm">{session.type}</div><div className="text-[10px] text-slate-500">{session.date} • {session.durationMinutes} min</div></div>
                      <div className="text-orange-400 text-xs font-bold">{Math.round(session.caloriesBurned)} kcal</div>
                    </div>
                ))}
              </div>
            </div>
            
            <Button onClick={handleLogout} className="w-full bg-red-600 hover:bg-red-700 mt-6"><FaSignOutAlt className="mr-2"/> Sair da Conta</Button>
          </div>
        );

      // ... (Rest of switch cases unchanged: WORKOUT, CARDIO, DIET)
      case Tab.WORKOUT:
        if (!workoutPlan || !workoutPlan.days || workoutPlan.days.length === 0) {
           if (loading) return <div className="flex flex-col items-center justify-center h-[60vh]"><div className="animate-spin text-primary text-4xl">💠</div><div className="mt-4 font-bold text-white">FitMind está montando seu treino...</div></div>;
           return (
             <div className="h-full flex flex-col justify-center px-4 py-10">
               <h2 className="text-2xl font-bold text-white mb-8 text-center">Onde você vai treinar?</h2>
               <div className="space-y-4">
                  <button onClick={() => handleGenerateWorkout('gym')} className="w-full bg-surface border border-slate-700 p-6 rounded-2xl flex items-center gap-4 hover:border-primary transition-all"><div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center text-2xl"><FaBuilding /></div><div><h3 className="text-white font-bold text-lg">Academia</h3></div></button>
                  <button onClick={() => handleGenerateWorkout('home')} className="w-full bg-surface border border-slate-700 p-6 rounded-2xl flex items-center gap-4 hover:border-secondary transition-all"><div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center text-2xl"><FaHome /></div><div><h3 className="text-white font-bold text-lg">Em Casa</h3></div></button>
                  <Button variant="ghost" onClick={() => setShowManualWorkout(true)} className="w-full text-sm"><FaPlus className="mr-2"/> Registrar Treino Manual</Button>
               </div>
             </div>
           );
        }
        const currentDay = workoutPlan.days[activeSplitIndex < workoutPlan.days.length ? activeSplitIndex : 0];
        return (
          <div className="space-y-4 h-full flex flex-col">
            <div className="flex justify-between items-center flex-shrink-0">
              <div>
                <h2 className="text-xl font-bold text-white">{workoutPlan.name}</h2>
                <div className="text-xs text-slate-400 flex items-center gap-1">{workoutPlan.days.length} Dias</div>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" className="p-2 h-8 w-8 rounded-full border border-slate-700 bg-slate-800" onClick={handleShareWorkout}><FaShareAlt className="text-xs text-white" /></Button>
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {workoutPlan.days.map((day, idx) => (
                <button key={idx} onClick={() => setActiveSplitIndex(idx)} className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all border ${activeSplitIndex === idx ? 'bg-primary text-white border-primary' : 'bg-surface text-slate-400 border-slate-700'}`}>Treino {day.id}</button>
              ))}
            </div>
            <div className="space-y-3 overflow-y-auto flex-1 pb-4 pr-1">
              {currentDay.exercises.map((ex, i) => (
                <Card key={i} className="flex flex-col gap-3 border-l-4 border-secondary relative">
                  <div className="flex justify-between items-start"><h4 className="font-bold text-white text-lg w-3/4 leading-tight">{ex.name}</h4><span className="text-xs bg-slate-700 px-2 py-1 rounded text-slate-300">{ex.sets} x {ex.reps}</span></div>
                  <div className="flex justify-between items-center mt-1">
                    <button onClick={() => setSelectedTip(ex.tip)} className="flex items-center gap-1 text-xs text-slate-400 hover:text-primary bg-slate-800/50 px-2 py-1 rounded-lg"><FaLightbulb className="text-yellow-400" /> Ver Dica</button>
                    <div className="flex gap-2"><Input type="number" placeholder="kg" className="h-8 text-sm py-1 bg-dark border-slate-800 w-16 rounded" /></div>
                  </div>
                </Card>
              ))}
            </div>
            <div className="flex-shrink-0 pt-2">
               {isWorkoutRunning && <div className="mb-3 flex justify-center"><div className="bg-surface px-6 py-2 rounded-full border border-primary shadow-[0_0_15px_rgba(139,92,246,0.3)] animate-pulse"><span className="text-2xl font-mono font-black text-white flex items-center gap-2"><FaClock className="text-primary text-sm" /> {formatTime(workoutTimer)}</span></div></div>}
               <Button className={`w-full py-4 transition-all ${isWorkoutRunning ? 'bg-red-500 hover:bg-red-600' : 'bg-gradient-to-r from-primary to-secondary'}`} onClick={handleToggleWorkout} disabled={log.workoutCompleted && !isWorkoutRunning}>{log.workoutCompleted && !isWorkoutRunning ? 'Concluído ✓' : isWorkoutRunning ? 'FINALIZAR TREINO' : 'INICIAR TREINO'}</Button>
            </div>
          </div>
        );

      case Tab.CARDIO:
        if (cardioMode === 'selection') {
           return (
             <div className="h-full overflow-y-auto p-2">
               <h2 className="text-xl font-bold text-white mb-4">Escolha sua atividade</h2>
               <div className="space-y-6">
                 {/* GPS Activities */}
                 <div>
                   <h3 className="text-xs font-bold text-slate-400 uppercase mb-2">GPS Tracking (Ar Livre)</h3>
                   <div className="grid grid-cols-3 gap-3">
                      <button onClick={() => startCardio('running')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:border-primary active:scale-95 transition-all">
                        <FaRunning className="text-3xl text-primary mb-2"/>
                        <span className="text-xs font-bold text-white">Corrida</span>
                      </button>
                      <button onClick={() => startCardio('walking')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:border-secondary active:scale-95 transition-all">
                        <FaWalking className="text-3xl text-secondary mb-2"/>
                        <span className="text-xs font-bold text-white">Caminhada</span>
                      </button>
                      <button onClick={() => startCardio('cycling')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:border-orange-500 active:scale-95 transition-all">
                        <FaBicycle className="text-3xl text-orange-500 mb-2"/>
                        <span className="text-xs font-bold text-white">Bike</span>
                      </button>
                   </div>
                 </div>

                 {/* Manual Activities */}
                 <div>
                   <h3 className="text-xs font-bold text-slate-400 uppercase mb-2">Esportes (Entrada Manual)</h3>
                   <div className="grid grid-cols-3 gap-3">
                      <button onClick={() => startCardio('football')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:bg-slate-800 active:scale-95 transition-all">
                        <FaFutbol className="text-2xl text-white mb-2"/>
                        <span className="text-[10px] font-bold text-slate-300">Futebol</span>
                      </button>
                      <button onClick={() => startCardio('beachtennis')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:bg-slate-800 active:scale-95 transition-all">
                        <FaTableTennis className="text-2xl text-yellow-400 mb-2"/>
                        <span className="text-[10px] font-bold text-slate-300">Beach T.</span>
                      </button>
                      <button onClick={() => startCardio('swimming')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:bg-slate-800 active:scale-95 transition-all">
                        <FaSwimmer className="text-2xl text-blue-400 mb-2"/>
                        <span className="text-[10px] font-bold text-slate-300">Natação</span>
                      </button>
                      <button onClick={() => startCardio('crossfit')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:bg-slate-800 active:scale-95 transition-all">
                        <FaDumbbell className="text-2xl text-slate-300 mb-2"/>
                        <span className="text-[10px] font-bold text-slate-300">Crossfit</span>
                      </button>
                       <button onClick={() => startCardio('yoga')} className="flex flex-col items-center bg-surface border border-slate-700 p-4 rounded-xl hover:bg-slate-800 active:scale-95 transition-all">
                        <FaSpa className="text-2xl text-emerald-400 mb-2"/>
                        <span className="text-[10px] font-bold text-slate-300">Yoga</span>
                      </button>
                   </div>
                 </div>
               </div>
             </div>
           );
        }

        if (cardioMode === 'gps_active') {
           return (
             <div className="flex flex-col items-center justify-center h-full space-y-8 relative">
               {/* Animated Rings */}
               <div className="absolute w-72 h-72 bg-primary/10 rounded-full animate-ping"></div>
               <div className="absolute w-60 h-60 bg-secondary/10 rounded-full animate-pulse"></div>

               {/* Main Stats Circle */}
               <div className="relative z-10 w-64 h-64 bg-dark rounded-full border-4 border-primary flex flex-col items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.4)]">
                  <div className="text-6xl font-black text-white tabular-nums tracking-tighter">{formatTime(cardioTimer)}</div>
                  <div className="text-xs text-primary font-bold tracking-[0.3em] mt-2 animate-pulse">GPS ATIVO</div>
                  <div className="mt-4 text-3xl font-bold text-white">{cardioDistance.toFixed(2)} <span className="text-sm text-slate-400 font-normal">km</span></div>
               </div>

               {/* Secondary Stats */}
               <div className="grid grid-cols-2 gap-6 w-full px-4 z-10">
                  <div className="bg-surface/80 backdrop-blur p-4 rounded-2xl border border-slate-700 text-center">
                     <div className="text-2xl font-bold text-white">{formatPace(cardioTimer, cardioDistance)}</div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Ritmo (min/km)</div>
                  </div>
                   <div className="bg-surface/80 backdrop-blur p-4 rounded-2xl border border-slate-700 text-center">
                     <div className="text-2xl font-bold text-orange-500">{Math.round(cardioCalories)}</div>
                     <div className="text-[10px] text-slate-400 uppercase font-bold">Calorias</div>
                  </div>
               </div>

               {/* Controls */}
               <div className="w-full px-8 z-10">
                  <Button onClick={finishGpsCardio} className="w-full py-5 text-xl font-black bg-gradient-to-r from-rose-600 to-orange-600 shadow-lg shadow-rose-500/30">
                    <FaStop className="mr-2 text-sm" /> FINALIZAR
                  </Button>
               </div>
             </div>
           );
        }

        if (cardioMode === 'manual_input') {
           return (
              <Modal isOpen={true} onClose={resetCardio} title={`Registrar ${selectedCardioType}`}>
                 <div className="space-y-6">
                    <div className="text-center">
                       <div className="text-5xl mb-2">⏱️</div>
                       <p className="text-slate-300">Por quanto tempo você praticou?</p>
                    </div>
                    <div>
                       <Label>Duração (minutos)</Label>
                       <Input 
                          type="number" 
                          value={manualCardioMinutes} 
                          onChange={e => setManualCardioMinutes(Number(e.target.value))}
                          className="text-center text-2xl font-bold"
                        />
                    </div>
                    <div className="pt-4 flex gap-3">
                       <Button variant="secondary" onClick={resetCardio} className="flex-1">Cancelar</Button>
                       <Button onClick={finishManualCardio} className="flex-1">Confirmar</Button>
                    </div>
                 </div>
              </Modal>
           );
        }

        if (cardioMode === 'summary' && cardioResult) {
           return (
              <Modal isOpen={true} onClose={resetCardio} title="Resumo do Cardio">
                 <div className="text-center space-y-6 py-4">
                    <div className="w-24 h-24 mx-auto bg-gradient-to-br from-emerald-400 to-cyan-500 rounded-full flex items-center justify-center text-5xl shadow-lg shadow-emerald-500/30">
                       <FaTrophy className="text-white ml-1" />
                    </div>
                    <div>
                       <h2 className="text-2xl font-bold text-white capitalize">{cardioResult.type}</h2>
                       <p className="text-slate-400 text-sm">Ótimo trabalho! Continue assim.</p>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                       <div className="bg-dark p-3 rounded-xl border border-slate-800">
                          <div className="text-2xl font-bold text-white">
                             {cardioResult.distanceKm ? `${cardioResult.distanceKm.toFixed(2)} km` : `${cardioResult.durationMinutes} min`}
                          </div>
                          <div className="text-[10px] text-slate-500 uppercase font-bold">Volume</div>
                       </div>
                       <div className="bg-dark p-3 rounded-xl border border-slate-800">
                          <div className="text-2xl font-bold text-orange-500">{Math.round(cardioResult.caloriesBurned)}</div>
                          <div className="text-[10px] text-slate-500 uppercase font-bold">Calorias</div>
                       </div>
                    </div>

                    <Button onClick={handleShareCardio} className="w-full bg-blue-600 hover:bg-blue-500">
                       <FaShareAlt className="mr-2" /> Compartilhar Resultado
                    </Button>
                    <button onClick={resetCardio} className="text-slate-500 text-sm hover:text-white underline">Fechar</button>
                 </div>
              </Modal>
           );
        }
        return null;

      case Tab.DIET:
        return (
          <div className="space-y-4">
             {/* Stats Row */}
             <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
               <Card className="min-w-[150px] bg-gradient-to-br from-primary/20 to-surface border-primary/30">
                 <div className="text-[10px] text-primary font-bold mb-1 uppercase">Meta Diária</div>
                 <div className="text-2xl font-bold text-white">{Math.round(log.caloriesIn)} <span className="text-xs text-slate-400 font-normal">/ {dietPlan?.totalCalories || user.tdee}</span></div>
               </Card>
               <Card className="min-w-[100px] text-center"><div className="text-[10px] text-blue-400 font-bold mb-1">PROT</div><div className="font-bold text-white">{Math.round(log.protein)}g</div></Card>
               <Card className="min-w-[100px] text-center"><div className="text-[10px] text-green-400 font-bold mb-1">CARB</div><div className="font-bold text-white">{Math.round(log.carbs)}g</div></Card>
               <Card className="min-w-[100px] text-center"><div className="text-[10px] text-orange-400 font-bold mb-1">GORD</div><div className="font-bold text-white">{Math.round(log.fats)}g</div></Card>
             </div>

             {!dietPlan ? (
                <div className="text-center py-10 bg-surface/50 rounded-2xl border border-dashed border-slate-700">
                   <div className="text-5xl mb-4">🥗</div>
                   <h3 className="text-white font-bold mb-2">Nenhum plano ativo</h3>
                   <p className="text-slate-400 text-sm mb-6">Crie uma dieta personalizada para seus objetivos e restrições.</p>
                   <Button onClick={() => setShowDietWizard(true)} className="mx-auto">Criar Dieta com FitMind</Button>
                </div>
             ) : (
                <>
                  {/* Collapsible Plan Details */}
                  <div className="bg-slate-800/50 rounded-xl border border-slate-700 overflow-hidden">
                     <button onClick={() => setShowDietPlanDetails(!showDietPlanDetails)} className="w-full p-4 flex justify-between items-center bg-slate-800 hover:bg-slate-700 transition-colors">
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center text-green-400"><FaLeaf /></div>
                           <div className="text-left">
                              <div className="font-bold text-white text-sm">Seu Plano Alimentar</div>
                              <div className="text-[10px] text-slate-400">{dietPlan.totalCalories} kcal • {dietPreferences.budget} Custo</div>
                           </div>
                        </div>
                        {showDietPlanDetails ? <FaChevronUp /> : <FaChevronDown />}
                     </button>
                     {showDietPlanDetails && (
                        <div className="p-4 text-sm text-slate-300 bg-surface border-t border-slate-700">
                           <p className="mb-3 italic">"{dietPlan.analysis}"</p>
                           <div className="flex gap-4 text-xs text-slate-400">
                              <span>Refeições: {dietPreferences.mealsPerDay}</span>
                              <span>Horários: {dietPreferences.preferredTimes}</span>
                           </div>
                        </div>
                     )}
                  </div>

                  {/* Meal Slots */}
                  <div className="space-y-4 mt-4">
                     {dietPlan.slots.map((slot) => {
                        const consumedInSlot = log.meals.filter(m => m.slotId === slot.id).reduce((acc, curr) => acc + curr.calories, 0);
                        const percent = Math.min(100, (consumedInSlot / slot.targetCalories) * 100);
                        
                        return (
                           <div key={slot.id} className="bg-surface rounded-xl border border-slate-800 overflow-hidden">
                              {/* Slot Header */}
                              <div className="p-4 border-b border-slate-800/50 flex justify-between items-center bg-gradient-to-r from-slate-800 to-slate-900">
                                 <div>
                                    <div className="flex items-center gap-2">
                                       <span className="text-xs font-bold text-slate-400 bg-slate-700 px-1.5 rounded">{slot.time}</span>
                                       <h4 className="font-bold text-white">{slot.name}</h4>
                                    </div>
                                    <div className="text-xs text-slate-500 mt-1">Meta: {slot.targetCalories} kcal</div>
                                 </div>
                                 <div className="text-right">
                                    <div className={`font-black text-lg ${consumedInSlot > slot.targetCalories ? 'text-red-400' : 'text-emerald-400'}`}>{Math.round(consumedInSlot)}</div>
                                    <div className="text-[10px] font-bold text-slate-500 uppercase">Consumido</div>
                                 </div>
                              </div>

                              {/* Progress Bar */}
                              <div className="h-1 w-full bg-slate-800">
                                 <div className={`h-full transition-all ${consumedInSlot > slot.targetCalories ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${percent}%` }}></div>
                              </div>

                              {/* Suggested Menu */}
                              <div className="px-4 pt-3 pb-2">
                                  <div className="text-[10px] font-bold text-primary uppercase mb-2 tracking-wider opacity-80">Cardápio Sugerido FitMind</div>
                                  <ul className="space-y-1.5">
                                      {slot.suggestions && slot.suggestions.length > 0 ? slot.suggestions.map((item, idx) => (
                                          <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                                              <span className="text-primary mt-0.5">•</span>
                                              {item}
                                          </li>
                                      )) : (
                                          <li className="text-xs text-slate-500 italic">Nenhuma sugestão disponível</li>
                                      )}
                                  </ul>
                              </div>

                              {/* Logged Items Divider */}
                              <div className="h-[1px] bg-slate-800 mx-4 my-2"></div>

                              {/* Logged Items */}
                              <div className="px-4 pb-2 space-y-1">
                                 {log.meals.filter(m => m.slotId === slot.id).length > 0 ? (
                                    log.meals.filter(m => m.slotId === slot.id).map(meal => (
                                       <div key={meal.id} className="flex justify-between text-xs p-2 bg-slate-800/50 rounded text-slate-300">
                                          <span>{meal.name}</span>
                                          <span className="font-bold">{meal.calories}</span>
                                       </div>
                                    ))
                                 ) : (
                                    <div className="p-1 text-[10px] text-slate-500 italic">Nenhum alimento registrado</div>
                                 )}
                              </div>

                              {/* Actions */}
                              <div className="p-2 bg-slate-900/50 flex items-center justify-end gap-2">
                                 <button onClick={() => { setSelectedMealSlot(slot.id); setShowManualFood(true); }} className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600 text-white text-xs font-bold flex items-center gap-1"><FaPlus /> Manual</button>
                                 <label className="relative p-2 bg-slate-700 rounded-lg hover:bg-slate-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                                    <FaCamera /> Foto
                                    <input type="file" accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" onChange={(e) => { setSelectedMealSlot(slot.id); handleFoodScan(e); }} />
                                 </label>
                              </div>
                           </div>
                        );
                     })}
                  </div>
                </>
             )}
          </div>
        );
    }
  };

  return (
    <div className="flex flex-col h-full max-w-md mx-auto bg-dark shadow-2xl overflow-hidden relative font-sans">
      {notification && <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-accent text-white px-6 py-3 rounded-full shadow-2xl font-bold text-xs animate-bounce whitespace-nowrap border border-white/10">{notification}</div>}
      <header className="bg-surface/90 backdrop-blur-md px-4 py-3 sticky top-0 z-20 border-b border-slate-800 flex justify-between items-center">
         <FitMindLogo size="small" />
         <div className="flex items-center gap-2 bg-slate-800/50 rounded-full pl-3 pr-1 py-1 border border-slate-700">
            <div className="text-[10px] font-bold text-primary tracking-wide">NVL {user.level}</div>
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center text-[10px] font-bold text-white border border-slate-500 overflow-hidden">
              {user.avatar ? <img src={`data:image/jpeg;base64,${user.avatar}`} alt="U" className="w-full h-full object-cover" /> : (user.name.charAt(0) || 'U')}
            </div>
         </div>
      </header>
      <main className="flex-1 overflow-y-auto p-4 pb-24 scroll-smooth">{renderContent()}</main>
      
      {/* FitMind Pro Report Modal */}
      <Modal isOpen={showBioReport} onClose={() => setShowBioReport(false)} title="">
          <div className="pt-2">
             {/* Header */}
             <div className="flex items-center justify-between mb-6">
                <div>
                   <div className="flex items-center gap-2 text-primary mb-1">
                      <FaMedkit />
                      <span className="text-xs font-bold uppercase tracking-widest">Relatório FitMind Pro</span>
                   </div>
                   <h2 className="text-xl font-bold text-white">Composição Corporal</h2>
                   <p className="text-xs text-slate-400">{new Date().toLocaleDateString('pt-BR')}</p>
                </div>
                <div className="relative w-16 h-16 flex items-center justify-center">
                    <svg className="absolute w-full h-full rotate-[-90deg]" viewBox="0 0 36 36">
                      <path className="text-slate-700" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                      <path className="text-primary" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${user.latestBio?.score || 0}, 100`} />
                    </svg>
                    <span className="text-lg font-black text-white">{user.latestBio?.score || 0}</span>
                </div>
             </div>
             
             {user.latestBio && (
               <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar">
                  {/* Main Bars */}
                  <div className="bg-surface/50 p-4 rounded-xl border border-slate-700">
                     <BioBar label="Peso" metric={user.latestBio.weight} />
                     <BioBar label="Massa Muscular" metric={user.latestBio.muscleMass} />
                     <BioBar label="Massa Gorda" metric={user.latestBio.bodyFat} />
                  </div>

                  {/* Body Type Matrix (Simplified Visual) */}
                  <div className="flex gap-3">
                      <div className="flex-1 bg-surface/50 p-3 rounded-xl border border-slate-700 text-center">
                         <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Tipo Corporal</div>
                         <div className="text-primary font-bold">{user.latestBio.bodyType}</div>
                      </div>
                      <div className="flex-1 bg-surface/50 p-3 rounded-xl border border-slate-700 text-center">
                         <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">IMC</div>
                         <div className="text-white font-bold">{user.latestBio.bmi.value.toFixed(1)}</div>
                      </div>
                  </div>

                  {/* Detailed Grid */}
                  <div className="grid grid-cols-2 gap-3">
                     <div className="bg-slate-800 p-3 rounded-lg">
                        <div className="text-[10px] text-slate-400">Gordura Visceral</div>
                        <div className="text-lg font-bold text-white">{user.latestBio.visceralFat} <span className="text-[10px] font-normal">Nível</span></div>
                     </div>
                     <div className="bg-slate-800 p-3 rounded-lg">
                        <div className="text-[10px] text-slate-400">Taxa Metabólica</div>
                        <div className="text-lg font-bold text-white">{user.latestBio.bmr} <span className="text-[10px] font-normal">kcal</span></div>
                     </div>
                     <div className="bg-slate-800 p-3 rounded-lg">
                        <div className="text-[10px] text-slate-400">Massa Óssea</div>
                        <div className="text-lg font-bold text-white">{user.latestBio.boneMass} <span className="text-[10px] font-normal">kg</span></div>
                     </div>
                     <div className="bg-slate-800 p-3 rounded-lg">
                        <div className="text-[10px] text-slate-400">Idade Corporal</div>
                        <div className="text-lg font-bold text-white">{user.latestBio.metabolicAge} <span className="text-[10px] font-normal">anos</span></div>
                     </div>
                  </div>
                  
                  {/* Analysis Text */}
                  <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700/50">
                     <h4 className="text-xs font-bold text-primary uppercase mb-2">Análise Profissional</h4>
                     <p className="text-xs text-slate-300 leading-relaxed">{user.latestBio.analysis}</p>
                     
                     <h4 className="text-xs font-bold text-primary uppercase mt-4 mb-2">Recomendação</h4>
                     <p className="text-xs text-slate-300 leading-relaxed">{user.latestBio.recommendation}</p>
                  </div>
               </div>
             )}
             
             <div className="mt-4 pt-4 border-t border-slate-700">
                <Button onClick={() => setShowBioReport(false)} className="w-full text-sm">Fechar Relatório</Button>
             </div>
          </div>
      </Modal>

      {/* Manual Workout Modal */}
      <Modal isOpen={showManualWorkout} onClose={() => setShowManualWorkout(false)} title="Registrar Treino Manual">
        <div className="space-y-4">
          <div><Label>Tipo de Atividade</Label><Input value={manualWorkoutData.type} onChange={e => setManualWorkoutData({...manualWorkoutData, type: e.target.value})} placeholder="Ex: Futebol, Natação, Yoga" /></div>
          <div><Label>Duração (minutos)</Label><Input type="number" value={manualWorkoutData.duration} onChange={e => setManualWorkoutData({...manualWorkoutData, duration: Number(e.target.value)})} /></div>
          <div><Label>Intensidade</Label><select className="w-full bg-surface border border-slate-700 rounded-lg px-4 py-3 text-white" value={manualWorkoutData.intensity} onChange={e => setManualWorkoutData({...manualWorkoutData, intensity: e.target.value})}><option value="low">Baixa</option><option value="moderate">Moderada</option><option value="high">Alta</option></select></div>
          <Button onClick={handleManualWorkoutSubmit}>Registrar Atividade</Button>
        </div>
      </Modal>

      {/* Workout Tip Modal */}
      <Modal isOpen={!!selectedTip} onClose={() => setSelectedTip(null)} title="Dica Técnica">
        <div className="p-2 text-center">
           <div className="text-4xl mb-4 text-yellow-400 flex justify-center animate-bounce"><FaLightbulb /></div>
           <p className="text-slate-300 text-lg leading-relaxed font-medium">"{selectedTip}"</p>
           <div className="mt-6"><Button onClick={() => setSelectedTip(null)} variant="secondary" className="w-full text-sm">Entendi</Button></div>
        </div>
      </Modal>

      {/* Workout Finish Summary Modal */}
      <Modal isOpen={showWorkoutSummary} onClose={() => setShowWorkoutSummary(false)} title="Resumo do Treino">
        <div className="flex flex-col items-center justify-center space-y-4 p-2">
           <div className="w-20 h-20 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-4xl shadow-lg shadow-emerald-500/30 mb-2"><FaTrophy className="text-white" /></div>
           <h3 className="text-xl font-bold text-white text-center">Parabéns, {user.name.split(' ')[0]}!</h3>
           <div className="grid grid-cols-2 gap-3 w-full mt-4">
              <div className="bg-dark p-3 rounded-xl text-center border border-slate-800"><div className="text-2xl font-bold text-white">{finishedSessionData?.durationMinutes}m</div><div className="text-[10px] text-slate-500 uppercase font-bold">Tempo Total</div></div>
              <div className="bg-dark p-3 rounded-xl text-center border border-slate-800"><div className="text-2xl font-bold text-orange-400">{finishedSessionData?.caloriesBurned}</div><div className="text-[10px] text-slate-500 uppercase font-bold">Calorias</div></div>
           </div>
           <Button onClick={handleShareWorkoutResult} className="w-full mt-4 bg-blue-600 hover:bg-blue-500"><FaShareAlt className="mr-2" /> Compartilhar Resultado</Button>
        </div>
      </Modal>

      {/* DIET WIZARD MODAL */}
      <Modal isOpen={showDietWizard} onClose={() => setShowDietWizard(false)} title="Criar Plano Alimentar">
         <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            <div>
               <Label>Refeições por dia</Label>
               <div className="flex gap-2">
                  {[3, 4, 5, 6].map(num => (
                     <button key={num} onClick={() => setDietPreferences({...dietPreferences, mealsPerDay: num})} className={`flex-1 p-2 rounded border ${dietPreferences.mealsPerDay === num ? 'bg-primary border-primary text-white' : 'bg-slate-800 border-slate-700 text-slate-400'}`}>{num}</button>
                  ))}
               </div>
            </div>
            <div>
               <Label>Orçamento Diário</Label>
               <select className="w-full bg-surface border border-slate-700 rounded-lg px-4 py-3 text-white" value={dietPreferences.budget} onChange={(e:any) => setDietPreferences({...dietPreferences, budget: e.target.value})}>
                  <option value="low">Baixo (Econômico)</option>
                  <option value="medium">Médio</option>
                  <option value="high">Alto (Premium)</option>
               </select>
            </div>
             <div>
               <Label>Alergias / Restrições</Label>
               <Input value={dietPreferences.allergies} onChange={e => setDietPreferences({...dietPreferences, allergies: e.target.value})} placeholder="Ex: Lactose, Amendoim..." />
            </div>
             <div>
               <Label>Horários Preferidos</Label>
               <Input value={dietPreferences.preferredTimes} onChange={e => setDietPreferences({...dietPreferences, preferredTimes: e.target.value})} placeholder="Ex: 08:00, 12:00, 19:00" />
            </div>
            <Button onClick={handleGenerateDiet} disabled={loading}>{loading ? 'Gerando com FitMind...' : 'Gerar Dieta Personalizada'}</Button>
         </div>
      </Modal>
      
      {/* Manual Food Entry Modal */}
      <Modal isOpen={showManualFood} onClose={() => { setShowManualFood(false); setManualFoodData({ name: '', quantity: '', calories: 0, protein: 0, carbs: 0, fat: 0, isCalculated: false }); }} title="Registrar Alimento">
         <div className="space-y-4">
            {!manualFoodData.isCalculated ? (
               <>
                 <div><Label>O que você comeu?</Label><Input value={manualFoodData.name} onChange={e => setManualFoodData({...manualFoodData, name: e.target.value})} placeholder="Ex: Arroz com Feijão, Tapioca, etc." /></div>
                 <div><Label>Quantidade ou Peso</Label><Input value={manualFoodData.quantity} onChange={e => setManualFoodData({...manualFoodData, quantity: e.target.value})} placeholder="Ex: 200g, 1 prato, 2 colheres..." /></div>
                 <Button onClick={handleCalculateFoodMacros} disabled={loading || !manualFoodData.name || !manualFoodData.quantity}>
                    {loading ? <><div className="animate-spin mr-2">💠</div>Calculando...</> : <><FaCalculator className="mr-2"/> Calcular com FitMind</>}
                 </Button>
               </>
            ) : (
               <>
                 <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700 mb-2">
                   <h4 className="text-white font-bold text-lg mb-1 capitalize">{manualFoodData.name}</h4>
                   <div className="text-xs text-slate-400">{manualFoodData.quantity}</div>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div><Label>Calorias (kcal)</Label><Input type="number" value={manualFoodData.calories} readOnly /></div>
                    <div><Label>Proteína (g)</Label><Input type="number" value={manualFoodData.protein} readOnly /></div>
                    <div><Label>Carbo (g)</Label><Input type="number" value={manualFoodData.carbs} readOnly /></div>
                    <div><Label>Gordura (g)</Label><Input type="number" value={manualFoodData.fat} readOnly /></div>
                 </div>
                 <div className="flex gap-2 pt-2">
                    <Button variant="secondary" onClick={() => setManualFoodData(prev => ({...prev, isCalculated: false}))} className="flex-1">Voltar</Button>
                    <Button onClick={handleManualFoodSubmit} className="flex-[2]">Confirmar e Adicionar</Button>
                 </div>
               </>
            )}
         </div>
      </Modal>

      <nav className="bg-surface/90 backdrop-blur-xl border-t border-slate-800 fixed bottom-0 w-full max-w-md z-30 px-2 pb-safe shadow-[0_-10px_40px_rgba(0,0,0,0.3)]">
        <div className="flex justify-around items-center h-16">
           <NavBtn active={activeTab === Tab.DASHBOARD} onClick={() => setActiveTab(Tab.DASHBOARD)} icon={<FaChartLine />} label="Evolução" />
           <NavBtn active={activeTab === Tab.WORKOUT} onClick={() => setActiveTab(Tab.WORKOUT)} icon={<FaDumbbell />} label="Treino" />
           <NavBtn active={activeTab === Tab.CARDIO} onClick={() => setActiveTab(Tab.CARDIO)} icon={<FaRunning />} label="Cardio" />
           <NavBtn active={activeTab === Tab.DIET} onClick={() => setActiveTab(Tab.DIET)} icon={<FaUtensils />} label="Dieta" />
           <NavBtn active={activeTab === Tab.PROFILE} onClick={() => setActiveTab(Tab.PROFILE)} icon={<FaUserAstronaut />} label="Perfil" />
        </div>
      </nav>
    </div>
  );
};

const NavBtn = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center justify-center w-full h-full transition-all duration-300 group ${active ? 'text-primary translate-y-[-2px]' : 'text-slate-500 hover:text-slate-300'}`}>
    <div className={`text-xl mb-1 transition-transform duration-300 ${active ? 'scale-110 drop-shadow-[0_0_8px_rgba(139,92,246,0.5)]' : ''}`}>{icon}</div>
    <span className={`text-[9px] font-bold tracking-wide ${active ? 'opacity-100' : 'opacity-70'}`}>{label}</span>
    {active && <div className="absolute bottom-1 w-1 h-1 bg-primary rounded-full"></div>}
  </button>
);

export default App;
