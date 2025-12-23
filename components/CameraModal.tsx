
import React, { useRef, useState, useEffect } from 'react';

interface CameraModalProps {
  onCapture: (base64: string) => void;
  onClose: () => void;
  title: string;
}

const CameraModal: React.FC<CameraModalProps> = ({ onCapture, onClose, title }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    const startCamera = async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'user' } // Use front camera for profile photos
        });
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      } catch (err) {
        console.error("Camera error:", err);
      }
    };
    startCamera();
    return () => {
      stream?.getTracks().forEach(track => track.stop());
    };
  }, []);

  const capture = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        // Square crop for profile picture
        const size = Math.min(videoRef.current.videoWidth, videoRef.current.videoHeight);
        const x = (videoRef.current.videoWidth - size) / 2;
        const y = (videoRef.current.videoHeight - size) / 2;
        
        canvasRef.current.width = 512;
        canvasRef.current.height = 512;
        context.drawImage(videoRef.current, x, y, size, size, 0, 0, 512, 512);
        
        const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.9);
        const base64 = dataUrl.split(',')[1];
        onCapture(base64);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="w-full max-w-md aspect-square rounded-[3rem] overflow-hidden glass relative border-4 border-slate-800 shadow-2xl">
        <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover scale-x-[-1]" />
        <canvas ref={canvasRef} className="hidden" />
        
        {/* Portrait Circular Mask Overlay */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-full h-full border-[60px] border-slate-950/60 flex items-center justify-center">
               <div className="w-full h-full rounded-full border-2 border-white/30 animate-pulse"></div>
            </div>
        </div>
      </div>
      
      <div className="mt-12 flex gap-8 items-center">
        <button 
          onClick={onClose} 
          className="p-4 bg-slate-800 rounded-full text-slate-400 hover:text-white hover:bg-slate-700 transition-all active:scale-90"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
        
        <button 
          onClick={capture}
          className="w-24 h-24 bg-white rounded-full border-[10px] border-slate-900 flex items-center justify-center shadow-[0_0_40px_rgba(255,255,255,0.2)] active:scale-95 transition-all hover:scale-105"
        >
          <div className="w-14 h-14 rounded-full border-2 border-slate-200"></div>
        </button>
        
        <div className="w-14 h-14"></div> {/* Spacer for symmetry */}
      </div>
      <p className="mt-6 text-white text-sm font-black uppercase tracking-[0.2em] opacity-60">{title}</p>
    </div>
  );
};

export default CameraModal;
