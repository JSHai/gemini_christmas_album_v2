import React, { useState, useEffect, useRef } from 'react';
import ThreeScene from './components/ThreeScene';
import UIOverlay from './components/UIOverlay';
import { HandState, PhotoData } from './types';

const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [handState, setHandState] = useState<HandState>({
    hasHand: false,
    gesture: 'FIST',
    ndc: { x: 0, y: 0 },
    raw: { x: 0, y: 0 }
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const handsRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);

  useEffect(() => {
    let intervalId: any = null;

    const onResults = (results: any) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const lm = results.multiHandLandmarks[0];
        const palm = lm[9]; // Middle finger knuckle (approx center)
        
        // Gesture Logic
        const palmSize = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
        const tips = [8, 12, 16, 20];
        let tipDistAvg = 0;
        tips.forEach(t => tipDistAvg += Math.hypot(lm[t].x - lm[0].x, lm[t].y - lm[0].y));
        tipDistAvg /= 4;
        const openRatio = tipDistAvg / palmSize;
        const pinchDist = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / palmSize;

        let gesture: any = 'FIST';
        if (openRatio > 1.6) {
           gesture = pinchDist < 0.3 ? 'PINCH' : 'OPEN';
        }

        setHandState({
          hasHand: true,
          gesture,
          // Fixed: Removed manual mirroring (1 - x) to align with selfieMode: true
          ndc: { x: (palm.x - 0.5) * 2, y: -(palm.y - 0.5) * 2 },
          raw: { x: palm.x, y: palm.y }
        });
      } else {
        setHandState(prev => prev.hasHand ? { ...prev, hasHand: false } : prev);
      }
    };

    const initMediaPipe = () => {
        // Ensure scripts are loaded and video element is ready
        if (window.Hands && window.Camera && videoRef.current && !handsRef.current) {
            console.log("Initializing MediaPipe Hands...");
            
            handsRef.current = new window.Hands({
                locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
            });

            handsRef.current.setOptions({
                maxNumHands: 1,
                modelComplexity: 1,
                minDetectionConfidence: 0.5,
                selfieMode: true
            });

            handsRef.current.onResults(onResults);

            cameraRef.current = new window.Camera(videoRef.current, {
                onFrame: async () => {
                  if (videoRef.current && handsRef.current) {
                    await handsRef.current.send({ image: videoRef.current });
                  }
                },
                width: 640,
                height: 480
            });

            cameraRef.current.start()
                .then(() => console.log("Camera started"))
                .catch((err: any) => console.error("Camera error:", err));
            
            return true;
        }
        return false;
    };

    // Try to initialize immediately, otherwise poll
    if (!initMediaPipe()) {
        console.log("MediaPipe not ready, starting polling...");
        intervalId = setInterval(() => {
            if (initMediaPipe()) {
                clearInterval(intervalId);
            }
        }, 500);
    }

    return () => {
        if (intervalId) clearInterval(intervalId);
        if (cameraRef.current) {
             cameraRef.current.stop();
             cameraRef.current = null;
        }
        if (handsRef.current) {
            handsRef.current.close();
            handsRef.current = null;
        }
    };
  }, []);

  const handlePhotoUpload = (files: FileList) => {
    const newPhotos: PhotoData[] = [];
    Array.from(files).forEach(file => {
      // Add filter to ensure only images are added (important for folder uploads)
      if (file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp)$/i.test(file.name)) {
        newPhotos.push({
          id: Date.now() + Math.random(),
          url: URL.createObjectURL(file),
          file
        });
      }
    });
    setPhotos(prev => [...prev, ...newPhotos]);
  };

  const handleRemovePhoto = (id: number) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black">
      {/* Hidden Video for MediaPipe */}
      <video ref={videoRef} className="hidden" playsInline></video>

      <ThreeScene 
        handState={handState} 
        photos={photos} 
        onLoadingComplete={() => setLoading(false)} 
      />
      
      <UIOverlay 
        handState={handState}
        onPhotoUpload={handlePhotoUpload}
        photos={photos}
        onRemovePhoto={handleRemovePhoto}
        isLoading={loading}
      />
    </div>
  );
};

export default App;