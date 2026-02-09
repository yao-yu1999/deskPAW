import React from 'react';
import { UserMode } from '../types';
import { Utensils, Brush, ShowerHead, Gift, Mic, Lock } from 'lucide-react';

interface ControlPanelProps {
  userMode: UserMode;
  onFeed: () => void;
  onGroom: () => void;
  onClean: () => void;
  onPlay: () => void;
  onAccompany: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ 
  userMode, 
  onFeed, 
  onGroom, 
  onClean, 
  onPlay,
  onAccompany
}) => {
  const isGuest = userMode === UserMode.GUEST;

  const ActionButton = ({ onClick, icon, label, colorClass, disabled = false }: any) => (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        flex flex-col items-center justify-center p-3 rounded-xl transition-all duration-200
        ${disabled 
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
            : `bg-white hover:bg-gray-50 text-gray-700 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0`
        }
      `}
    >
      <div className={`p-2 rounded-full mb-1 ${disabled ? 'bg-gray-300' : colorClass} text-white`}>
        {icon}
      </div>
      <span className="text-xs font-medium">{label}</span>
      {disabled && isGuest && <Lock size={10} className="mt-1" />}
    </button>
  );

  return (
    <div className="glass-panel p-4 rounded-2xl w-full">
      <h3 className="font-bold text-lg text-gray-700 mb-4 px-2">Actions</h3>
      <div className="grid grid-cols-5 gap-3">
        <ActionButton 
            onClick={onFeed} 
            icon={<Utensils size={18} />} 
            label="Feed" 
            colorClass="bg-red-400" 
            disabled={isGuest} 
        />
        <ActionButton 
            onClick={onGroom} 
            icon={<Brush size={18} />} 
            label="Groom" 
            colorClass="bg-purple-400" 
            disabled={isGuest} 
        />
        <ActionButton 
            onClick={onClean} 
            icon={<ShowerHead size={18} />} 
            label="Clean" 
            colorClass="bg-blue-400" 
            disabled={isGuest} 
        />
        <ActionButton 
            onClick={onPlay} 
            icon={<Gift size={18} />} 
            label="Play" 
            colorClass="bg-yellow-400" 
            disabled={false} // Guests can play virtually
        />
        <ActionButton 
            onClick={onAccompany} 
            icon={<Mic size={18} />} 
            label="Accompany" 
            colorClass="bg-green-400" 
            disabled={false} 
        />
      </div>
      {isGuest && (
        <div className="mt-3 text-center text-xs text-gray-500 bg-gray-100/50 p-2 rounded-lg">
          Guest Mode: Physical care actions are disabled to protect the pet.
        </div>
      )}
    </div>
  );
};

export default ControlPanel;