import React from 'react';

export const Button: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'outline' | 'ghost' }> = ({ className = '', variant = 'primary', ...props }) => {
  const baseStyle = "px-4 py-3 rounded-xl font-semibold transition-all active:scale-95 flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-primary text-white shadow-lg shadow-primary/20",
    secondary: "bg-surface text-white border border-slate-700",
    outline: "border-2 border-primary text-primary",
    ghost: "bg-transparent text-slate-400 hover:text-white"
  };
  return <button className={`${baseStyle} ${variants[variant]} ${className}`} {...props} />;
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input className="w-full bg-surface border border-slate-700 rounded-lg px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-primary transition-colors" {...props} />
);

export const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{children}</label>
);

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`bg-surface rounded-2xl p-5 border border-slate-800/50 shadow-sm ${className}`}>{children}</div>
);

export const StatCard: React.FC<{ title: string; value: string | number; unit?: string; icon?: React.ReactNode; color?: string }> = ({ title, value, unit, icon, color = 'text-primary' }) => (
  <div className="bg-surface/50 rounded-xl p-4 border border-slate-700/50 flex flex-col items-center justify-center text-center">
    {icon && <div className="mb-2 text-2xl">{icon}</div>}
    <div className={`text-2xl font-bold ${color}`}>{value}<span className="text-sm text-slate-400 ml-1">{unit}</span></div>
    <div className="text-xs text-slate-500 font-medium uppercase">{title}</div>
  </div>
);

export const ProgressBar: React.FC<{ current: number; max: number; label?: string; level?: number }> = ({ current, max, label, level }) => {
  const percentage = Math.min(100, (current / max) * 100);
  return (
    <div className="w-full">
      <div className="flex justify-between text-xs font-bold mb-1">
        <span className="text-slate-300">{label ? label : `Level ${level}`}</span>
        <span className="text-primary">{current} / {max} XP</span>
      </div>
      <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden">
        <div 
          className="h-full bg-gradient-to-r from-primary to-secondary transition-all duration-500" 
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};

export const Badge: React.FC<{ name: string; icon: string; unlocked: boolean }> = ({ name, icon, unlocked }) => (
  <div className={`flex flex-col items-center p-2 rounded-lg border ${unlocked ? 'bg-surface border-primary/30 opacity-100' : 'bg-transparent border-slate-800 opacity-40 grayscale'}`}>
    <div className="text-2xl mb-1">{icon}</div>
    <div className="text-[10px] font-bold text-center leading-tight">{name}</div>
  </div>
);

export const Modal: React.FC<{ isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-surface w-full max-w-sm rounded-2xl border border-slate-700 p-6 relative animate-in fade-in zoom-in duration-200">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white">✕</button>
        <h3 className="text-xl font-bold text-white mb-4">{title}</h3>
        {children}
      </div>
    </div>
  );
};

export const LineChart: React.FC<{ data: number[]; labels: string[] }> = ({ data, labels }) => {
  if (data.length < 2) return <div className="h-40 flex items-center justify-center text-xs text-slate-500">Dados insuficientes para gráfico</div>;

  const height = 150;
  const width = 300;
  const padding = 20;
  
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;

  // Generate points
  const points = data.map((val, i) => {
    const x = (i / (data.length - 1)) * (width - padding * 2) + padding;
    const y = height - ((val - min) / range) * (height - padding * 2) - padding;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {/* Grid lines */}
        <line x1={padding} y1={padding} x2={width-padding} y2={padding} stroke="#334155" strokeDasharray="4" />
        <line x1={padding} y1={height-padding} x2={width-padding} y2={height-padding} stroke="#334155" strokeDasharray="4" />
        
        {/* The Line */}
        <polyline 
          points={points} 
          fill="none" 
          stroke="url(#gradientLine)" 
          strokeWidth="3" 
          strokeLinecap="round" 
          strokeLinejoin="round"
        />
        
        {/* Gradients */}
        <defs>
          <linearGradient id="gradientLine" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>

        {/* Points */}
        {data.map((val, i) => {
           const x = (i / (data.length - 1)) * (width - padding * 2) + padding;
           const y = height - ((val - min) / range) * (height - padding * 2) - padding;
           return (
             <g key={i}>
               <circle cx={x} cy={y} r="4" fill="#1e293b" stroke="#06b6d4" strokeWidth="2" />
               <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fill="white" fontWeight="bold">{val}</text>
               <text x={x} y={height - 5} textAnchor="middle" fontSize="8" fill="#64748b">{labels[i]}</text>
             </g>
           );
        })}
      </svg>
    </div>
  );
};