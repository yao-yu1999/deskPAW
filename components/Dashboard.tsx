import React, { useState, useEffect, useRef, useLayoutEffect, useCallback } from 'react';
import { UserMode, PetProfile, HealthStats, PetMood, ActivityLog } from '../types';
import { INITIAL_HEALTH } from '../constants';
import * as GeminiService from '../services/geminiService';
import * as TtsService from '../services/ttsService';

import PetView from './PetView';
import HealthPanel from './HealthPanel';
import ControlPanel from './ControlPanel';
import WebcamMonitor from './WebcamMonitor';
import { LogOut, Volume2, Move, Loader2, Activity, Camera, Zap, Send, Eye, Heart, Target, BrainCircuit, Ban, Sparkles, Clock } from 'lucide-react';

const decode = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const decodeAudioData = async (
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> => {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
};

interface DashboardProps {
  userMode: UserMode;
  petProfile: PetProfile;
  initialHealth: HealthStats;
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ userMode, petProfile, initialHealth, onLogout }) => {
  const [currentProfile, setCurrentProfile] = useState<PetProfile>(petProfile);
  const [health, setHealth] = useState<HealthStats>(initialHealth);
  const [isHumanDetected, setIsHumanDetected] = useState(false);
  const [isRealAnimalDetected, setIsRealAnimalDetected] = useState(false);
  const [localDetectedObjects, setLocalDetectedObjects] = useState<string[]>([]);
  const [isQuotaExhausted, setIsQuotaExhausted] = useState(false);
  const [activeTab, setActiveTab] = useState<'NONE' | 'HEALTH' | 'ACTIONS' | 'TTS'>('NONE');
  const [ttsInput, setTtsInput] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  
  const [interactionType, setInteractionType] = useState<'feed' | 'groom' | 'clean' | 'play' | null>(null);
  const [popupText, setPopupText] = useState<{ text: string, visible: boolean }>({ text: '', visible: false });
  
  const detectionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAiAnalysisRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);

  const petContainerRef = useRef<HTMLDivElement>(null);
  const positionRef = useRef({ x: window.innerWidth / 2 - 150, y: window.innerHeight / 2 - 200 });
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  // Persistence of profile
  useEffect(() => {
    localStorage.setItem('desktop_pet_profile', JSON.stringify(currentProfile));
  }, [currentProfile]);

  useEffect(() => {
    const decayInterval = setInterval(() => {
      setHealth(prev => ({
        hunger: Math.max(0, prev.hunger - 0.5),
        energy: Math.max(0, prev.energy - 0.3),
        happiness: Math.max(0, prev.happiness - 0.4),
        cleanliness: Math.max(0, prev.cleanliness - 0.2),
      }));
    }, 15000); 
    return () => clearInterval(decayInterval);
  }, []);

  const updatePosition = useCallback((x: number, y: number) => {
    if (petContainerRef.current) {
        petContainerRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        positionRef.current = { x, y };
    }
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('textarea')) return;
    isDraggingRef.current = true;
    if (petContainerRef.current) {
        const rect = petContainerRef.current.getBoundingClientRect();
        dragOffsetRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
  };

  const handleWindowMouseMove = (e: MouseEvent) => {
    if (!isDraggingRef.current) return;
    updatePosition(e.clientX - dragOffsetRef.current.x, e.clientY - dragOffsetRef.current.y);
  };

  const handleWindowMouseUp = () => {
    isDraggingRef.current = false;
    window.removeEventListener('mousemove', handleWindowMouseMove);
    window.removeEventListener('mouseup', handleWindowMouseUp);
  };

  useLayoutEffect(() => {
     updatePosition(positionRef.current.x, positionRef.current.y);
  });

  const getMood = (): PetMood => {
    // Excited when another cat is seen
    if (isRealAnimalDetected || localDetectedObjects.includes('cat')) return PetMood.EXCITED;
    if (isSpeaking) return PetMood.HAPPY;
    if (isHumanDetected || localDetectedObjects.includes('person')) return PetMood.HAPPY;
    if (health.energy < 20) return PetMood.SLEEPY;
    if (health.hunger < 20) return PetMood.HUNGRY;
    return PetMood.NEUTRAL;
  };

  const showPopup = (text: string) => {
    setPopupText({ text, visible: true });
    setTimeout(() => {
        if (isMountedRef.current) setPopupText(p => ({ ...p, visible: false }));
    }, 2500);
  };

  const gainExperience = (amount: number) => {
    setCurrentProfile(prev => {
        let newExp = prev.experience + amount;
        let newLevel = prev.level;
        let newMaxExp = prev.maxExperience;

        if (newExp >= newMaxExp) {
            newExp -= newMaxExp;
            newLevel += 1;
            newMaxExp = Math.floor(newMaxExp * 1.5);
            showPopup(`Level Up! LV.${newLevel} ✨`);
        }

        return {
            ...prev,
            level: newLevel,
            experience: newExp,
            maxExperience: newMaxExp
        };
    });
  };

  const handleAction = (action: 'feed' | 'groom' | 'clean' | 'play') => {
    setInteractionType(action);
    setTimeout(() => setInteractionType(null), 1000);
    
    gainExperience(15);

    setHealth(prev => {
      switch (action) {
        case 'feed': return { ...prev, hunger: Math.min(100, prev.hunger + 15), energy: Math.min(100, prev.energy + 5) };
        case 'groom': return { ...prev, cleanliness: Math.min(100, prev.cleanliness + 10), happiness: Math.min(100, prev.happiness + 5) };
        case 'clean': return { ...prev, cleanliness: Math.min(100, prev.cleanliness + 20) };
        case 'play': return { ...prev, happiness: Math.min(100, prev.happiness + 15), energy: Math.max(0, prev.energy - 10) };
        default: return prev;
      }
    });
  };

  const handleFrameCapture = useCallback(async (base64: string, motionDetected: boolean) => {
    if (!showWebcam || isQuotaExhausted || isProcessing) return;
    
    const now = Date.now();
    if (now - lastAiAnalysisRef.current < 10000) return;

    if (motionDetected && base64) {
        setIsProcessing(true);
        lastAiAnalysisRef.current = now;
        try {
          const result = await GeminiService.detectPetInFrame(base64);
          if (!isMountedRef.current) return;

          if (result.petDetected && result.petType === 'cat') {
            setIsRealAnimalDetected(true);
            showPopup("Analysis: A cat is looking at me! 🐾");
            gainExperience(10);
            setHealth(h => ({ ...h, happiness: Math.min(100, h.happiness + 15) }));
          } else if (result.humanDetected) {
            setIsHumanDetected(true);
            showPopup("Analysis: Human detected ✨");
            gainExperience(5);
            setHealth(h => ({ ...h, happiness: Math.min(100, h.happiness + 5) }));
          }

          if (detectionTimeoutRef.current) clearTimeout(detectionTimeoutRef.current);
          detectionTimeoutRef.current = setTimeout(() => {
             if (isMountedRef.current) {
                setIsHumanDetected(false);
                setIsRealAnimalDetected(false);
             }
          }, 8000);
        } catch (err: any) {
          if (err?.message?.includes("429")) setIsQuotaExhausted(true);
        } finally {
          setIsProcessing(false);
        }
    }
  }, [showWebcam, isQuotaExhausted, isProcessing]);

  const handleLocalDetect = useCallback((objects: any[]) => {
      const detectedClasses = objects.map(o => o.class);
      setLocalDetectedObjects(detectedClasses);
  }, []);

  const handleSpeakTts = async () => {
    if (!ttsInput.trim() || isSpeaking) return;
    setIsSpeaking(true);
    setIsProcessing(true);
    gainExperience(2);
    try {
      const audioResult = await TtsService.generateCustomSpeech(ttsInput.trim(), null, null, currentProfile.elevenLabsVoiceId);
      if (audioResult && audioResult.data) {
          if (audioResult.format === 'pcm') {
            if (!audioContextRef.current) {
                audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            }
            const ctx = audioContextRef.current;
            const bytes = decode(audioResult.data);
            const buffer = await decodeAudioData(bytes, ctx, 24000, 1);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.onended = () => setIsSpeaking(false);
            source.start();
          } else {
            const audio = new Audio(`data:audio/${audioResult.format};base64,${audioResult.data}`);
            audio.onended = () => setIsSpeaking(false);
            audio.play().catch(e => {
                console.error("Audio play failed:", e);
                setIsSpeaking(false);
            });
          }
      } else { 
          setIsSpeaking(false); 
      }
    } catch (err) {
      console.error("Speech generation error:", err);
      setIsSpeaking(false);
    } finally { 
      setIsProcessing(false); 
    }
  };

  const renderVisionMonitor = () => {
    let content, icon, bgColor = "bg-black/70";
    
    if (isQuotaExhausted) {
      content = "Analysis Quota Exhausted";
      icon = <Ban size={12} className="text-red-400" />;
      bgColor = "bg-red-950/90";
    } else if (!showWebcam) {
      content = "Vision Standby";
      icon = <Eye size={12} className="text-gray-400" />;
    } else if (isProcessing) {
      content = "AI Cloud Analyzing...";
      icon = <Sparkles size={12} className="text-yellow-400 animate-spin" />;
      bgColor = "bg-indigo-900/90";
    } else if (isRealAnimalDetected || localDetectedObjects.includes('cat')) {
      content = "Target: Cat Detected";
      icon = <Heart size={12} className="text-pink-400 animate-pulse" />;
      bgColor = "bg-pink-950/80";
    } else if (localDetectedObjects.length > 0) {
      content = `Perceiving: ${localDetectedObjects[0]}`;
      icon = <Target size={12} className="text-green-400 animate-spin-slow" />;
      bgColor = "bg-green-950/80";
    } else {
      content = "Live Monitoring...";
      icon = <BrainCircuit size={12} className="text-indigo-400 animate-pulse" />;
    }

    return (
      <div className={`flex items-center gap-2.5 px-4 py-2 rounded-full border shadow-2xl backdrop-blur-xl transition-all duration-500 ${bgColor} border-white/20 text-white text-[10px] font-black tracking-widest uppercase`}>
        {icon}
        <span>{content}</span>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none">
       {/* Global Popups */}
       <div className={`fixed top-1/4 left-1/2 -translate-x-1/2 z-[100] transition-all duration-500 pointer-events-none ${popupText.visible ? 'scale-100 opacity-100 translate-y-0' : 'scale-50 opacity-0 translate-y-10'}`}>
          <div className="px-10 py-5 rounded-3xl text-2xl font-black shadow-[0_20px_50px_rgba(79,70,229,0.3)] border-4 bg-indigo-600 border-white text-white text-center">
             {popupText.text}
          </div>
       </div>

       <div className="pointer-events-auto">
         <WebcamMonitor 
            isActive={showWebcam} 
            isProcessing={isProcessing}
            onFrameCapture={handleFrameCapture}
            onLocalDetect={handleLocalDetect}
         />
       </div>

       <div ref={petContainerRef} onMouseDown={handleMouseDown} className="absolute flex flex-col items-center pointer-events-auto cursor-grab" style={{ left: 0, top: 0, zIndex: 50 }}>
          <div className="mb-4 transition-all duration-300 hover:scale-110">{renderVisionMonitor()}</div>
          
          <div className="mb-6 glass-panel px-4 py-1.5 rounded-full flex items-center gap-2 shadow-lg border border-white/50">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-black text-gray-700 uppercase tracking-widest">LV.{currentProfile.level} • {currentProfile.name}</span>
          </div>

          <PetView 
            imageSrc={currentProfile.image} mood={getMood()} 
            onClick={() => setActiveTab(activeTab === 'NONE' ? 'HEALTH' : 'NONE')}
            isRealPetDetected={isRealAnimalDetected || localDetectedObjects.includes('cat')} 
            isRealAnimalDetected={isRealAnimalDetected || localDetectedObjects.includes('cat')}
            interactionType={interactionType}
            isProcessing={isProcessing}
          />

          <div className={`mt-8 w-80 space-y-4 transition-all duration-500 origin-top ${activeTab !== 'NONE' ? 'scale-100 opacity-100 translate-y-0' : 'scale-90 opacity-0 -translate-y-4 pointer-events-none'}`}>
             {/* Main Tabs Navigation */}
             <div className="flex p-1 bg-white/40 backdrop-blur rounded-2xl border border-white/30 shadow-inner">
                {[
                  { id: 'HEALTH', icon: <Activity size={16} />, label: 'Health' },
                  { id: 'ACTIONS', icon: <Zap size={16} />, label: 'Actions' },
                  { id: 'TTS', icon: <Volume2 size={16} />, label: 'Voice' }
                ].map((tab) => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex-1 flex flex-col items-center py-2 rounded-xl transition-all ${activeTab === tab.id ? 'bg-white shadow-md text-indigo-600' : 'text-gray-500 hover:bg-white/50'}`}>
                    {tab.icon}
                    <span className="text-[9px] font-black mt-1 uppercase">{tab.label}</span>
                  </button>
                ))}
             </div>
             
             {/* Tab Content */}
             <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                {activeTab === 'HEALTH' && (
                    <HealthPanel 
                        stats={health} 
                        level={currentProfile.level} 
                        experience={currentProfile.experience} 
                        maxExperience={currentProfile.maxExperience} 
                    />
                )}
                
                {activeTab === 'ACTIONS' && (
                  <div className="glass-panel p-4 rounded-2xl flex flex-col gap-4">
                     <ControlPanel userMode={userMode} onFeed={() => handleAction('feed')} onGroom={() => handleAction('groom')} onClean={() => handleAction('clean')} onPlay={() => handleAction('play')} onAccompany={() => setActiveTab('TTS')} />
                     <div className="border-t border-gray-100 pt-3">
                        <div className="flex items-center justify-between px-2">
                           <span className="text-[10px] font-bold text-gray-500 flex items-center gap-1.5 uppercase tracking-wider"><Camera size={12} /> Vision Core</span>
                           <button onClick={() => { setShowWebcam(!showWebcam); setIsQuotaExhausted(false); }} className={`px-4 py-1.5 rounded-full text-[10px] font-black transition-all shadow-sm ${showWebcam ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-indigo-600 text-white shadow-indigo-100'}`}>{showWebcam ? "Disable Vision" : "Enable Vision"}</button>
                        </div>
                     </div>
                  </div>
                )}

                {activeTab === 'TTS' && (
                  <div className="glass-panel p-5 rounded-2xl border border-indigo-100 bg-white/90">
                     <textarea value={ttsInput} onChange={(e) => setTtsInput(e.target.value)} placeholder="Type something to say..." className="w-full h-24 bg-indigo-50/20 border border-indigo-100 p-4 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-400 transition-all resize-none mb-4" />
                     <button onClick={handleSpeakTts} disabled={isSpeaking || !ttsInput.trim()} className={`w-full flex items-center justify-center gap-3 py-4 rounded-xl shadow-xl transition-all font-black text-xs uppercase tracking-widest ${isSpeaking || !ttsInput.trim() ? 'bg-gray-100 text-gray-400' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100'}`}>
                        {isSpeaking ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} <span>Speak Now</span>
                     </button>
                  </div>
                )}
             </div>

             <div className="flex gap-3">
                <button onClick={() => setActiveTab('NONE')} className="flex-1 bg-white/50 hover:bg-white border border-white/50 p-2.5 rounded-xl text-[10px] font-black text-gray-600 transition-all flex items-center justify-center gap-2 uppercase tracking-widest"><Move size={14} /> Close Panel</button>
                <button onClick={onLogout} className="p-2.5 bg-red-50 hover:bg-red-100 border border-red-100 text-red-600 rounded-xl transition-all shadow-sm"><LogOut size={16} /></button>
             </div>
          </div>
       </div>
    </div>
  );
};

export default Dashboard;