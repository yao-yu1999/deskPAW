import React, { useEffect, useState } from 'react';
import { PetMood } from '../types';
import { Heart, Star, Sparkles, Utensils, Brush, ShowerHead, Gift, BrainCircuit } from 'lucide-react';

interface PetViewProps {
  imageSrc: string | null;
  mood: PetMood;
  onClick: () => void;
  isRealPetDetected: boolean;
  isRealAnimalDetected?: boolean;
  interactionType?: 'feed' | 'groom' | 'clean' | 'play' | null;
  isProcessing?: boolean; 
}

interface Particle {
  id: number;
  x: number;
  type: 'heart' | 'star' | 'sparkle' | 'food' | 'bubble';
}

const PetView: React.FC<PetViewProps> = ({ 
  imageSrc, 
  mood, 
  onClick, 
  isRealPetDetected, 
  isRealAnimalDetected,
  interactionType,
  isProcessing
}) => {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    let interval: any;
    
    if (interactionType) {
      const typeMap: Record<string, Particle['type']> = {
        feed: 'food',
        groom: 'heart',
        clean: 'bubble',
        play: 'star'
      };
      
      const newParticles: Particle[] = Array.from({ length: 6 }).map((_, i) => ({
        id: Date.now() + i,
        x: Math.random() * 120 - 60,
        type: typeMap[interactionType] || 'sparkle'
      }));
      setParticles(prev => [...prev, ...newParticles]);
      
      setTimeout(() => {
        setParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id)));
      }, 1200);
    }

    if (isRealPetDetected) {
       interval = setInterval(() => {
          const p: Particle = {
            id: Date.now(),
            x: Math.random() * 100 - 50,
            type: 'heart'
          };
          setParticles(prev => [...prev, p]);
          setTimeout(() => setParticles(prev => prev.filter(x => x.id !== p.id)), 1200);
       }, 400);
    }

    return () => clearInterval(interval);
  }, [interactionType, isRealPetDetected]);

  const getMoodEmoji = () => {
    if (isProcessing) return "🤔";
    switch (mood) {
      case PetMood.HAPPY: return "😺";
      case PetMood.HUNGRY: return "😿";
      case PetMood.SLEEPY: return "💤";
      case PetMood.EXCITED: return "🤩";
      default: return "🐱";
    }
  };

  const getAnimationClass = () => {
    if (interactionType === 'feed') return 'scale-110';
    if (interactionType === 'groom') return 'animate-wiggle';
    if (interactionType === 'clean') return 'animate-spin-once';
    if (interactionType === 'play') return 'animate-jump-high';
    if (isProcessing) return 'scale-95 animate-pulse';
    if (isRealPetDetected) return 'animate-jump-high';
    if (isRealAnimalDetected) return 'animate-flip-pet';
    return 'scale-100';
  };

  const renderParticle = (p: Particle) => {
    const style = { left: `calc(50% + ${p.x}px)`, bottom: '30%' };
    switch (p.type) {
      case 'heart': return <Heart key={p.id} className="particle text-pink-500" size={24} style={style} fill="currentColor" />;
      case 'star': return <Star key={p.id} className="particle text-yellow-400" size={24} style={style} fill="currentColor" />;
      case 'food': return <Utensils key={p.id} className="particle text-orange-400" size={24} style={style} />;
      case 'bubble': return <div key={p.id} className="particle w-5 h-5 rounded-full border-2 border-blue-300 bg-blue-100/50" style={style} />;
      default: return <Sparkles key={p.id} className="particle text-indigo-400" size={24} style={style} />;
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center">
      {particles.map(renderParticle)}

      <div 
        onClick={onClick}
        className={`
          relative w-48 h-48 md:w-64 md:h-64 cursor-pointer transition-all duration-300 transform
          ${isRealPetDetected ? 'pet-glow' : ''}
          ${getAnimationClass()}
          hover:scale-105 active:scale-95
          ${mood === PetMood.SLEEPY ? 'opacity-90 grayscale-[30%]' : 'opacity-100'}
        `}
      >
        {isProcessing && (
           <div className="absolute -inset-4 border-4 border-dashed border-indigo-400/60 rounded-full animate-spin-slow"></div>
        )}

        {imageSrc ? (
          <img 
            src={imageSrc} 
            alt="Virtual Pet" 
            className={`
               w-full h-full object-cover rounded-full shadow-2xl border-4 select-none transition-all duration-500
               ${isProcessing ? 'border-indigo-400 ring-4 ring-indigo-400/20' : isRealPetDetected ? 'border-pink-500 ring-8 ring-pink-500/20' : 'border-white'}
               ${interactionType ? 'brightness-110 contrast-110' : ''}
            `}
            draggable={false}
          />
        ) : (
          <div className="w-full h-full bg-gray-200 rounded-full flex items-center justify-center animate-pulse border-4 border-white shadow-lg">
            <span className="text-gray-400 text-xs">Loading...</span>
          </div>
        )}
        
        <div className={`
          absolute -top-3 -right-3 bg-white rounded-full w-12 h-12 flex items-center justify-center text-2xl animate-bounce shadow-xl border border-gray-100 transition-transform duration-500 z-10
          ${isProcessing ? 'scale-125 bg-indigo-50 border-indigo-200' : isRealPetDetected ? 'ring-4 ring-pink-400 scale-125' : ''}
        `}>
          {getMoodEmoji()}
        </div>

        {isRealPetDetected && (
           <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-full h-full bg-pink-400/30 rounded-full animate-ping"></div>
           </div>
        )}
      </div>
      
      {(isRealPetDetected || isRealAnimalDetected || isProcessing) && (
        <div className={`
          absolute -bottom-12 px-5 py-2 text-xs font-black rounded-full animate-pulse shadow-2xl whitespace-nowrap z-20 border border-white/50 backdrop-blur-md flex items-center gap-2
          ${isProcessing ? 'bg-indigo-600 text-white' : 'bg-pink-600 text-white'}
        `}>
          {isProcessing && <BrainCircuit size={14} className="animate-spin" />}
          {isProcessing ? "I'm thinking hard..." : "A new friend! Excited! ✨"}
        </div>
      )}
    </div>
  );
};

export default PetView;