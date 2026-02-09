import React, { useState, useRef, useMemo, useEffect } from 'react';
import { PetProfile, AgeUnit } from '../types';
import * as GeminiService from '../services/geminiService';
import * as TtsService from '../services/ttsService';
import { Camera, Mic, Sparkles, Upload, Check, Search, ChevronRight, Play, Square, RefreshCw, Loader2, Info } from 'lucide-react';

interface OnboardingScreenProps {
  onComplete: (profile: PetProfile) => void;
}

const PRESET_PETS = [
  { name: 'Cat', icon: '🐱', bg: 'bg-orange-100' },
  { name: 'Dog', icon: '🐶', bg: 'bg-blue-100' },
  { name: 'Rabbit', icon: '🐰', bg: 'bg-pink-100' },
  { name: 'Hamster', icon: '🐹', bg: 'bg-yellow-100' },
  { name: 'Bird', icon: '🐦', bg: 'bg-sky-100' },
  { name: 'Turtle', icon: '🐢', bg: 'bg-green-100' },
  { name: 'Fish', icon: '🐠', bg: 'bg-cyan-100' },
  { name: 'Lizard', icon: '🦎', bg: 'bg-emerald-100' },
  { name: 'Hedgehog', icon: '🦔', bg: 'bg-amber-100' },
  { name: 'Fox', icon: '🦊', bg: 'bg-orange-200' },
];

const TEMPLATE_TEXT = "My cat is very cute, I love my kitty and I hope she stays happy every single day.";
const DRAFT_KEY = 'desktop_pet_onboarding_draft';

const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [ageUnit, setAgeUnit] = useState<AgeUnit>('years');
  const [type, setType] = useState('Cat');
  const [image, setImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [voiceData, setVoiceData] = useState<string | null>(null);
  const [voiceMimeType, setVoiceMimeType] = useState<string>('audio/webm');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.name) setName(data.name);
        if (data.type) setType(data.type);
        if (data.age) setAge(data.age);
        if (data.ageUnit) setAgeUnit(data.ageUnit);
        if (data.image) setImage(data.image);
        if (data.voiceMimeType) setVoiceMimeType(data.voiceMimeType);
        if (data.voiceData) {
            setVoiceData(data.voiceData);
            try {
                const byteCharacters = atob(data.voiceData);
                const byteNumbers = new Array(byteCharacters.length);
                for (let i = 0; i < byteCharacters.length; i++) {
                    byteNumbers[i] = byteCharacters.charCodeAt(i);
                }
                const byteArray = new Uint8Array(byteNumbers);
                const blob = new Blob([byteArray], { type: data.voiceMimeType || 'audio/webm' });
                setAudioBlob(blob);
            } catch (e) {}
        }
      } catch (e) {}
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const draft = { name, type, age, ageUnit, image, voiceData, voiceMimeType };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [name, type, age, ageUnit, image, voiceData, voiceMimeType, isLoaded]);

  const filteredPets = useMemo(() => {
    return PRESET_PETS.filter(p => p.name.toLowerCase().includes(type.toLowerCase()));
  }, [type]);

  const handleGenerate = async () => {
    if (!type) return;
    setIsGenerating(true);
    try {
      const url = await GeminiService.generatePetImage(type, image);
      setImage(url);
    } catch (e) {
      alert("Generation failed, please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mime = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mime = 'audio/webm;codecs=opus';
      else if (MediaRecorder.isTypeSupported('audio/mp4')) mime = 'audio/mp4';
      
      setVoiceMimeType(mime);
      const mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mediaRecorder.mimeType });
        setAudioBlob(blob);
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
           const base64String = reader.result as string;
           if (base64String) setVoiceData(base64String.split(',')[1]);
        };
        stream.getTracks().forEach(track => track.stop());
      };
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      alert("Microphone access failed. Please ensure permissions are granted.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const playRecording = () => {
    if (audioBlob) {
      const audioUrl = URL.createObjectURL(audioBlob);
      new Audio(audioUrl).play();
    }
  };

  const handleSubmit = async () => {
    if (!name || !image || !voiceData || !audioBlob) {
      alert("Please fill in all details and record your voice.");
      return;
    }
    
    setIsSubmitting(true);
    let voiceId = null;

    try {
        voiceId = await TtsService.createVoiceClone(name, audioBlob);
        if (!voiceId) {
            console.warn("Cloning not supported, using high-quality fallback.");
            voiceId = "fallback_preset_voice_id";
        }
    } catch (e) {
        voiceId = "fallback_preset_voice_id";
    }

    const profile: PetProfile = {
      name,
      type,
      age: parseInt(age) || 1,
      ageUnit: ageUnit,
      birthDate: new Date().toISOString(),
      image,
      level: 1,
      experience: 0,
      maxExperience: 100,
      voiceRecordId: 'custom-voice-id',
      voiceData: voiceData,
      voiceReferenceText: TEMPLATE_TEXT,
      elevenLabsVoiceId: voiceId 
    };
    
    localStorage.removeItem(DRAFT_KEY);
    setIsSubmitting(false);
    onComplete(profile);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-y-auto">
       <div className="absolute inset-0 z-0 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50"></div>

       <div className="relative z-10 glass-panel p-8 rounded-3xl max-w-4xl w-full shadow-2xl my-8">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Setup Your Companion</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="flex flex-col items-center space-y-4">
              <div className="w-full aspect-square max-w-xs bg-gray-100 rounded-3xl flex items-center justify-center overflow-hidden border-8 border-white shadow-xl relative group">
                {image ? <img src={image} alt="Pet Preview" className="w-full h-full object-cover" /> : (
                  <div className="text-gray-400 text-center p-4">
                    <Camera size={48} className="mx-auto mb-2 opacity-50" />
                    <span className="text-sm">No image selected</span>
                  </div>
                )}
                {isGenerating && <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white z-20"><Loader2 className="animate-spin mr-2" /> Generating...</div>}
              </div>

              <div className="flex gap-2 w-full max-w-xs">
                <button type="button" onClick={() => fileInputRef.current?.click()} className="flex-1 py-3 px-4 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-50 flex items-center justify-center gap-2 shadow-sm"><Upload size={18} /> Photo</button>
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileUpload} />
                <button type="button" onClick={handleGenerate} disabled={isGenerating} className="flex-1 py-3 px-4 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 flex items-center justify-center gap-2 shadow-lg shadow-indigo-200"><Sparkles size={18} /> {image ? 'Refine' : 'Generate'}</button>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Pet Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full p-4 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none transition-all bg-white/50" placeholder="e.g. Luna" />
              </div>

              <div>
                 <label className="block text-sm font-bold text-gray-700 mb-2">Pet Type</label>
                 <div className="relative mb-3">
                    <Search className="absolute left-3 top-3.5 text-gray-400" size={18}/>
                    <input type="text" value={type} onChange={(e) => setType(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none bg-white/50" placeholder="Search or enter type..." />
                 </div>
                 <div className="w-full overflow-x-auto pb-4 scrollbar-hide">
                    <div className="flex gap-3 min-w-max px-1">
                        {filteredPets.length > 0 ? filteredPets.map((pet) => (
                           <button type="button" key={pet.name} onClick={() => setType(pet.name)} className={`flex flex-col items-center justify-center w-20 h-24 rounded-2xl border-2 transition-all ${type === pet.name ? 'border-indigo-500 bg-indigo-50 scale-105 shadow-md' : 'border-transparent bg-white hover:bg-gray-50'}`}><span className="text-2xl mb-1">{pet.icon}</span><span className="text-xs font-medium text-gray-600">{pet.name}</span></button>
                        )) : <div className="text-sm text-gray-400 italic px-2">Custom type: "{type}"</div>}
                    </div>
                 </div>
              </div>

              <div>
                 <label className="block text-sm font-bold text-gray-700 mb-2">Age</label>
                 <div className="flex gap-2">
                    <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className="flex-1 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none bg-white/50" placeholder="1" />
                    <select value={ageUnit} onChange={(e) => setAgeUnit(e.target.value as AgeUnit)} className="w-32 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none bg-white font-medium text-gray-700"><option value="years">Years</option><option value="months">Months</option><option value="days">Days</option></select>
                 </div>
              </div>

              <div className="bg-white/50 p-4 rounded-xl border border-gray-200 shadow-sm">
                 <label className="block text-sm font-bold text-gray-700 mb-2">Voice Sample</label>
                 <p className="text-[11px] leading-relaxed text-indigo-700 mb-3 bg-indigo-50 p-3 rounded-lg border border-indigo-100 flex gap-2">
                    <Info size={14} className="shrink-0" />
                    <span>Please read: <strong>"{TEMPLATE_TEXT}"</strong></span>
                 </p>
                 
                 {!audioBlob ? (
                    <button type="button" onClick={isRecording ? stopRecording : startRecording} className={`w-full p-4 rounded-xl border-2 flex items-center justify-center gap-3 transition-all ${isRecording ? 'bg-red-50 border-red-500 text-red-600 animate-pulse' : 'bg-white border-indigo-200 text-indigo-600 hover:bg-indigo-50'}`}>{isRecording ? <Square size={20} fill="currentColor"/> : <Mic size={20}/>}<span className="font-bold">{isRecording ? "Stop Recording" : "Start Recording"}</span></button>
                 ) : (
                    <div className="flex gap-2">
                        <button type="button" onClick={playRecording} className="flex-1 p-4 rounded-xl bg-green-50 border border-green-300 text-green-700 flex items-center justify-center gap-2 hover:bg-green-100"><Play size={20} fill="currentColor"/> <span className="font-bold">Play Check</span></button>
                        <button type="button" onClick={() => { setAudioBlob(null); setVoiceData(null); }} className="p-4 rounded-xl bg-gray-50 border border-gray-300 text-gray-600 flex items-center justify-center hover:bg-gray-100"><RefreshCw size={20} /></button>
                    </div>
                 )}
                 <p className="text-[10px] text-gray-400 mt-2 italic">* Custom voice cloning may use a preset fallback if server maintenance is ongoing.</p>
              </div>
            </div>
          </div>

          <button onClick={handleSubmit} disabled={isSubmitting} className={`w-full mt-10 bg-indigo-600 text-white p-4 rounded-xl font-bold text-lg shadow-xl shadow-indigo-200 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 ${isSubmitting ? 'opacity-70 cursor-wait' : ''}`}>
            {isSubmitting ? <><Loader2 size={20} className="animate-spin" /> Finalizing Profile...</> : <>Meet Your Companion <ChevronRight size={20} /></>}
          </button>
       </div>
    </div>
  );
};

export default OnboardingScreen;