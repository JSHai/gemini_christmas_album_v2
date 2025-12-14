import React, { useRef, useState } from 'react';
import { HandState, PhotoData } from '../types';

interface UIOverlayProps {
  handState: HandState;
  onPhotoUpload: (files: FileList) => void;
  photos: PhotoData[];
  onRemovePhoto: (id: number) => void;
  isLoading: boolean;
}

const UIOverlay: React.FC<UIOverlayProps> = ({
  handState,
  onPhotoUpload,
  photos,
  onRemovePhoto,
  isLoading
}) => {
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && audioRef.current) {
      audioRef.current.src = URL.createObjectURL(e.target.files[0]);
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const togglePlay = (play: boolean) => {
    if (audioRef.current) {
      if (play) audioRef.current.play();
      else audioRef.current.pause();
      setIsPlaying(play);
    }
  };

  return (
    <>
      {/* Loading Screen */}
      <div
        className={`fixed inset-0 bg-black flex flex-col justify-center items-center z-50 transition-opacity duration-1000 ${
          isLoading ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-12 h-12 border-4 border-yellow-900/30 border-t-yellow-400 rounded-full animate-spin mb-5"></div>
        <div className="text-yellow-400 font-serif text-center">
          Wrapping Luxury Gold...<br />
          <span className="text-xs opacity-70">Ultimate Edition</span>
        </div>
      </div>

      {/* Title */}
      <div className="absolute top-8 w-full text-center pointer-events-none z-10">
        <h1 className="font-serif text-5xl tracking-[0.2em] bg-gradient-to-b from-white to-yellow-400 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(255,215,0,0.6)]">
          MERRY CHRISTMAS
        </h1>
      </div>

      {/* Control Panel */}
      <div
        className={`absolute bottom-5 left-5 w-80 bg-neutral-900/85 backdrop-blur-xl border border-yellow-400/30 rounded-2xl p-5 text-white z-20 transition-transform duration-500 max-h-[85vh] overflow-y-auto custom-scrollbar shadow-2xl ${
          isPanelOpen ? 'translate-x-0' : '-translate-x-[120%]'
        }`}
      >
        <span className="block font-serif text-yellow-400 font-bold mb-4 text-sm tracking-wide border-b border-white/10 pb-2">
          CONTROL CENTER
        </span>

        {/* Status */}
        <div className="mb-4 pb-2 border-b border-white/10">
          <div
            className={`p-3 rounded-lg text-sm text-center font-bold border transition-all duration-300 ${
              handState.hasHand
                ? 'bg-yellow-400/20 border-yellow-400 text-white shadow-[0_0_10px_rgba(255,215,0,0.3)]'
                : 'bg-white/5 border-white/10 text-gray-400'
            }`}
          >
            {handState.hasHand ? (
              handState.gesture === 'FIST' ? '✊ 聚合 (Tree)' :
              handState.gesture === 'OPEN' ? '🖐 展开漫游 (Float)' :
              handState.gesture === 'PINCH' ? '👌 捏合聚焦 (Focus)' : 'Detected'
            ) : 'Initializing / No Hand...'}
          </div>
        </div>

        {/* Guide */}
        <div className="mb-4 pb-2 border-b border-white/10">
          <span className="block font-serif text-yellow-400 text-sm font-bold mb-2">👋 手势指南</span>
          <div className="grid grid-cols-3 gap-2 text-center text-xs text-gray-300">
            <div><div className="text-2xl mb-1">✊</div>聚合</div>
            <div><div className="text-2xl mb-1">🖐</div>穿梭</div>
            <div><div className="text-2xl mb-1">👌</div>聚焦</div>
          </div>
        </div>

        {/* Photos */}
        <div className="mb-4 pb-2 border-b border-white/10">
          <span className="block font-serif text-yellow-400 text-sm font-bold mb-2">相册回忆</span>
          <div className="max-h-24 overflow-y-auto mb-2 custom-scrollbar bg-black/20 rounded p-2">
            {photos.length === 0 ? (
              <div className="text-center text-gray-500 text-xs py-2">暂无照片</div>
            ) : (
              photos.map(p => (
                <div key={p.id} className="flex justify-between items-center text-xs py-1 border-b border-white/5 last:border-0">
                  <span className="truncate w-3/4">{p.file.name}</span>
                  <button onClick={() => onRemovePhoto(p.id)} className="text-red-400 hover:text-red-300">✕</button>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-2">
            <label className="flex-1 block py-2 rounded-md border border-yellow-400/40 bg-gradient-to-r from-yellow-400/10 to-transparent text-yellow-400 cursor-pointer text-xs text-center hover:bg-yellow-400/20 transition-colors">
                📷 照片
                <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => e.target.files && onPhotoUpload(e.target.files)} />
            </label>
            <label className="flex-1 block py-2 rounded-md border border-yellow-400/40 bg-gradient-to-r from-yellow-400/10 to-transparent text-yellow-400 cursor-pointer text-xs text-center hover:bg-yellow-400/20 transition-colors">
                📂 文件夹
                {/* @ts-ignore: React types don't support directory attributes yet but browser does */}
                <input type="file" webkitdirectory="" directory="" multiple className="hidden" onChange={(e) => e.target.files && onPhotoUpload(e.target.files)} />
            </label>
          </div>
        </div>

        {/* Music */}
        <div>
          <span className="block font-serif text-yellow-400 text-sm font-bold mb-2">背景音乐</span>
          <label className="block w-full py-2 rounded-md border border-yellow-400/40 bg-gradient-to-r from-yellow-400/10 to-transparent text-yellow-400 cursor-pointer text-sm text-center hover:bg-yellow-400/20 transition-colors mb-2">
            🎵 上传音乐
            <input type="file" accept="audio/*" className="hidden" onChange={handleAudioUpload} />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => togglePlay(true)}
              className={`flex-1 py-2 rounded text-xs border ${isPlaying ? 'border-yellow-400 text-yellow-400 bg-yellow-400/10' : 'border-white/20 text-white bg-white/10'}`}
            >
              ▶ 播放
            </button>
            <button
              onClick={() => togglePlay(false)}
              className={`flex-1 py-2 rounded text-xs border ${!isPlaying ? 'border-yellow-400 text-yellow-400 bg-yellow-400/10' : 'border-white/20 text-white bg-white/10'}`}
            >
              ⏸ 暂停
            </button>
          </div>
          <audio ref={audioRef} loop className="hidden" />
        </div>
      </div>

      {/* Toggle Button */}
      <button
        onClick={() => setIsPanelOpen(!isPanelOpen)}
        className={`absolute bottom-5 z-20 w-10 h-10 bg-black/60 rounded-full border border-yellow-400 text-yellow-400 flex items-center justify-center transition-all duration-500 ${
          isPanelOpen ? 'left-[350px]' : 'left-5'
        }`}
      >
        ⚙️
      </button>

      {/* Hand Cursor */}
      {handState.hasHand && (
        <div
          className={`fixed pointer-events-none z-50 rounded-full border-2 border-white/80 transition-all duration-200 -translate-x-1/2 -translate-y-1/2 shadow-[0_0_10px_rgba(255,255,255,0.5)] ${
             handState.gesture === 'PINCH' || handState.gesture === 'OPEN' ? 'border-green-400 w-16 h-16 shadow-[0_0_20px_#4ade80]' : 'w-8 h-8'
          }`}
          style={{ left: `${handState.raw.x * 100}%`, top: `${handState.raw.y * 100}%` }}
        />
      )}
    </>
  );
};

export default UIOverlay;