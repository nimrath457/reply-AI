import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CameraPreset, LanguageOption } from '../../types.ts';

export interface SceneTelemetry {
  faqCount: number;
  productCount: number;
  generationCount: number;
  dailyUsed: number;
  dailyLimit: number;
  activeLanguage: LanguageOption;
  isGenerating: boolean;
}

interface ReplyPilot3DSceneProps {
  preset: CameraPreset;
  explodedAmount: number;
  lightingMood: 'studio' | 'midnight';
  telemetry: SceneTelemetry;
  interactive?: boolean;
  scrollProgress?: number;
  onSelectStation?: (station: CameraPreset) => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [6.2, 4.1, 8.0], target: [0, 1.2, 0] },
  generate: { pos: [2.6, 2.2, 4.0], target: [0, 1.55, 0] },
  business: { pos: [-5.5, 2.8, 3.7], target: [-3.1, 0.95, 0.2] },
  knowledge: { pos: [5.4, 2.9, 3.6], target: [3.1, 1.05, 0.2] },
  history: { pos: [3.6, 3.0, -4.8], target: [1.9, 0.95, -2.5] },
  billing: { pos: [-3.8, 3.1, -4.6], target: [-2.0, 1.0, -2.4] },
};

const LANGUAGE_ACCENT: Record<LanguageOption, number> = {
  English: 0x3b82f6,
  Hindi: 0x10b981,
  Telugu: 0xf59e0b,
};

// Reusable module-level math objects (Zero GC inside render loop)
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _cursorFloorTarget = new THREE.Vector3(0, 0.24, 0);
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.24);
const _cursorRay = new THREE.Raycaster();
const _cursorNdcVec = new THREE.Vector2();
const _tempColor = new THREE.Color();
const _dummyObj = new THREE.Object3D();

function createPlinthDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#070f20';
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 480);
    grad.addColorStop(0, '#182b52');
    grad.addColorStop(0.6, '#0b1529');
    grad.addColorStop(1, '#050a16');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.32)';
    ctx.lineWidth = 2;
    [120, 210, 310, 410, 455].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    for (let i = 0; i < 96; i++) {
      const angle = (i / 96) * Math.PI * 2;
      const isMajor = i % 8 === 0;
      const rIn = isMajor ? 416 : 434;
      const rOut = 450;
      ctx.strokeStyle = isMajor ? 'rgba(96, 165, 250, 0.7)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rIn, cy + Math.sin(angle) * rIn);
      ctx.lineTo(cx + Math.cos(angle) * rOut, cy + Math.sin(angle) * rOut);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120);
      ctx.lineTo(cx + Math.cos(a) * 410, cy + Math.sin(a) * 410);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.28)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChatBubbleShape(): THREE.Shape {
  const shape = new THREE.Shape();
  const w = 0.96;
  const h = 0.7;
  const r = 0.2;
  shape.moveTo(-w + r, -h);
  shape.lineTo(-0.32, -h);
  shape.lineTo(-0.56, -h - 0.28);
  shape.lineTo(-0.08, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  return shape;
}

function createStarShape(outerR: number, innerR: number): THREE.Shape {
  const shape = new THREE.Shape();
  const points = 4;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export const ReplyPilot3DScene: React.FC<ReplyPilot3DSceneProps> = ({
  preset,
  explodedAmount,
  lightingMood,
  telemetry,
  interactive = true,
  scrollProgress = 0,
  onSelectStation,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const presetRef = useRef<CameraPreset>(preset);
  const explodedRef = useRef<number>(explodedAmount);
  const moodRef = useRef<'studio' | 'midnight'>(lightingMood);
  const telemetryRef = useRef<SceneTelemetry>(telemetry);
  const scrollRef = useRef<number>(scrollProgress);
  const onSelectRef = useRef(onSelectStation);
  const transitionActiveRef = useRef<boolean>(false);
  const cursorNdcRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const userDraggedRef = useRef<boolean>(false);

  useEffect(() => {
    if (presetRef.current !== preset) {
      presetRef.current = preset;
      transitionActiveRef.current = true;
      userDraggedRef.current = false;
    }
  }, [preset]);

  useEffect(() => {
    explodedRef.current = explodedAmount;
  }, [explodedAmount]);

  useEffect(() => {
    moodRef.current = lightingMood;
  }, [lightingMood]);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    onSelectRef.current = onSelectStation;
  }, [onSelectStation]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const bgStudio = new THREE.Color(0x050a18);
    const bgMidnight = new THREE.Color(0x02050e);
    scene.background = bgStudio.clone();
    scene.fog = new THREE.FogExp2(0x050a18, 0.028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    const initialPreset = CAMERA_PRESETS[presetRef.current];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = interactive;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 4.0;
    controls.maxDistance = 16.5;
    controls.target.set(...initialPreset.target);
    controls.update();

    const onControlStart = () => {
      transitionActiveRef.current = false;
      userDraggedRef.current = true;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Studio Lighting Rig + Cursor-Tracked Beacon Light
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.9);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.45);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const coreGlowLight = new THREE.PointLight(0x60a5fa, 2.4, 9, 2);
    coreGlowLight.position.set(0, 1.85, 0);
    scene.add(coreGlowLight);

    const cursorLight = new THREE.PointLight(0x38bdf8, 2.2, 6.5, 2);
    cursorLight.position.set(0, 1.4, 2);
    scene.add(cursorLight);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // PBR Materials
    const navyAnodizedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.35,
        metalness: 0.78,
      }),
    );
    const brushedSteelMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        roughness: 0.18,
        metalness: 0.92,
        anisotropy: 0.75,
      }),
    );
    const cobaltAccentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.22,
        metalness: 0.7,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.55,
      }),
    );
    const sapphireGlassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        metalness: 0.05,
        roughness: 0.08,
        transmission: isSoftwareGl ? 0 : 0.85,
        transparent: true,
        opacity: isSoftwareGl ? 0.36 : 1.0,
        ior: 1.52,
        thickness: 0.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        depthWrite: false,
      }),
    );
    const starCoreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x3b82f6,
        emissiveIntensity: 1.6,
        roughness: 0.2,
        metalness: 0.4,
      }),
    );
    const slateFloorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x070e1d,
        roughness: 0.82,
        metalness: 0.14,
      }),
    );

    // 1. Studio Ground & Architectural Plinth (grounded at y=0)
    const groundMesh = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(32, 64)),
      slateFloorMat,
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const plinthBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(4.6, 4.95, 0.22, 64)),
      navyAnodizedMat,
    );
    plinthBase.position.y = 0.11;
    plinthBase.receiveShadow = true;
    plinthBase.castShadow = true;
    scene.add(plinthBase);

    const plinthTrim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.62, 0.048, 16, 72)),
      brushedSteelMat,
    );
    plinthTrim.rotation.x = Math.PI / 2;
    plinthTrim.position.y = 0.22;
    scene.add(plinthTrim);

    const dialTex = trackTex(createPlinthDialTexture(renderer.capabilities.getMaxAnisotropy()));
    const dialMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: dialTex,
        roughness: 0.42,
        metalness: 0.38,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const dialMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.52, 64)), dialMat);
    dialMesh.rotation.x = -Math.PI / 2;
    dialMesh.position.y = 0.225;
    dialMesh.receiveShadow = true;
    scene.add(dialMesh);

    const shadowTex = trackTex(createContactShadowTexture());
    const contactShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    const contactPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.6, 3.6)),
      contactShadowMat,
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.232;
    scene.add(contactPlane);

    // Cursor 3D Floor Reticle Ring
    const cursorReticleGroup = new THREE.Group();
    cursorReticleGroup.position.set(0, 0.245, 0);
    scene.add(cursorReticleGroup);
    const reticleOuter = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(0.28, 0.34, 32)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x60a5fa,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      ),
    );
    reticleOuter.rotation.x = -Math.PI / 2;
    cursorReticleGroup.add(reticleOuter);

    const reticleInner = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.08, 24)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      ),
    );
    reticleInner.rotation.x = -Math.PI / 2;
    cursorReticleGroup.add(reticleInner);

    // 48 Instanced perimeter calibration pylons
    const markerGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.28));
    const markerInstanced = new THREE.InstancedMesh(markerGeo, brushedSteelMat, 48);
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const radius = 5.55;
      const scaleMod = i % 4 === 0 ? 1.4 : 0.85;
      _dummyObj.position.set(Math.cos(angle) * radius, 0.04 * scaleMod, Math.sin(angle) * radius);
      _dummyObj.rotation.set(0, -angle + Math.PI / 2, 0);
      _dummyObj.scale.set(1, scaleMod, 1);
      _dummyObj.updateMatrix();
      markerInstanced.setMatrixAt(i, _dummyObj.matrix);
      _tempColor.setHex(i % 4 === 0 ? 0x60a5fa : 0x64748b);
      markerInstanced.setColorAt(i, _tempColor);
    }
    markerInstanced.instanceMatrix.needsUpdate = true;
    if (markerInstanced.instanceColor) markerInstanced.instanceColor.needsUpdate = true;
    markerInstanced.computeBoundingSphere();
    scene.add(markerInstanced);

    // 64 Instanced Floating Orbital Data Satellites
    const orbitCount = 64;
    const orbitGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
    const orbitInstanced = new THREE.InstancedMesh(orbitGeo, cobaltAccentMat, orbitCount);
    orbitInstanced.frustumCulled = false;
    const orbitSeeds = Array.from({ length: orbitCount }, (_, i) => ({
      radius: 2.3 + (i % 5) * 0.85,
      speed: (0.14 + (i % 7) * 0.045) * (i % 2 === 0 ? 1 : -1),
      phase: (i / orbitCount) * Math.PI * 2,
      baseY: 0.7 + (i % 6) * 0.42,
      scale: 0.75 + (i % 4) * 0.22,
    }));
    scene.add(orbitInstanced);

    // 2. Central ReplyPilot AI Core (Composite 8-Part Group)
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 0.225, 0);
    scene.add(coreGroup);

    const pedestalFoot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 0.28, 32)),
      navyAnodizedMat,
    );
    pedestalFoot.position.y = 0.14;
    pedestalFoot.castShadow = true;
    pedestalFoot.receiveShadow = true;
    coreGroup.add(pedestalFoot);

    const collarRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.76, 0.86, 0.14, 32)),
      brushedSteelMat,
    );
    collarRing.position.y = 0.35;
    collarRing.castShadow = true;
    coreGroup.add(collarRing);

    const statorCore = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 0.26, 24)),
      cobaltAccentMat,
    );
    statorCore.position.y = 0.55;
    coreGroup.add(statorCore);

    // Explodable & Cursor-Reactive Upper Chat-Bubble Assembly
    const bubbleAssembly = new THREE.Group();
    bubbleAssembly.position.y = 1.5;
    coreGroup.add(bubbleAssembly);

    const bubbleGeo = trackGeo(
      new THREE.ExtrudeGeometry(createChatBubbleShape(), {
        depth: 0.32,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.07,
        bevelThickness: 0.07,
      }),
    );
    bubbleGeo.center();

    const bubbleGlass = new THREE.Mesh(bubbleGeo, sapphireGlassMat);
    bubbleGlass.renderOrder = 4;
    bubbleAssembly.add(bubbleGlass);

    const starGeo = trackGeo(
      new THREE.ExtrudeGeometry(createStarShape(0.38, 0.14), {
        depth: 0.12,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.025,
        bevelThickness: 0.025,
      }),
    );
    starGeo.center();
    const starCoreMesh = new THREE.Mesh(starGeo, starCoreMat);
    starCoreMesh.renderOrder = 2;
    bubbleAssembly.add(starCoreMesh);

    const gimbalOuter = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.42, 0.034, 16, 64)),
      brushedSteelMat,
    );
    gimbalOuter.position.y = 1.5;
    gimbalOuter.rotation.x = Math.PI * 0.32;
    coreGroup.add(gimbalOuter);

    const gimbalInner = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.2, 0.028, 16, 64)),
      cobaltAccentMat,
    );
    gimbalInner.position.y = 1.5;
    gimbalInner.rotation.y = Math.PI * 0.25;
    coreGroup.add(gimbalInner);

    // 3. Interactive Spatial Stations + Animated Signal Conduits
    const clickables: THREE.Object3D[] = [];
    const conduitCurves: THREE.CatmullRomCurve3[] = [];
    const pulseMeshes: THREE.Mesh[] = [];

    const addStationHitbox = (
      parent: THREE.Object3D,
      stationId: CameraPreset,
      size: [number, number, number],
      yOffset: number,
    ) => {
      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(...size)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false })),
      );
      hitMesh.position.y = yOffset;
      hitMesh.layers.set(1);
      hitMesh.userData['stationId'] = stationId;
      parent.add(hitMesh);
      clickables.push(hitMesh);
    };

    addStationHitbox(coreGroup, 'generate', [2.2, 2.2, 2.2], 1.5);

    const pulseGeo = trackGeo(new THREE.SphereGeometry(0.065, 12, 12));
    const pulseMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x93c5fd }),
    );

    const createConduit = (endX: number, endZ: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.28, 0),
        new THREE.Vector3(endX * 0.45, 0.38, endZ * 0.45),
        new THREE.Vector3(endX, 0.28, endZ),
      ]);
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.025, 8, false));
      const tube = new THREE.Mesh(tubeGeo, cobaltAccentMat);
      scene.add(tube);
      conduitCurves.push(curve);

      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      scene.add(pulse);
      pulseMeshes.push(pulse);
    };

    // Station A: Business Identity Hub (-3.1, 0, 0.2)
    const bizGroup = new THREE.Group();
    bizGroup.position.set(-3.1, 0.225, 0.2);
    scene.add(bizGroup);
    createConduit(-3.1, 0.2);

    const bizBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.62, 0.72, 0.14, 24)),
      navyAnodizedMat,
    );
    bizBase.position.y = 0.07;
    bizBase.castShadow = true;
    bizGroup.add(bizBase);

    const bizTower = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.58, 1.05, 0.34)),
      navyAnodizedMat,
    );
    bizTower.position.y = 0.66;
    bizTower.castShadow = true;
    bizGroup.add(bizTower);

    const bizPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.76, 0.38)),
      brushedSteelMat,
    );
    bizPlate.position.y = 0.68;
    bizGroup.add(bizPlate);

    const bizBeacon = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.4)),
      cobaltAccentMat,
    );
    bizBeacon.position.y = 1.24;
    bizGroup.add(bizBeacon);
    addStationHitbox(bizGroup, 'business', [1.4, 1.6, 1.4], 0.75);

    // Station B: Knowledge Vault (3.1, 0, 0.2)
    const knowGroup = new THREE.Group();
    knowGroup.position.set(3.1, 0.225, 0.2);
    scene.add(knowGroup);
    createConduit(3.1, 0.2);

    const knowBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.66, 0.76, 0.14, 24)),
      navyAnodizedMat,
    );
    knowBase.position.y = 0.07;
    knowBase.castShadow = true;
    knowGroup.add(knowBase);

    const knowLayers: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const layerMesh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.64 - i * 0.05, 0.14, 0.64 - i * 0.05)),
        i % 2 === 0 ? brushedSteelMat : cobaltAccentMat,
      );
      layerMesh.position.y = 0.28 + i * 0.24;
      layerMesh.rotation.y = i * 0.22;
      layerMesh.castShadow = true;
      knowGroup.add(layerMesh);
      knowLayers.push(layerMesh);
    }
    addStationHitbox(knowGroup, 'knowledge', [1.5, 1.8, 1.5], 0.8);

    // Station C: History Archive (1.9, 0, -2.5)
    const histGroup = new THREE.Group();
    histGroup.position.set(1.9, 0.225, -2.5);
    scene.add(histGroup);
    createConduit(1.9, -2.5);

    const histBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.58, 0.68, 0.14, 24)),
      navyAnodizedMat,
    );
    histBase.position.y = 0.07;
    histGroup.add(histBase);

    const histSlabs: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const slab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.58, 0.66, 0.11)),
        i === 1 ? cobaltAccentMat : brushedSteelMat,
      );
      slab.position.set(0, 0.52, (i - 1) * 0.22);
      slab.castShadow = true;
      histGroup.add(slab);
      histSlabs.push(slab);
    }
    addStationHitbox(histGroup, 'history', [1.4, 1.5, 1.4], 0.7);

    // Station D: Quota Telemetry Ring (-2.0, 0, -2.4)
    const billGroup = new THREE.Group();
    billGroup.position.set(-2.0, 0.225, -2.4);
    scene.add(billGroup);
    createConduit(-2.0, -2.4);

    const billBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.6, 0.7, 0.14, 24)),
      navyAnodizedMat,
    );
    billBase.position.y = 0.07;
    billGroup.add(billBase);

    const billPillar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.76, 24)),
      brushedSteelMat,
    );
    billPillar.position.y = 0.52;
    billGroup.add(billPillar);

    const quotaRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.6,
      }),
    );
    const quotaRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.46, 0.065, 16, 48)),
      quotaRingMat,
    );
    quotaRing.position.y = 0.96;
    quotaRing.rotation.x = Math.PI * 0.35;
    billGroup.add(quotaRing);
    addStationHitbox(billGroup, 'billing', [1.4, 1.6, 1.4], 0.75);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Global Window Cursor Tracking for whole-app 3D reactivity
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastMoveCheck = 0;

    const handleWindowPointerMove = (e: PointerEvent) => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      cursorNdcRef.current.x = (e.clientX / vw) * 2 - 1;
      cursorNdcRef.current.y = -(e.clientY / vh) * 2 + 1;

      if (!interactive) return;
      const now = performance.now();
      if (now - lastMoveCheck < 60) return;
      lastMoveCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    let pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (!interactive) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const stationId = hits[0].object.userData['stationId'] as CameraPreset | undefined;
        if (stationId && onSelectRef.current) {
          onSelectRef.current(stationId);
        }
      }
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const tState = telemetryRef.current;
      const explode = explodedRef.current;
      const cx = cursorNdcRef.current.x;
      const cy = cursorNdcRef.current.y;
      const scroll = scrollRef.current;

      // Smoothly update studio mood colors
      const targetBg = moodRef.current === 'midnight' ? bgMidnight : bgStudio;
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(targetBg, 1 - Math.exp(-4 * delta));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(targetBg, 1 - Math.exp(-4 * delta));
      }

      // Cursor 3D ray-plane intersection for spotlight + reticle
      _cursorNdcVec.set(cx, cy);
      _cursorRay.setFromCamera(_cursorNdcVec, camera);
      if (_cursorRay.ray.intersectPlane(_floorPlane, _cursorFloorTarget)) {
        _cursorFloorTarget.x = THREE.MathUtils.clamp(_cursorFloorTarget.x, -4.4, 4.4);
        _cursorFloorTarget.z = THREE.MathUtils.clamp(_cursorFloorTarget.z, -4.4, 4.4);
        cursorReticleGroup.position.x = THREE.MathUtils.damp(
          cursorReticleGroup.position.x,
          _cursorFloorTarget.x,
          10,
          delta,
        );
        cursorReticleGroup.position.z = THREE.MathUtils.damp(
          cursorReticleGroup.position.z,
          _cursorFloorTarget.z,
          10,
          delta,
        );
        cursorLight.position.x = cursorReticleGroup.position.x;
        cursorLight.position.z = cursorReticleGroup.position.z;
        cursorLight.position.y = 1.15;
      }
      cursorReticleGroup.rotation.y += delta * 0.9;

      // Camera positioning: combines Preset + Scroll Flight + Real-Time Cursor Parallax
      if (!userDraggedRef.current) {
        const goal = CAMERA_PRESETS[presetRef.current];
        const scrollAngle = scroll * Math.PI * 0.72;
        const parallaxX = cx * 2.1;
        const parallaxY = cy * 1.15;

        if (presetRef.current === 'overview' && scroll > 0.005) {
          const baseRadius = 9.4 - scroll * 2.2;
          _camGoal.set(
            Math.sin(0.65 + scrollAngle) * baseRadius + parallaxX,
            4.1 - scroll * 1.1 + parallaxY,
            Math.cos(0.65 + scrollAngle) * baseRadius,
          );
          _targetGoal.set(cx * 0.38, 1.2 + cy * 0.22, 0);
        } else {
          _camGoal.set(
            goal.pos[0] + parallaxX,
            goal.pos[1] + parallaxY,
            goal.pos[2] - cx * 0.65,
          );
          _targetGoal.set(
            goal.target[0] + cx * 0.35,
            goal.target[1] + cy * 0.22,
            goal.target[2],
          );
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 4.8, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 4.8, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 4.8, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 5.4, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 5.4, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 5.4, delta);
      }

      // Language accent color + cursor-reactive Core tilt
      const targetAccent = LANGUAGE_ACCENT[tState.activeLanguage] ?? 0x3b82f6;
      starCoreMat.emissive.lerp(_tempColor.setHex(targetAccent), 1 - Math.exp(-5 * delta));
      starCoreMat.color.lerp(_tempColor.setHex(targetAccent), 1 - Math.exp(-5 * delta));
      coreGlowLight.color.lerp(_tempColor.setHex(targetAccent), 1 - Math.exp(-5 * delta));

      const spinSpeed = tState.isGenerating ? 2.9 : 0.48;
      bubbleAssembly.position.y = THREE.MathUtils.damp(
        bubbleAssembly.position.y,
        1.5 + explode * 0.95 + Math.sin(elapsed * 1.5) * 0.055,
        6,
        delta,
      );
      bubbleAssembly.rotation.y = THREE.MathUtils.damp(
        bubbleAssembly.rotation.y,
        cx * 0.72 + Math.sin(elapsed * 0.5) * 0.14,
        5.5,
        delta,
      );
      bubbleAssembly.rotation.x = THREE.MathUtils.damp(
        bubbleAssembly.rotation.x,
        -cy * 0.42,
        5.5,
        delta,
      );
      starCoreMesh.rotation.z -= delta * spinSpeed * 0.9;

      gimbalOuter.position.y = THREE.MathUtils.damp(
        gimbalOuter.position.y,
        1.5 + explode * 0.45,
        6,
        delta,
      );
      gimbalOuter.rotation.z += delta * spinSpeed * 0.65;
      gimbalOuter.rotation.y = THREE.MathUtils.damp(gimbalOuter.rotation.y, cx * 0.35, 4, delta);

      gimbalInner.position.y = THREE.MathUtils.damp(
        gimbalInner.position.y,
        1.5 + explode * 0.72,
        6,
        delta,
      );
      gimbalInner.rotation.x -= delta * spinSpeed * 0.75;

      // Update instanced orbital data satellites
      for (let i = 0; i < orbitCount; i++) {
        const s = orbitSeeds[i];
        const a = s.phase + elapsed * s.speed * (tState.isGenerating ? 2.2 : 1);
        _dummyObj.position.set(
          Math.cos(a) * s.radius,
          s.baseY + Math.sin(elapsed * 1.3 + s.phase) * 0.15 + cy * 0.18,
          Math.sin(a) * s.radius,
        );
        _dummyObj.rotation.set(a, a * 0.7, 0);
        _dummyObj.scale.setScalar(s.scale);
        _dummyObj.updateMatrix();
        orbitInstanced.setMatrixAt(i, _dummyObj.matrix);
      }
      orbitInstanced.instanceMatrix.needsUpdate = true;

      // Animate data-pulse spheres along conduits
      for (let i = 0; i < conduitCurves.length; i++) {
        const t = ((elapsed * (tState.isGenerating ? 1.1 : 0.35) + i * 0.25) % 1);
        conduitCurves[i].getPointAt(t, _camGoal);
        pulseMeshes[i].position.copy(_camGoal);
      }

      // Station reactions to real data + exploded slider
      const knowScale = Math.min(1.35, 1 + (tState.faqCount + tState.productCount) * 0.02);
      knowLayers.forEach((layer, idx) => {
        const targetY = 0.28 + idx * (0.24 * knowScale + explode * 0.14);
        layer.position.y = THREE.MathUtils.damp(layer.position.y, targetY, 6, delta);
        layer.rotation.y += delta * (0.25 + idx * 0.05);
      });

      histSlabs.forEach((slab, idx) => {
        const lift = 0.52 + explode * (idx * 0.18) + Math.min(0.25, tState.generationCount * 0.008);
        slab.position.y = THREE.MathUtils.damp(slab.position.y, lift, 6, delta);
      });

      const quotaRatio = tState.dailyLimit > 0 ? Math.min(1, tState.dailyUsed / tState.dailyLimit) : 0;
      quotaRing.rotation.z += delta * (0.35 + quotaRatio * 1.2);
      quotaRing.position.y = THREE.MathUtils.damp(
        quotaRing.position.y,
        0.96 + explode * 0.35,
        6,
        delta,
      );

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [interactive]);

  if (webglUnavailable) {
    return (
      <div
        className="w-full h-full flex items-center justify-center bg-[#050a18] text-slate-300"
        aria-label="3D Studio fallback backdrop"
      >
        <div className="text-center px-6 py-8 rounded-2xl border border-slate-800 bg-[#0f172a] max-w-md">
          <p className="font-display text-lg font-semibold text-white mb-2">
            ReplyPilot Spatial Engine
          </p>
          <p className="text-sm text-slate-400">
            Hardware 3D acceleration is unavailable in this browser session. All ReplyPilot AI workflows remain fully active.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full select-none"
      aria-label="Interactive 3D ReplyPilot AI Spatial Command Hub"
    />
  );
};
