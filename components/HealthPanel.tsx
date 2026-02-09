import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { HealthStats } from '../types';
import { Activity, Heart, Zap, Coffee, Sparkles, Trophy, Star } from 'lucide-react';

interface HealthPanelProps {
  stats: HealthStats;
  level: number;
  experience: number;
  maxExperience: number;
}

const HealthPanel: React.FC<HealthPanelProps> = ({ stats, level, experience, maxExperience }) => {
  const data = [
    { name: 'Hunger', value: stats.hunger, color: '#f87171', icon: <Coffee size={14}/> },
    { name: 'Energy', value: stats.energy, color: '#fbbf24', icon: <Zap size={14}/> },
    { name: 'Happy', value: stats.happiness, color: '#34d399', icon: <Heart size={14}/> },
    { name: 'Clean', value: stats.cleanliness, color: '#60a5fa', icon: <Sparkles size={14}/> },
  ];

  const expPercentage = (experience / maxExperience) * 100;

  return (
    <div className="glass-panel p-4 rounded-2xl w-full h-full flex flex-col gap-4">
      {/* Progression Section */}
      <div className="bg-indigo-600/10 p-3 rounded-xl border border-indigo-200/50">
        <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
                <div className="bg-indigo-600 p-1.5 rounded-lg text-white">
                    <Trophy size={14} />
                </div>
                <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider">Level {level}</span>
            </div>
            <span className="text-[10px] font-bold text-indigo-600">{experience}/{maxExperience} EXP</span>
        </div>
        <div className="w-full h-2 bg-indigo-200 rounded-full overflow-hidden">
            <div 
                className="h-full bg-indigo-600 transition-all duration-1000 ease-out shadow-[0_0_8px_rgba(79,70,229,0.5)]" 
                style={{ width: `${expPercentage}%` }}
            />
        </div>
      </div>

      <div className="flex items-center gap-2 text-gray-700">
        <Activity className="w-4 h-4" />
        <h3 className="font-black text-sm uppercase tracking-tighter">Status Monitor</h3>
      </div>

      <div className="flex-1 w-full min-h-[140px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20 }}>
            <XAxis type="number" hide domain={[0, 100]} />
            <YAxis 
                type="category" 
                dataKey="name" 
                tick={{ fontSize: 10, fontWeight: 'bold', fill: '#4b5563' }} 
                width={50}
            />
            <Tooltip 
                cursor={{fill: 'rgba(0,0,0,0.02)'}}
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', fontSize: '10px' }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={12}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      
      <div className="grid grid-cols-2 gap-2">
        {data.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2 text-[10px] text-gray-600 bg-white/50 p-2 rounded-lg border border-gray-100">
                <div className="flex items-center gap-1.5">
                    <span style={{color: item.color}}>{item.icon}</span>
                    <span className="font-medium">{item.name}</span>
                </div>
                <span className="font-bold">{Math.round(item.value)}%</span>
            </div>
        ))}
      </div>
    </div>
  );
};

export default HealthPanel;