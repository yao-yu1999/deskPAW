import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, EyeOff, VideoOff, Target, BrainCircuit, Activity, Video } from 'lucide-react';
import { detectObjects, getModelStatus } from '../services/visionModelService';

const Loader2 = ({ size, className }: any) => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="3" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
        className={className}
    >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
);

interface LocalDetection {
    class: string;
    bbox: [number, number, number, number];
    score: number;
}

interface WebcamMonitorProps {
  onFrameCapture: (base64: string, motionDetected: boolean) => void;
  onStatusChange?: (status: 'IDLE' | 'CONNECTING' | 'SUCCESS' | 'ERROR') => void;
  onLocalDetect?: (objects: LocalDetection[]) => void;
  isActive: boolean;
  isProcessing?: boolean;
}

const WebcamMonitor: React.FC<WebcamMonitorProps> = ({ 
  onFrameCapture, 
  onStatusChange, 
  onLocalDetect,
  isActive, 
  isProcessing 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const detectCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isMinimized, setIsMinimized] = useState(true);
  const [cameraStatus, setCameraStatus] = useState<'IDLE' | 'CONNECTING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [localObjects, setLocalObjects] = useState<LocalDetection[]>([]);
  const [retryTrigger, setRetryTrigger] = useState(0);

  const updateStatus = useCallback((status: 'IDLE' | 'CONNECTING' | 'SUCCESS' | 'ERROR') => {
    setCameraStatus(status);
    if (onStatusChange) onStatusChange(status);
  }, [onStatusChange]);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  const startCamera = useCallback(async () => {
    updateStatus('CONNECTING');
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: { ideal: 480 }, height: { ideal: 360 } } 
      });
      setStream(mediaStream);
      updateStatus('SUCCESS');
      if (videoRef.current) videoRef.current.srcObject = mediaStream;
    } catch (err: any) {
      updateStatus('ERROR');
    }
  }, [updateStatus]);

  useEffect(() => {
    if (isActive) startCamera();
    else { stopCamera(); updateStatus('IDLE'); }
    return () => stopCamera();
  }, [isActive, retryTrigger, startCamera, stopCamera, updateStatus]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const FPS = 12; 
    const interval = 1000 / FPS;
    
    const performDetection = async () => {
      if (isActive && stream && videoRef.current && detectCanvasRef.current) {
        const video = videoRef.current;
        const canvas = detectCanvasRef.current;
        const ctx = canvas.getContext('2d', { alpha: true });

        if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          
          try {
            const predictions = await detectObjects(video);
            
            if (JSON.stringify(predictions.map(p => p.class)) !== JSON.stringify(localObjects.map(p => p.class))) {
                setLocalObjects(predictions);
                if (onLocalDetect) onLocalDetect(predictions);
            }

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            predictions.forEach((prediction: LocalDetection) => {
                const [x, y, width, height] = prediction.bbox;
                const isTarget = ['person', 'cat', 'dog'].includes(prediction.class);
                
                ctx.strokeStyle = isTarget ? '#4ade80' : 'rgba(250, 204, 21, 0.3)';
                ctx.lineWidth = isTarget ? 3 : 1;
                ctx.strokeRect(x, y, width, height);
                
                if (isTarget) {
                    ctx.fillStyle = '#4ade80';
                    ctx.font = 'bold 12px Arial';
                    ctx.fillText(prediction.class.toUpperCase(), x, y > 15 ? y - 5 : y + 15);
                }
            });

            const importantObject = predictions.find((p: LocalDetection) => 
                ['person', 'cat', 'dog'].includes(p.class) && p.score > 0.8
            );

            if (importantObject && !isProcessing && canvasRef.current) {
                const highResCanvas = canvasRef.current;
                highResCanvas.width = video.videoWidth;
                highResCanvas.height = video.videoHeight;
                highResCanvas.getContext('2d')?.drawImage(video, 0, 0);
                onFrameCapture(highResCanvas.toDataURL('image/jpeg', 0.8), true);
            }
          } catch (e) {
            console.error("Detection loop error:", e);
          }
        }
      }
      timeoutId = setTimeout(performDetection, interval);
    };

    if (isActive) performDetection();
    return () => clearTimeout(timeoutId);
  }, [isActive, stream, isProcessing, onFrameCapture, onLocalDetect, localObjects]);

  const currentModelStatus = getModelStatus();

  if (!isActive) return null;

  return (
    <div className={`fixed bottom-4 left-4 z-50 transition-all duration-500 ease-out ${isMinimized ? 'w-16 h-16' : 'w-72 h-56'} glass-panel shadow-2xl border ${isProcessing ? 'border-pink-400 ring-4 ring-pink-400/20' : 'border-white/40'} rounded-2xl overflow-hidden pointer-events-auto`}>
        <div className="absolute top-2 right-2 z-20 flex gap-1">
            <button 
                onClick={(e) => { e.stopPropagation(); setIsMinimized(!isMinimized); }}
                className="p-1.5 bg-white/80 backdrop-blur-md rounded-full hover:bg-white transition-colors shadow-sm"
            >
                {isMinimized ? <Camera size={14} className="text-indigo-600" /> : <EyeOff size={14} className="text-gray-600" />}
            </button>
        </div>

      {cameraStatus === 'CONNECTING' ? (
        <div className="flex flex-col items-center justify-center h-full gap-3 bg-indigo-50/50 p-4">
            <div className="relative">
                <Activity size={32} className="text-indigo-500 animate-pulse" />
                <div className="absolute inset-0 bg-indigo-400/20 rounded-full animate-ping"></div>
            </div>
            {!isMinimized && (
                <div className="text-center">
                    <span className="text-[10px] font-black text-indigo-600 uppercase block mb-1">Initializing Vision</span>
                    <span className="text-[8px] text-gray-500">Handshaking with neural network...</span>
                </div>
            )}
        </div>
      ) : cameraStatus === 'ERROR' ? (
        <div className="flex flex-col items-center justify-center h-full p-2 bg-red-50">
            <VideoOff size={24} className="text-red-500 mb-1" />
            <button onClick={() => setRetryTrigger(t => t + 1)} className="text-[10px] bg-red-600 text-white px-3 py-1 rounded-full font-bold">Retry</button>
        </div>
      ) : (
        <div className="relative w-full h-full">
          <video ref={videoRef} autoPlay muted playsInline className={`w-full h-full object-cover transition-opacity duration-700 ${isMinimized ? 'opacity-20 scale-110' : 'opacity-100'}`} />
          <canvas ref={detectCanvasRef} className={`absolute inset-0 w-full h-full z-10 transition-opacity duration-300 ${isMinimized ? 'opacity-0' : 'opacity-100'}`} />
          <canvas ref={canvasRef} className="hidden" />
          
          <div className="scan-line opacity-40"></div>

          {!isMinimized && (
            <div className="absolute top-2 left-2 flex flex-col gap-1 z-20">
               <div className="flex items-center gap-1.5 px-2 py-1 bg-black/60 backdrop-blur rounded-lg border border-white/10">
                  <BrainCircuit size={10} className={`${currentModelStatus === 'READY' ? 'text-green-400' : 'text-yellow-400 animate-pulse'}`} />
                  <span className="text-[9px] text-white font-bold">
                    {currentModelStatus === 'READY' ? 'Sense Engine: Ready' : 'Sense Engine: Warming Up'}
                  </span>
               </div>
               {localObjects.length > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 bg-indigo-600/90 backdrop-blur rounded-lg border border-white/20 animate-in fade-in slide-in-from-left-2">
                     <Target size={10} className="text-white animate-spin-slow" />
                     <span className="text-[9px] text-white font-bold uppercase tracking-tight">Locked: {localObjects[0].class}</span>
                  </div>
               )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default WebcamMonitor;