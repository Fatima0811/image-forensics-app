import React, { useRef, useState, useCallback, useEffect } from 'react';
import { Camera, Upload, AlertCircle, RefreshCw } from 'lucide-react';
import { ImageSource } from '../types';

interface InputViewProps {
  onImageSelected: (src: string, source: ImageSource, fileName?: string) => void;
}

const InputView: React.FC<InputViewProps> = ({ onImageSelected }) => {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  // Handle attaching the stream to the video element once it's rendered
  useEffect(() => {
    if (isCameraActive && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [isCameraActive, stream]);

  // Cleanup: Stop camera tracks when component unmounts
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const startCamera = async () => {
    try {
      setError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1920 }, 
          height: { ideal: 1080 }, 
          facingMode: "environment" 
        } 
      });
      setStream(mediaStream);
      setIsCameraActive(true);
    } catch (err) {
      setError("Unable to access camera. Please ensure permissions are granted.");
      console.error(err);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCameraActive(false);
  };

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    if (video && video.readyState === 4) { // 4 = HAVE_ENOUGH_DATA
      const canvas = document.createElement('canvas');
      // Use actual video dimensions
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        
        // Use the helper to stop tracks and cleanup
        stopCamera();
        
        onImageSelected(dataUrl, ImageSource.CAMERA, `capture_${Date.now()}.jpg`);
      }
    } else {
      setError("Camera not ready. Please try again in a moment.");
    }
  }, [stream, onImageSelected]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          onImageSelected(ev.target.result as string, ImageSource.UPLOAD, file.name);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 p-6 w-full max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-bold tracking-tighter text-blue-400 font-mono">
          <span className="text-white">Image Detector</span> System
        </h2>
        <p className="text-slate-400 text-sm max-w-md mx-auto">
          Offline Forensic Analysis Unit. Select an input method to verify image authenticity.
        </p>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Camera Viewport */}
      {isCameraActive && (
        <div className="relative w-full max-w-lg aspect-video bg-black rounded-lg overflow-hidden border-2 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)]">
          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted // Muted helps with autoplay browser restrictions
            className="w-full h-full object-cover"
          />
          <div className="absolute bottom-4 left-0 right-0 flex justify-center">
            <button 
              onClick={capturePhoto}
              className="bg-red-600 hover:bg-red-700 text-white rounded-full p-4 shadow-lg transition-transform hover:scale-105 active:scale-95"
            >
              <div className="w-4 h-4 bg-white rounded-full"></div>
            </button>
          </div>
          {/* HUD Overlay */}
          <div className="absolute top-4 right-4 text-xs font-mono text-green-400 animate-pulse">
            ● REC [LIVE]
          </div>
          <div className="absolute inset-0 pointer-events-none border border-white/10 m-4 rounded"></div>
        </div>
      )}

      {/* Action Buttons */}
      {!isCameraActive && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
          <button 
            onClick={startCamera}
            className="group relative flex flex-col items-center justify-center h-48 bg-slate-800 hover:bg-slate-700 border-2 border-slate-700 hover:border-blue-500 rounded-xl transition-all duration-300"
          >
            <div className="absolute inset-0 bg-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl"></div>
            <Camera className="w-12 h-12 text-blue-400 mb-4 group-hover:scale-110 transition-transform" />
            <span className="text-lg font-semibold text-slate-200">Initialize Camera</span>
            <span className="text-xs text-slate-500 mt-2 font-mono">PROTOCOL: TRUSTED_SOURCE</span>
          </button>

          <label className="group relative flex flex-col items-center justify-center h-48 bg-slate-800 hover:bg-slate-700 border-2 border-slate-700 hover:border-purple-500 rounded-xl transition-all duration-300 cursor-pointer">
            <div className="absolute inset-0 bg-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl"></div>
            <input 
              type="file" 
              accept="image/png, image/jpeg" 
              className="hidden" 
              onChange={handleFileUpload}
            />
            <Upload className="w-12 h-12 text-purple-400 mb-4 group-hover:scale-110 transition-transform" />
            <span className="text-lg font-semibold text-slate-200">Upload Image File</span>
            <span className="text-xs text-slate-500 mt-2 font-mono">PROTOCOL: DEEP_ANALYSIS</span>
          </label>
        </div>
      )}

      {isCameraActive && (
        <button 
          onClick={stopCamera}
          className="text-slate-400 hover:text-white flex items-center gap-2 text-sm"
        >
          <RefreshCw size={14} /> Cancel Capture
        </button>
      )}

    </div>
  );
};

export default InputView;