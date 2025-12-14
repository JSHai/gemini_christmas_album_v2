import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils';
import { GiftTextureFactory } from '../utils/textureFactory';
import { HandState, PhotoData } from '../types';

interface ThreeSceneProps {
  handState: HandState;
  photos: PhotoData[];
  onLoadingComplete: () => void;
}

const CONFIG = {
  giftCount: 1200, // Increased count for more density
  treeHeight: 65,
  treeRadius: 28,
  lerpSpeed: 0.04,
  bloomStrength: 0.8,
  bloomRadius: 0.7,
  bloomThreshold: 0.15,
  snowCount: 2000,
  sparkleCount: 600,
  goldenParticleCount: 6000, 
  ribbonParticleCount: 5000,
  fireflyCount: 400
};

const ThreeScene: React.FC<ThreeSceneProps> = ({ handState, photos, onLoadingComplete }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Refs to hold Three.js objects to avoid re-creation
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const giftsRef = useRef<{ mesh: THREE.InstancedMesh, data: any[] }[]>([]);
  const photoGroupRef = useRef<THREE.Group | null>(null);
  const photoMeshesRef = useRef<any[]>([]);
  const frameIdRef = useRef<number>(0);
  const clockRef = useRef(new THREE.Clock());

  // Mutable refs for animation loop
  const handStateRef = useRef(handState);
  
  // Particle Systems
  const snowSystemRef = useRef<{mesh: THREE.Points, velocities: Float32Array} | null>(null);
  const sparklesSystemRef = useRef<{mesh: THREE.Points, data: any[]} | null>(null);
  const firefliesRef = useRef<{mesh: THREE.Points, data: any[]} | null>(null);
  const meteorsRef = useRef<any>(null);
  
  // New Particle Refs
  const goldenTreeRef = useRef<{mesh: THREE.Points, originalPos: Float32Array} | null>(null);
  const ribbonRef = useRef<{mesh: THREE.Points, originalPos: Float32Array} | null>(null);

  // Update hand state ref when prop changes without triggering re-renders of the component
  useEffect(() => {
    handStateRef.current = handState;
  }, [handState]);

  // Handle Photo Updates
  useEffect(() => {
    if (!sceneRef.current || !photoGroupRef.current) return;
    
    // Clear existing
    while(photoGroupRef.current.children.length > 0){ 
        photoGroupRef.current.remove(photoGroupRef.current.children[0]); 
    }
    photoMeshesRef.current = [];

    // Add new
    photos.forEach(photo => {
      const img = new Image();
      img.src = photo.url;
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        tex.colorSpace = THREE.SRGBColorSpace;
        
        let w = 8, h = 8;
        const aspect = img.width / img.height;
        if (aspect > 1) h = w / aspect; else w = h * aspect;

        // Photo Material: Balanced brightness
        const mat = new THREE.MeshStandardMaterial({ 
            map: tex, 
            side: THREE.DoubleSide, 
            roughness: 0.4, 
            metalness: 0.1,
            color: 0xe0e0e0, // Slightly dimmer base
            emissive: 0x111111, // Very subtle glow
            emissiveIntensity: 0.1
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        
        // Frame Material
        const frame = new THREE.Mesh(
            new THREE.PlaneGeometry(w + 0.5, h + 0.5), 
            new THREE.MeshStandardMaterial({ 
                color: 0xFFD700, 
                roughness: 0.3, 
                metalness: 0.7,
                emissive: 0x443300,
                emissiveIntensity: 0.2
            })
        );
        frame.position.z = -0.05;
        mesh.add(frame);

        // Position Logic
        const rawRatio = Math.random();
        const yRatio = Math.pow(rawRatio, 1.4) * 0.8 + 0.1;
        const y = (yRatio * CONFIG.treeHeight) - (CONFIG.treeHeight / 2) + 2;
        const r = (1 - Math.pow(yRatio, 0.8)) * CONFIG.treeRadius + 2;
        const angle = Math.random() * Math.PI * 2;
        const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
        
        const vHeight = 2 * Math.tan((60 * Math.PI) / 360) * 85;
        const vWidth = vHeight * (window.innerWidth / window.innerHeight);
        const safeW = vWidth * 0.45;
        const safeH = vHeight * 0.45;

        const explodePos = new THREE.Vector3(
          (Math.random() - 0.5) * 2 * safeW,
          (Math.random() - 0.5) * 2 * safeH,
          (Math.random() - 0.5) * 30
        );

        mesh.userData = {
          treePos,
          explodePos,
          velocity: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0),
          driftOffset: Math.random() * 100
        };
        mesh.position.copy(treePos);
        mesh.lookAt(0, y, 0);
        mesh.rotateY(Math.PI);

        photoGroupRef.current?.add(mesh);
        photoMeshesRef.current.push(mesh);
      };
    });
  }, [photos]);


  // Initialization Effect
  useEffect(() => {
    if (!containerRef.current) return;

    // --- Scene Setup ---
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 10, 85);
    camera.lookAt(0, 10, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ReinhardToneMapping;
    renderer.setClearColor(0x000000, 0);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // --- Post Processing ---
    const renderScene = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
    bloomPass.threshold = CONFIG.bloomThreshold;
    bloomPass.strength = CONFIG.bloomStrength;
    bloomPass.radius = CONFIG.bloomRadius;
    
    const composer = new EffectComposer(renderer);
    composer.addPass(renderScene);
    composer.addPass(bloomPass);
    composerRef.current = composer;

    // --- Lights (Balanced) ---
    scene.add(new THREE.AmbientLight(0xffffff, 0.4)); // Reduced ambient
    const dirLight = new THREE.DirectionalLight(0xffd700, 1.5); // Reduced directional intensity
    dirLight.position.set(20, 30, 20);
    scene.add(dirLight);

    // --- Top Star ---
    const starGeo = new THREE.OctahedronGeometry(2.5, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xFFFA50 });
    const topStar = new THREE.Mesh(starGeo, starMat);
    topStar.position.y = 40;
    scene.add(topStar);

    // --- Photo Group ---
    const photoGroup = new THREE.Group();
    scene.add(photoGroup);
    photoGroupRef.current = photoGroup;

    // --- Shared Particle Texture Helper ---
    const createGlowTexture = (colorStart: string, colorEnd: string) => {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 32;
        const ctx = canvas.getContext('2d')!;
        const grad = ctx.createRadialGradient(16,16,0, 16,16,16);
        grad.addColorStop(0, colorStart);
        grad.addColorStop(1, colorEnd);
        ctx.fillStyle = grad;
        ctx.fillRect(0,0,32,32);
        return new THREE.CanvasTexture(canvas);
    };

    // --- Snow System ---
    const initSnow = () => {
      const snowTex = createGlowTexture('rgba(255, 255, 255, 1)', 'rgba(255, 255, 255, 0)');
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(CONFIG.snowCount * 3);
      const vels = new Float32Array(CONFIG.snowCount * 3);
      for(let i=0; i<CONFIG.snowCount; i++) {
        pos[i*3] = (Math.random() - 0.5) * 150;
        pos[i*3+1] = (Math.random() - 0.5) * 100;
        pos[i*3+2] = (Math.random() - 0.5) * 150;
        vels[i*3] = (Math.random() - 0.5) * 0.05;
        vels[i*3+1] = -(Math.random() * 0.1 + 0.1);
        vels[i*3+2] = Math.random() * Math.PI;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.8, map: snowTex, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff
      });
      const system = new THREE.Points(geo, mat);
      scene.add(system);
      snowSystemRef.current = { mesh: system, velocities: vels };
    };
    initSnow();

    // --- Fireflies System ---
    const initFireflies = () => {
        // Green-ish yellow glow
        const tex = createGlowTexture('rgba(200, 255, 100, 1)', 'rgba(200, 255, 100, 0)');
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(CONFIG.fireflyCount * 3);
        const sizes = new Float32Array(CONFIG.fireflyCount);
        const data = [];
        
        for(let i=0; i<CONFIG.fireflyCount; i++) {
            // Spread widely in background
            pos[i*3] = (Math.random() - 0.5) * 200;
            pos[i*3+1] = (Math.random() - 0.5) * 120 + 20; // Mostly above ground
            pos[i*3+2] = (Math.random() - 0.5) * 100 - 20; // Mostly behind tree
            
            sizes[i] = Math.random() * 2.5 + 0.5;
            
            data.push({
                xOffset: Math.random() * 100,
                yOffset: Math.random() * 100,
                zOffset: Math.random() * 100,
                speed: 0.3 + Math.random() * 0.5,
                opacityPhase: Math.random() * Math.PI * 2
            });
        }
        
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        
        const mat = new THREE.PointsMaterial({
            map: tex, transparent: true, opacity: 0.8,
            depthWrite: false, blending: THREE.AdditiveBlending, color: 0xccff66,
            sizeAttenuation: true
        });
        
        const system = new THREE.Points(geo, mat);
        scene.add(system);
        firefliesRef.current = { mesh: system, data };
    };
    initFireflies();

    // --- Sparkles ---
    const initSparkles = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 64; canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        ctx.beginPath();
        ctx.moveTo(32, 0); ctx.lineTo(32, 64);
        ctx.moveTo(0, 32); ctx.lineTo(64, 32);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.stroke();
        const grad = ctx.createRadialGradient(32,32,0, 32,32,16);
        grad.addColorStop(0, 'rgba(255, 255, 200, 1)');
        grad.addColorStop(1, 'rgba(255, 255, 200, 0)');
        ctx.fillStyle = grad; ctx.fillRect(0,0,64,64);
        const tex = new THREE.CanvasTexture(canvas);

        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(CONFIG.sparkleCount * 3);
        const sizes = new Float32Array(CONFIG.sparkleCount);
        const data = [];
        for(let i=0; i<CONFIG.sparkleCount; i++) {
            const r = Math.random() * 35;
            const theta = Math.random() * Math.PI * 2;
            const h = (Math.random() - 0.5) * 70;
            pos[i*3] = r * Math.cos(theta);
            pos[i*3+1] = h;
            pos[i*3+2] = r * Math.sin(theta);
            sizes[i] = 0;
            data.push({ phase: Math.random()*Math.PI*2, speed: 1+Math.random()*2, baseScale: 1.5+Math.random() });
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        const mat = new THREE.PointsMaterial({
            map: tex, transparent: true, depthWrite: false,
            blending: THREE.AdditiveBlending, color: 0xFFD700
        });
        const system = new THREE.Points(geo, mat);
        scene.add(system);
        sparklesSystemRef.current = { mesh: system, data };
    };
    initSparkles();

    // --- Golden Particle Tree Overlay ---
    const initGoldenTree = () => {
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(CONFIG.goldenParticleCount * 3);
        // We store original positions to return to them after explosion
        const originalPos = new Float32Array(CONFIG.goldenParticleCount * 3);

        for(let i=0; i<CONFIG.goldenParticleCount; i++) {
            const rawRatio = Math.random();
            // Same shape logic as gifts
            const yRatio = Math.pow(rawRatio, 1.4) * 0.8 + 0.1;
            const y = (yRatio * CONFIG.treeHeight) - (CONFIG.treeHeight / 2) + 2;
            const maxR = (1 - Math.pow(yRatio, 0.8)) * CONFIG.treeRadius + 2;
            // Distribute randomly inside the cone volume (or near surface)
            const r = maxR * Math.sqrt(Math.random()); 
            const angle = Math.random() * Math.PI * 2;

            const x = Math.cos(angle) * r;
            const z = Math.sin(angle) * r;

            pos[i*3] = x;
            pos[i*3+1] = y;
            pos[i*3+2] = z;

            originalPos[i*3] = x;
            originalPos[i*3+1] = y;
            originalPos[i*3+2] = z;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const tex = createGlowTexture('rgba(255, 215, 0, 1)', 'rgba(255, 215, 0, 0)');
        const mat = new THREE.PointsMaterial({
            color: 0xFFD700,
            size: 0.5,
            map: tex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const mesh = new THREE.Points(geo, mat);
        scene.add(mesh);
        goldenTreeRef.current = { mesh, originalPos };
    };
    initGoldenTree();

    // --- Purple Ribbon ---
    const initRibbon = () => {
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(CONFIG.ribbonParticleCount * 3);
        const originalPos = new Float32Array(CONFIG.ribbonParticleCount * 3);
        
        const rotations = 4.5; // How many times it wraps around

        for(let i=0; i<CONFIG.ribbonParticleCount; i++) {
            const t = i / CONFIG.ribbonParticleCount; // 0 to 1
            const yRatio = t * 0.8 + 0.1;
            const y = (yRatio * CONFIG.treeHeight) - (CONFIG.treeHeight / 2) + 2;
            const maxR = (1 - Math.pow(yRatio, 0.8)) * (CONFIG.treeRadius + 4); // Slightly wider than tree
            
            const angle = t * Math.PI * 2 * rotations;
            
            // Add some "width" to the ribbon so it's a band, not a line
            const spread = (Math.random() - 0.5) * 3.0; 
            const r = maxR + spread;

            const x = Math.cos(angle) * r;
            const z = Math.sin(angle) * r;

            pos[i*3] = x;
            pos[i*3+1] = y;
            pos[i*3+2] = z;

            originalPos[i*3] = x;
            originalPos[i*3+1] = y;
            originalPos[i*3+2] = z;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        // Deep purple glow
        const tex = createGlowTexture('rgba(180, 0, 255, 1)', 'rgba(80, 0, 150, 0)');
        const mat = new THREE.PointsMaterial({
            color: 0xBF00FF, // Vivid Purple
            size: 0.7, // Slightly smaller to accommodate more density
            map: tex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.8
        });

        const mesh = new THREE.Points(geo, mat);
        scene.add(mesh);
        ribbonRef.current = { mesh, originalPos };
    };
    initRibbon();

    // --- Meteors ---
    const initMeteors = () => {
        const system = new THREE.Group();
        scene.add(system);
        const lines: any[] = [];
        for(let i=0; i<50; i++) {
            const geo = new THREE.BufferGeometry();
            const positions = new Float32Array(6);
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
            const line = new THREE.Line(geo, mat);
            line.userData = { active: false, speed: 0, velocity: new THREE.Vector3() };
            system.add(line);
            lines.push(line);
        }
        meteorsRef.current = {
            system, lines,
            spawn: () => {
                const line = lines.find(l => !l.userData.active);
                if(!line) return;
                const startX = (Math.random() - 0.5) * 200;
                const startY = 50 + Math.random() * 50;
                const startZ = (Math.random() - 0.5) * 100 - 50;
                const speed = 2 + Math.random() * 3;
                const angle = Math.PI * 1.2 + (Math.random()-0.5) * 0.5;
                const velocity = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(speed);
                const positions = line.geometry.attributes.position.array;
                positions[0] = startX; positions[1] = startY; positions[2] = startZ;
                positions[3] = startX; positions[4] = startY; positions[5] = startZ;
                line.geometry.attributes.position.needsUpdate = true;
                line.userData = { active: true, velocity, life: 1.0 };
                line.material.opacity = 1;
            },
            update: () => {
                if(Math.random() < 0.25) meteorsRef.current.spawn();
                lines.forEach(line => {
                    if(!line.userData.active) return;
                    const pos = line.geometry.attributes.position.array;
                    const v = line.userData.velocity;
                    pos[0] += v.x; pos[1] += v.y; pos[2] += v.z;
                    pos[3] += v.x * 0.92; pos[4] += v.y * 0.92; pos[5] += v.z * 0.92;
                    line.geometry.attributes.position.needsUpdate = true;
                    line.userData.life -= 0.015;
                    line.material.opacity = line.userData.life;
                    if(line.userData.life <= 0 || pos[1] < -50) {
                        line.userData.active = false; line.material.opacity = 0;
                    }
                });
            }
        };
    };
    initMeteors();

    // --- Gifts ---
    // Helper to create complex geometries
    const createHatGeometry = () => {
        const cone = new THREE.ConeGeometry(0.6, 1.4, 32);
        cone.translate(0, 0.7, 0);
        const rim = new THREE.TorusGeometry(0.6, 0.15, 12, 32);
        rim.rotateX(Math.PI / 2);
        const ball = new THREE.SphereGeometry(0.25, 16, 16);
        ball.translate(0, 1.4, 0);
        
        // Merge geometry
        const merged = mergeGeometries([cone, rim, ball]);
        cone.dispose(); rim.dispose(); ball.dispose();
        return merged;
    };

    const createStockingGeometry = () => {
        // Simple L-shape boot
        const leg = new THREE.CylinderGeometry(0.4, 0.45, 1.1, 32);
        leg.translate(0, 0.55, 0);
        
        const foot = new THREE.CylinderGeometry(0.42, 0.45, 0.8, 32);
        foot.rotateZ(Math.PI / 2.5);
        foot.translate(0.35, 0.15, 0);
        
        const heel = new THREE.SphereGeometry(0.43, 16, 16);
        heel.translate(0, 0.15, 0);

        const merged = mergeGeometries([leg, foot, heel]);
        leg.dispose(); foot.dispose(); heel.dispose();
        return merged;
    };

    const createCandyCaneGeometry = () => {
        const path = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, -0.6, 0),
            new THREE.Vector3(0, 0.6, 0),
            new THREE.Vector3(0.2, 0.9, 0),
            new THREE.Vector3(0.5, 0.7, 0)
        ]);
        const geo = new THREE.TubeGeometry(path, 20, 0.12, 8, false);
        return geo;
    };

    const initGifts = () => {
        const geometries = [
            new THREE.BoxGeometry(1.8, 1.8, 1.8),
            new THREE.BoxGeometry(1.3, 2.4, 1.3),
            new THREE.BoxGeometry(2.2, 1.0, 1.8),
            new THREE.CylinderGeometry(1.0, 1.0, 1.5, 32),
            new THREE.CylinderGeometry(1.2, 1.2, 1.3, 6),
            new THREE.DodecahedronGeometry(1.2, 0),
            new THREE.IcosahedronGeometry(1.3, 0),
            new THREE.TorusKnotGeometry(0.8, 0.3, 64, 8),
            createHatGeometry(),      // New Christmas Hat
            createStockingGeometry(), // New Christmas Stocking
            createCandyCaneGeometry() // New Candy Cane
        ];
        
        let materials: THREE.MeshStandardMaterial[] = [];
        for(let s=0; s<GiftTextureFactory.styles.length; s++) {
            materials.push(new THREE.MeshStandardMaterial({
                map: GiftTextureFactory.create(s),
                roughness: 0.25,  // Balanced roughness
                metalness: 0.6,  // Balanced metalness
                emissive: 0x886633, 
                emissiveIntensity: 0.4 // Reduced glow
            }));
        }
        materials.sort(() => Math.random() - 0.5);

        const vHeight = 2 * Math.tan((60 * Math.PI) / 360) * 85;
        const vWidth = vHeight * (window.innerWidth / window.innerHeight);
        const safeW = vWidth * 0.45;
        const safeH = vHeight * 0.45;

        const giftCollections: { mesh: THREE.InstancedMesh, data: any[] }[] = [];

        geometries.forEach((geo) => {
            materials.forEach((mat) => {
                const subCount = Math.floor(CONFIG.giftCount / (geometries.length * materials.length));
                const mesh = new THREE.InstancedMesh(geo, mat, subCount);
                mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
                scene.add(mesh);
                const data = [];

                for(let i=0; i<subCount; i++) {
                    const dummy = new THREE.Object3D();
                    const rawRatio = Math.random();
                    const yRatio = Math.pow(rawRatio, 1.5);
                    const y = (yRatio * CONFIG.treeHeight) - (CONFIG.treeHeight/2) + 2;
                    const maxR = (1 - Math.pow(yRatio, 0.8)) * CONFIG.treeRadius;
                    const r = maxR * (0.3 + Math.random() * 0.7);
                    const angle = Math.random() * Math.PI * 2;
                    const treePos = new THREE.Vector3(Math.cos(angle)*r, y, Math.sin(angle)*r);
                    
                    const explodePos = new THREE.Vector3(
                        (Math.random()-0.5)*2*safeW,
                        (Math.random()-0.5)*2*safeH,
                        (Math.random()-0.5)*30
                    );

                    dummy.position.copy(treePos);
                    dummy.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
                    dummy.updateMatrix();
                    mesh.setMatrixAt(i, dummy.matrix);

                    data.push({
                        index: i,
                        curPos: treePos.clone(),
                        treePos, explodePos,
                        driftOffset: Math.random() * 100,
                        driftSpeed: 1.0 + Math.random() * 1.0
                    });
                }
                giftCollections.push({ mesh, data });
            });
        });
        giftsRef.current = giftCollections;
    };
    initGifts();

    onLoadingComplete();

    // --- Animation Loop ---
    const raycaster = new THREE.Raycaster();
    const dummy = new THREE.Object3D();
    const tempVec = new THREE.Vector3();
    const animate = () => {
        frameIdRef.current = requestAnimationFrame(animate);
        const time = clockRef.current.getElapsedTime();
        const currentHandState = handStateRef.current;
        const isExploding = (currentHandState.gesture === 'OPEN' || currentHandState.gesture === 'PINCH');

        // Update Particles
        if (snowSystemRef.current) {
            const { mesh, velocities } = snowSystemRef.current;
            const targetOpacity = (!isExploding) ? 0.8 : 0.0;
            mesh.material.opacity += (targetOpacity - mesh.material.opacity) * 0.05;
            const pos = mesh.geometry.attributes.position.array;
            for(let i=0; i<CONFIG.snowCount; i++) {
                pos[i*3+1] += velocities[i*3+1];
                const wiggle = Math.sin(time * 0.5 + velocities[i*3+2]) * 0.02;
                pos[i*3] += velocities[i*3] + wiggle;
                pos[i*3+2] += velocities[i*3] + wiggle;
                if(pos[i*3+1] < -50) {
                    pos[i*3+1] = 50;
                    pos[i*3] = (Math.random() - 0.5) * 150;
                    pos[i*3+2] = (Math.random() - 0.5) * 150;
                }
            }
            mesh.geometry.attributes.position.needsUpdate = true;
        }

        // Update Fireflies
        if (firefliesRef.current) {
            const { mesh, data } = firefliesRef.current;
            const pos = mesh.geometry.attributes.position.array;
            const sizes = mesh.geometry.attributes.size.array;
            
            // Fade out when exploding, fade in when normal
            const targetOpacity = (!isExploding) ? 0.8 : 0.2;
            (mesh.material as THREE.Material).opacity += (targetOpacity - (mesh.material as THREE.Material).opacity) * 0.02;

            for(let i=0; i<CONFIG.fireflyCount; i++) {
                const d = data[i];
                // Organic floating movement
                pos[i*3] += Math.sin(time * d.speed + d.xOffset) * 0.05;
                pos[i*3+1] += Math.cos(time * d.speed * 0.8 + d.yOffset) * 0.05;
                pos[i*3+2] += Math.sin(time * d.speed * 1.2 + d.zOffset) * 0.05;
                
                // Pulse size
                const pulse = Math.sin(time * 2.0 + d.opacityPhase);
                sizes[i] = (2.5 + pulse * 1.0); // Base size variation
            }
            mesh.geometry.attributes.position.needsUpdate = true;
            mesh.geometry.attributes.size.needsUpdate = true;
        }

        // Update Golden Tree Particles
        if (goldenTreeRef.current) {
            const { mesh, originalPos } = goldenTreeRef.current;
            const pos = mesh.geometry.attributes.position.array;
            
            if (!isExploding) {
                // Rotate entire system
                mesh.rotation.y = time * 0.1;
                // Twinkle / Gentle movement
                for(let i=0; i<CONFIG.goldenParticleCount; i++) {
                    // Return to original shape
                    pos[i*3] += (originalPos[i*3] - pos[i*3]) * CONFIG.lerpSpeed;
                    pos[i*3+1] += (originalPos[i*3+1] - pos[i*3+1]) * CONFIG.lerpSpeed;
                    pos[i*3+2] += (originalPos[i*3+2] - pos[i*3+2]) * CONFIG.lerpSpeed;
                }
            } else {
                // Explode outward based on normal direction from center
                const expansionFactor = 2.5;
                for(let i=0; i<CONFIG.goldenParticleCount; i++) {
                    const ox = originalPos[i*3];
                    const oy = originalPos[i*3+1];
                    const oz = originalPos[i*3+2];
                    
                    // Simple radial expansion
                    const tx = ox * expansionFactor;
                    const ty = oy * expansionFactor; // Expand vertically too
                    const tz = oz * expansionFactor;

                    pos[i*3] += (tx - pos[i*3]) * CONFIG.lerpSpeed;
                    pos[i*3+1] += (ty - pos[i*3+1]) * CONFIG.lerpSpeed;
                    pos[i*3+2] += (tz - pos[i*3+2]) * CONFIG.lerpSpeed;
                }
            }
            mesh.geometry.attributes.position.needsUpdate = true;
        }

        // Update Ribbon Particles
        if (ribbonRef.current) {
            const { mesh, originalPos } = ribbonRef.current;
            const pos = mesh.geometry.attributes.position.array;
            
            if (!isExploding) {
                // Rotate ribbon slightly faster or opposite to tree
                mesh.rotation.y = -time * 0.15;
                
                for(let i=0; i<CONFIG.ribbonParticleCount; i++) {
                    pos[i*3] += (originalPos[i*3] - pos[i*3]) * CONFIG.lerpSpeed;
                    pos[i*3+1] += (originalPos[i*3+1] - pos[i*3+1]) * CONFIG.lerpSpeed;
                    pos[i*3+2] += (originalPos[i*3+2] - pos[i*3+2]) * CONFIG.lerpSpeed;
                }
            } else {
                 // Explode outward
                 const expansionFactor = 3.5; // Ribbon explodes wider
                 for(let i=0; i<CONFIG.ribbonParticleCount; i++) {
                     const ox = originalPos[i*3];
                     const oy = originalPos[i*3+1];
                     const oz = originalPos[i*3+2];
                     
                     const tx = ox * expansionFactor;
                     const ty = oy + (Math.sin(time + i) * 10); // Chaos
                     const tz = oz * expansionFactor;
 
                     pos[i*3] += (tx - pos[i*3]) * CONFIG.lerpSpeed;
                     pos[i*3+1] += (ty - pos[i*3+1]) * CONFIG.lerpSpeed;
                     pos[i*3+2] += (tz - pos[i*3+2]) * CONFIG.lerpSpeed;
                 }
            }
            mesh.geometry.attributes.position.needsUpdate = true;
        }

        if (sparklesSystemRef.current) {
            const { mesh, data } = sparklesSystemRef.current;
            const sizes = mesh.geometry.attributes.size.array;
            for(let i=0; i<CONFIG.sparkleCount; i++) {
                const s = Math.sin(time * data[i].speed + data[i].phase);
                sizes[i] = s > 0 ? s * data[i].baseScale : 0;
            }
            mesh.geometry.attributes.size.needsUpdate = true;
        }

        if (meteorsRef.current) meteorsRef.current.update();

        // Interaction Check
        let hoveredMesh: any = null;
        let hoveredIndex = -1;
        let hoveredPhoto: any = null;

        if (isExploding && currentHandState.hasHand) {
            raycaster.setFromCamera(new THREE.Vector2(currentHandState.ndc.x, currentHandState.ndc.y), camera);
            
            // Check photos first
            const photoIntersects = raycaster.intersectObjects(photoMeshesRef.current);
            if(photoIntersects.length > 0) {
                hoveredPhoto = photoIntersects[0].object;
            } else {
                // Check gifts
                for(const collection of giftsRef.current) {
                    const intersects = raycaster.intersectObject(collection.mesh);
                    if(intersects.length > 0) {
                        hoveredMesh = collection.mesh;
                        hoveredIndex = intersects[0].instanceId!;
                        break;
                    }
                }
            }
        }

        // Update Gifts
        giftsRef.current.forEach(({ mesh, data }) => {
            let scale = 1.0;
            data.forEach(d => {
                let targetPos;
                let targetRot;
                scale = 1.0;

                if (!isExploding) {
                    targetPos = d.treePos;
                    dummy.rotation.set(0,0,0);
                    dummy.rotation.y = time * 0.5 + d.index * 0.1;
                    targetRot = dummy.rotation;
                } else {
                    // Fixed: Removed negative multiplier to fix direction (Left hand -> Left movement)
                    let tx = d.explodePos.x + (currentHandState.ndc.x * 10);
                    let ty = d.explodePos.y + (currentHandState.ndc.y * 8);
                    let tz = d.explodePos.z;

                    const speed = d.driftSpeed;
                    const floatX = Math.sin(time * 0.2 * speed + d.driftOffset) * 4;
                    const floatY = Math.cos(time * 0.15 * speed + d.driftOffset) * 3;
                    const floatZ = Math.sin(time * 0.1 * speed + d.driftOffset * 2) * 4;

                    targetPos = tempVec.set(tx + floatX, ty + floatY, tz + floatZ);
                    
                    dummy.rotation.set(Math.sin(time*0.1+d.index)*0.5, Math.cos(time*0.1+d.index)*0.5, 0);
                    targetRot = dummy.rotation;

                    if (mesh === hoveredMesh && d.index === hoveredIndex) {
                        scale = 1.8;
                        targetPos.lerp(camera.position, 0.2);
                        dummy.lookAt(camera.position);
                        targetRot = dummy.rotation;
                    }
                }

                d.curPos.lerp(targetPos, CONFIG.lerpSpeed);
                if(isExploding) dummy.rotation.copy(targetRot);
                else dummy.rotation.y = time * 0.5 + d.index * 0.1;
                
                dummy.position.copy(d.curPos);
                dummy.scale.set(scale, scale, scale);
                dummy.updateMatrix();
                mesh.setMatrixAt(d.index, dummy.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
            if(!isExploding) mesh.rotation.y += 0.002;
            else mesh.rotation.y *= 0.9;
        });

        // Update Photos
        if (photoGroupRef.current) {
            if(!isExploding) photoGroupRef.current.rotation.y += 0.002;
            else photoGroupRef.current.rotation.y *= 0.9;

            const vHeight = 2 * Math.tan((60 * Math.PI) / 360) * 85;
            const vWidth = vHeight * (window.innerWidth / window.innerHeight);
            const limitX = vWidth * 0.45;
            const limitY = vHeight * 0.45;

            photoMeshesRef.current.forEach(mesh => {
                let targetPos, targetScale = 0;
                if(isExploding) {
                    mesh.userData.explodePos.add(mesh.userData.velocity);
                    if(mesh.userData.explodePos.x > limitX || mesh.userData.explodePos.x < -limitX) mesh.userData.velocity.x *= -1;
                    if(mesh.userData.explodePos.y > limitY || mesh.userData.explodePos.y < -limitY) mesh.userData.velocity.y *= -1;

                    // Fixed: Removed negative multiplier
                    let tx = mesh.userData.explodePos.x + (currentHandState.ndc.x * 10);
                    let ty = mesh.userData.explodePos.y + (currentHandState.ndc.y * 8);
                    
                    targetPos = tempVec.set(tx, ty, mesh.userData.explodePos.z);
                    targetScale = 1.0;
                    mesh.lookAt(camera.position);
                    mesh.rotation.y -= photoGroupRef.current!.rotation.y;
                    mesh.rotation.z = Math.sin(time * 0.2 + mesh.userData.driftOffset) * 0.1;

                    if(hoveredPhoto === mesh) {
                        targetScale = 1.5;
                        targetPos.lerp(camera.position, 0.15);
                    }
                    if(currentHandState.gesture === 'PINCH' && hoveredPhoto === mesh) {
                        targetScale = 3.0;
                        targetPos.lerp(camera.position, 0.3);
                    }
                } else {
                    targetPos = mesh.userData.treePos;
                    targetScale = 0.6;
                    mesh.lookAt(0, mesh.position.y, 0);
                    mesh.rotateY(Math.PI);
                }
                mesh.position.lerp(targetPos, CONFIG.lerpSpeed);
                mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), CONFIG.lerpSpeed);
            });
        }

        // Hand rotation effect on tree
        if(!isExploding && currentHandState.hasHand && photoGroupRef.current) {
            const rotSpeed = currentHandState.ndc.x * 0.05;
            giftsRef.current.forEach(g => g.mesh.rotation.y += rotSpeed);
            photoGroupRef.current.rotation.y += rotSpeed;
            if(goldenTreeRef.current) goldenTreeRef.current.mesh.rotation.y += rotSpeed;
            if(ribbonRef.current) ribbonRef.current.mesh.rotation.y += rotSpeed;
        }

        // Star Animation
        if(isExploding) topStar.scale.lerp(new THREE.Vector3(0,0,0), 0.1);
        else {
            topStar.scale.lerp(new THREE.Vector3(1,1,1), 0.1);
            topStar.rotation.y += 0.02;
        }

        composer.render();
    };
    animate();

    const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        composer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameIdRef.current);
        if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, []); // Only run once on mount

  return <div ref={containerRef} className="absolute inset-0 z-0" />;
};

export default ThreeScene;