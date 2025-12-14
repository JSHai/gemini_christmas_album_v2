export type GestureType = 'FIST' | 'OPEN' | 'PINCH' | 'NONE';

export interface HandState {
  hasHand: boolean;
  gesture: GestureType;
  ndc: { x: number; y: number }; // Normalized Device Coordinates (-1 to 1)
  raw: { x: number; y: number }; // Raw 0-1 coordinates for CSS positioning
}

export interface PhotoData {
  id: number;
  url: string;
  file: File;
}

// Global declaration for MediaPipe libraries loaded via script tags
declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}