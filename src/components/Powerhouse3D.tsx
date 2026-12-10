"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  Compass,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { GENSET_UNITS } from "@/lib/gensetSpecs";
import { GensetId } from "@/types/genset";

type CameraPresetKey = "iso" | "front" | "top" | "mdp";

interface CameraPreset {
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  iso: {
    label: "Isometrik",
    position: [0.6, 9.2, 13.4],
    target: [0, 0.9, 0.1],
  },
  front: {
    label: "Depan",
    position: [0, 4.2, 15.2],
    target: [0, 1.2, 0],
  },
  top: {
    label: "Atas (SLD)",
    position: [0, 16.8, 2.6],
    target: [0, 0.4, 0.1],
  },
  mdp: {
    label: "Fokus MDP",
    position: [8.4, 4.4, 6.4],
    target: [4.8, 1.5, 0],
  },
};

interface Powerhouse3DProps {
  activeUnit: GensetId;
  onSelectUnit: (unitId: GensetId) => void;
  effectiveKw: number;
  loadPct: number;
  voltAvg: number;
  freq: number;
  anomalyCount: number;
}

interface PathVisual {
  points: THREE.Vector3[];
  cumLengths: number[];
  totalLength: number;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  pulses: THREE.Mesh[];
  pulseMat: THREE.MeshBasicMaterial;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderUnitLabelCanvas(
  canvas: HTMLCanvasElement,
  title: string,
  subtitle: string,
  isOnline: boolean,
  accentHex: string,
  hasAnomaly: boolean
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const border = hasAnomaly && isOnline ? "#fb7185" : isOnline ? accentHex : "#475569";
  ctx.fillStyle = isOnline ? "rgba(8, 18, 34, 0.94)" : "rgba(15, 23, 42, 0.84)";
  drawRoundedRect(ctx, 6, 6, w - 12, h - 12, 22);
  ctx.fill();
  ctx.lineWidth = isOnline ? 5 : 3;
  ctx.strokeStyle = border;
  ctx.stroke();

  // Status dot
  ctx.beginPath();
  ctx.arc(38, 46, 10, 0, Math.PI * 2);
  ctx.fillStyle = hasAnomaly && isOnline ? "#fb7185" : isOnline ? accentHex : "#64748b";
  ctx.fill();

  // Title
  ctx.fillStyle = isOnline ? "#ffffff" : "#cbd5e1";
  ctx.font = "800 32px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(title, 62, 57);

  // Badge pill
  const badgeText = hasAnomaly && isOnline ? "ANOMALI" : isOnline ? "ONLINE" : "STANDBY";
  ctx.fillStyle =
    hasAnomaly && isOnline
      ? "#e11d48"
      : isOnline
        ? accentHex
        : "#334155";
  drawRoundedRect(ctx, w - 162, 24, 138, 42, 21);
  ctx.fill();
  ctx.fillStyle = isOnline ? "#ffffff" : "#cbd5e1";
  ctx.font = "800 21px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, w - 93, 52);

  // Subtitle
  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 22px Inter, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(subtitle, 30, 102);
}

function renderMdpScreenCanvas(
  canvas: HTMLCanvasElement,
  kw: number,
  loadPct: number,
  activeUnit: GensetId,
  voltAvg: number,
  freq: number,
  anomalyCount: number
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  const isAuto = GENSET_UNITS[activeUnit].mode === "AUTO";
  const accent = anomalyCount > 0 ? "#fb7185" : isAuto ? "#38bdf8" : "#fbbf24";

  ctx.fillStyle = "#060e1d";
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Header
  ctx.fillStyle = "#94a3b8";
  ctx.font = "800 22px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MAIN DISTRIBUTION PANEL", w / 2, 50);

  // Main kW readout
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 84px Inter, system-ui, sans-serif";
  ctx.fillText(`${kw.toFixed(1)}`, w / 2 - 26, 154);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 32px Inter, system-ui, sans-serif";
  ctx.fillText("kW", w / 2 + 128, 154);

  // Load & source pill
  ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
  drawRoundedRect(ctx, 36, 180, w - 72, 48, 14);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = "800 24px Inter, system-ui, sans-serif";
  ctx.fillText(
    `LOAD ${loadPct.toFixed(1)}% • SUMBER: ${activeUnit}${!isAuto ? " (MANUAL)" : ""}`,
    w / 2,
    212
  );

  // Bottom 2 metric tiles
  ctx.fillStyle = "#0f1c32";
  drawRoundedRect(ctx, 36, 248, 206, 98, 16);
  ctx.fill();
  drawRoundedRect(ctx, 270, 248, 206, 98, 16);
  ctx.fill();

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.fillText("VOLT AVG", 139, 280);
  ctx.fillText("FREQUENCY", 373, 280);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "900 34px Inter, system-ui, sans-serif";
  ctx.fillText(`${voltAvg.toFixed(1)} V`, 139, 326);
  ctx.fillText(`${freq.toFixed(2)} Hz`, 373, 326);
}

function renderSyncScreenCanvas(
  canvas: HTMLCanvasElement,
  isAuto: boolean,
  freq: number,
  anomalyCount: number
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const accent = anomalyCount > 0 && isAuto ? "#fb7185" : isAuto ? "#38bdf8" : "#64748b";

  ctx.fillStyle = "#071021";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "800 24px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AUTO SYNC PANEL", w / 2, 54);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "600 18px Inter, system-ui, sans-serif";
  ctx.fillText("SIKLUS SYNC: 6 JAM", w / 2, 88);

  ctx.fillStyle = isAuto ? "#0369a1" : "#1e293b";
  drawRoundedRect(ctx, 28, 118, w - 56, 66, 14);
  ctx.fill();

  ctx.fillStyle = isAuto ? "#ffffff" : "#94a3b8";
  ctx.font = "800 23px Inter, system-ui, sans-serif";
  ctx.fillText(
    isAuto ? `PHASE LOCK • ${freq.toFixed(2)}Hz` : "BYPASS / MANUAL",
    w / 2,
    159
  );
}

function buildSegmentedPath(
  scene: THREE.Scene,
  coords: [number, number, number][]
): PathVisual {
  const points = coords.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const cumLengths: number[] = [0];
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    totalLength += points[i].distanceTo(points[i - 1]);
    cumLengths.push(totalLength);
  }

  // Outer industrial tray/conduit + glowing inner busbar core
  const pathGroup = new THREE.Group();
  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.35,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0x000000,
    emissiveIntensity: 0,
    metalness: 0.25,
    roughness: 0.25,
  });

  // Merge segments using individual cylinder/box spans
  const coreGroup = new THREE.Group();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir
    );

    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, len + 0.14, 12),
      trayMat
    );
    tray.position.copy(mid);
    tray.quaternion.copy(quat);
    tray.position.y -= 0.06;
    pathGroup.add(tray);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, len + 0.08, 12),
      coreMat
    );
    core.position.copy(mid);
    core.quaternion.copy(quat);
    core.position.y += 0.05;
    coreGroup.add(core);

    // Joint collar sphere
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), trayMat);
    joint.position.copy(a);
    joint.position.y -= 0.02;
    pathGroup.add(joint);
  }

  scene.add(pathGroup);
  scene.add(coreGroup);

  // Energy pulse spheres traveling along the busbar
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pulses: THREE.Mesh[] = [];
  const pulseCount = 8;
  for (let i = 0; i < pulseCount; i++) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 14, 14),
      pulseMat
    );
    sphere.visible = false;
    scene.add(sphere);
    pulses.push(sphere);
  }

  return {
    points,
    cumLengths,
    totalLength,
    coreMesh: coreGroup.children[0] as THREE.Mesh,
    coreMat,
    pulses,
    pulseMat,
  };
}

function samplePointAlongPath(path: PathVisual, t: number, target: THREE.Vector3) {
  const dist = (((t % 1) + 1) % 1) * path.totalLength;
  for (let i = 1; i < path.points.length; i++) {
    if (dist <= path.cumLengths[i] || i === path.points.length - 1) {
      const segStart = path.cumLengths[i - 1];
      const segLen = Math.max(0.0001, path.cumLengths[i] - segStart);
      const localT = (dist - segStart) / segLen;
      target.lerpVectors(path.points[i - 1], path.points[i], localT);
      target.y += 0.08;
      return;
    }
  }
}

export function Powerhouse3D({
  activeUnit,
  onSelectUnit,
  effectiveKw,
  loadPct,
  voltAvg,
  freq,
  anomalyCount,
}: Powerhouse3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeView, setActiveView] = useState<CameraPresetKey>("iso");
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [hoveredUnit, setHoveredUnit] = useState<GensetId | null>(null);

  const liveRef = useRef({
    activeUnit,
    effectiveKw,
    loadPct,
    voltAvg,
    freq,
    anomalyCount,
    autoOrbit,
    onSelectUnit,
  });

  useEffect(() => {
    liveRef.current = {
      activeUnit,
      effectiveKw,
      loadPct,
      voltAvg,
      freq,
      anomalyCount,
      autoOrbit,
      onSelectUnit,
    };
  }, [
    activeUnit,
    effectiveKw,
    loadPct,
    voltAvg,
    freq,
    anomalyCount,
    autoOrbit,
    onSelectUnit,
  ]);

  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerping: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.iso.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.iso.target),
    lerping: false,
  });

  const handleSelectCamera = (key: CameraPresetKey) => {
    setActiveView(key);
    const p = CAMERA_PRESETS[key];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...p.position),
      target: new THREE.Vector3(...p.target),
      lerping: true,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglError(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060d1b);
    scene.fog = new THREE.FogExp2(0x060d1b, 0.022);

    // Subtle PBR studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(...CAMERA_PRESETS.iso.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minDistance = 6.5;
    controls.maxDistance = 26;
    controls.target.set(...CAMERA_PRESETS.iso.target);

    const stopLerp = () => {
      cameraGoalRef.current.lerping = false;
    };
    controls.addEventListener("start", stopLerp);

    // === LIGHTING ===
    const hemi = new THREE.HemisphereLight(0xbce3ff, 0x0f172a, 0.85);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(8, 14, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 36;
    dirLight.shadow.camera.left = -12;
    dirLight.shadow.camera.right = 12;
    dirLight.shadow.camera.top = 10;
    dirLight.shadow.camera.bottom = -10;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    // === INDUSTRIAL POWERHOUSE FLOOR DECK ===
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(17.4, 0.36, 11.4),
      new THREE.MeshStandardMaterial({
        color: 0x0d1729,
        metalness: 0.25,
        roughness: 0.72,
      })
    );
    deck.position.set(0, -0.18, 0);
    deck.receiveShadow = true;
    scene.add(deck);

    // Deck outer luminous rim
    const deckRim = new THREE.Mesh(
      new THREE.BoxGeometry(17.56, 0.12, 11.56),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.6,
        roughness: 0.4,
      })
    );
    deckRim.position.set(0, -0.32, 0);
    scene.add(deckRim);

    const grid = new THREE.GridHelper(17, 34, 0x1e3a5f, 0x13233d);
    grid.position.y = 0.01;
    scene.add(grid);

    // === BUILD 3 GENERATOR UNITS ===
    const clickableMeshes: THREE.Object3D[] = [];
    const unitVisuals: Record<
      GensetId,
      {
        group: THREE.Group;
        baseY: number;
        fanGroup: THREE.Group;
        beaconMat: THREE.MeshStandardMaterial;
        stripMat: THREE.MeshStandardMaterial;
        bayFrameMat: THREE.MeshBasicMaterial;
        labelCanvas: HTMLCanvasElement;
        labelTex: THREE.CanvasTexture;
        accentHex: string;
        accentNum: number;
      }
    > = {} as never;

    const unitConfigs: {
      id: GensetId;
      z: number;
      length: number;
      height: number;
      width: number;
      bodyColor: number;
      accentNum: number;
      accentHex: string;
      title: string;
      subtitle: string;
    }[] = [
      {
        id: "GS-1",
        z: -3.4,
        length: 3.5,
        height: 1.75,
        width: 1.65,
        bodyColor: 0x0369a1,
        accentNum: 0x38bdf8,
        accentHex: "#0284c7",
        title: "GENSET 1",
        subtitle: "500 kVA • Adaro Jasa Tirta (Auto)",
      },
      {
        id: "GS-2",
        z: 0.0,
        length: 3.5,
        height: 1.75,
        width: 1.65,
        bodyColor: 0x0f766e,
        accentNum: 0x2dd4bf,
        accentHex: "#0d9488",
        title: "GENSET 2",
        subtitle: "500 kVA • Adaro Jasa Tirta (Auto)",
      },
      {
        id: "GS-3",
        z: 3.5,
        length: 3.9,
        height: 1.9,
        width: 1.8,
        bodyColor: 0xb45309,
        accentNum: 0xfbbf24,
        accentHex: "#d97706",
        title: "GENSET 3",
        subtitle: "550 kVA • Diamond Hire (Manual)",
      },
    ];

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.32,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.9,
      roughness: 0.2,
    });

    for (const cfg of unitConfigs) {
      const group = new THREE.Group();
      group.position.set(-5.3, 0, cfg.z);

      // Floor bay highlight pad
      const bayPad = new THREE.Mesh(
        new THREE.PlaneGeometry(cfg.length + 0.75, cfg.width + 0.75),
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.7,
        })
      );
      bayPad.rotation.x = -Math.PI / 2;
      bayPad.position.y = 0.015;
      group.add(bayPad);

      const bayFrameMat = new THREE.MeshBasicMaterial({
        color: 0x334155,
      });
      const bw = cfg.length + 0.75;
      const bd = cfg.width + 0.75;
      const edgeT = 0.06;
      const edges = [
        new THREE.Mesh(new THREE.PlaneGeometry(bw, edgeT), bayFrameMat),
        new THREE.Mesh(new THREE.PlaneGeometry(bw, edgeT), bayFrameMat),
        new THREE.Mesh(new THREE.PlaneGeometry(edgeT, bd), bayFrameMat),
        new THREE.Mesh(new THREE.PlaneGeometry(edgeT, bd), bayFrameMat),
      ];
      edges[0].position.set(0, 0.02, -bd / 2);
      edges[1].position.set(0, 0.02, bd / 2);
      edges[2].position.set(-bw / 2, 0.02, 0);
      edges[3].position.set(bw / 2, 0.02, 0);
      edges.forEach((e) => {
        e.rotation.x = -Math.PI / 2;
        group.add(e);
      });

      // Heavy skid base frame
      const skid = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.length + 0.24, 0.28, cfg.width + 0.16),
        darkMetalMat
      );
      skid.position.y = 0.14;
      skid.castShadow = true;
      skid.receiveShadow = true;
      skid.userData.unitId = cfg.id;
      group.add(skid);
      clickableMeshes.push(skid);

      // Main silent acoustic canopy
      const canopyMat = new THREE.MeshStandardMaterial({
        color: cfg.bodyColor,
        metalness: 0.45,
        roughness: 0.38,
      });
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.length, cfg.height, cfg.width),
        canopyMat
      );
      canopy.position.y = 0.28 + cfg.height / 2;
      canopy.castShadow = true;
      canopy.receiveShadow = true;
      canopy.userData.unitId = cfg.id;
      group.add(canopy);
      clickableMeshes.push(canopy);

      // Roof cap
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.length + 0.08, 0.12, cfg.width + 0.08),
        darkMetalMat
      );
      roof.position.y = 0.28 + cfg.height + 0.06;
      roof.castShadow = true;
      roof.userData.unitId = cfg.id;
      group.add(roof);
      clickableMeshes.push(roof);

      // Side maintenance doors & louver vents (front & back faces)
      for (const side of [-1, 1]) {
        for (let d = -1; d <= 1; d++) {
          const door = new THREE.Mesh(
            new THREE.BoxGeometry(0.88, cfg.height * 0.68, 0.04),
            new THREE.MeshStandardMaterial({
              color: 0x0f172a,
              metalness: 0.5,
              roughness: 0.5,
            })
          );
          door.position.set(
            d * 1.02,
            0.28 + cfg.height * 0.48,
            side * (cfg.width / 2 + 0.015)
          );
          door.userData.unitId = cfg.id;
          group.add(door);
          clickableMeshes.push(door);
        }
      }

      // Glowing horizontal status strip along top edge
      const stripMat = new THREE.MeshStandardMaterial({
        color: cfg.accentNum,
        emissive: cfg.accentNum,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.length + 0.1, 0.07, cfg.width + 0.1),
        stripMat
      );
      strip.position.y = 0.28 + cfg.height - 0.08;
      group.add(strip);

      // Exhaust muffler & vertical stainless pipe
      const muffler = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.9, 14),
        darkMetalMat
      );
      muffler.rotation.z = Math.PI / 2;
      muffler.position.set(-0.5, 0.28 + cfg.height + 0.3, 0);
      muffler.castShadow = true;
      group.add(muffler);

      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.095, 0.85, 14),
        chromeMat
      );
      pipe.position.set(-0.82, 0.28 + cfg.height + 0.65, 0);
      pipe.castShadow = true;
      group.add(pipe);

      // Spinning radiator cooling fan on left intake face
      const fanHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.54, 0.54, 0.14, 20),
        darkMetalMat
      );
      fanHousing.rotation.z = Math.PI / 2;
      fanHousing.position.set(-cfg.length / 2 - 0.04, 0.28 + cfg.height * 0.5, 0);
      group.add(fanHousing);

      const fanGroup = new THREE.Group();
      fanGroup.position.set(-cfg.length / 2 - 0.12, 0.28 + cfg.height * 0.5, 0);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12),
        chromeMat
      );
      hub.rotation.z = Math.PI / 2;
      fanGroup.add(hub);

      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.42, 0.11),
          chromeMat
        );
        const angle = (b / 6) * Math.PI * 2;
        blade.position.set(0, Math.cos(angle) * 0.22, Math.sin(angle) * 0.22);
        blade.rotation.x = angle;
        fanGroup.add(blade);
      }
      group.add(fanGroup);

      // Roof glowing status beacon
      const beaconBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 0.14, 14),
        darkMetalMat
      );
      beaconBase.position.set(cfg.length / 2 - 0.45, 0.28 + cfg.height + 0.18, 0);
      group.add(beaconBase);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: cfg.accentNum,
        emissive: cfg.accentNum,
        emissiveIntensity: 0.4,
        roughness: 0.15,
      });
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 16),
        beaconMat
      );
      beacon.position.set(cfg.length / 2 - 0.45, 0.28 + cfg.height + 0.34, 0);
      group.add(beacon);

      // Floating 3D billboard label
      const labelCanvas = document.createElement("canvas");
      labelCanvas.width = 512;
      labelCanvas.height = 132;
      renderUnitLabelCanvas(
        labelCanvas,
        cfg.title,
        cfg.subtitle,
        cfg.id === liveRef.current.activeUnit,
        cfg.accentHex,
        liveRef.current.anomalyCount > 0
      );
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
      );
      sprite.scale.set(3.4, 0.88, 1);
      sprite.position.set(0.3, 0.28 + cfg.height + 1.25, 0);
      sprite.userData.unitId = cfg.id;
      group.add(sprite);
      clickableMeshes.push(sprite);

      scene.add(group);
      unitVisuals[cfg.id] = {
        group,
        baseY: 0,
        fanGroup,
        beaconMat,
        stripMat,
        bayFrameMat,
        labelCanvas,
        labelTex,
        accentHex: cfg.accentHex,
        accentNum: cfg.accentNum,
      };
    }

    // === AUTO SYNC PANEL CABINET ===
    const syncGroup = new THREE.Group();
    syncGroup.position.set(0.2, 0, -1.7);

    const cabinetMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.55,
      roughness: 0.35,
    });
    const syncBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.55, 1.55),
      cabinetMat
    );
    syncBody.position.y = 1.275;
    syncBody.castShadow = true;
    syncBody.receiveShadow = true;
    syncGroup.add(syncBody);

    const syncCrownMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    const syncCrown = new THREE.Mesh(
      new THREE.BoxGeometry(1.98, 0.1, 1.63),
      syncCrownMat
    );
    syncCrown.position.y = 2.58;
    syncGroup.add(syncCrown);

    // Front HMI Screen on Auto Sync Panel
    const syncCanvas = document.createElement("canvas");
    syncCanvas.width = 420;
    syncCanvas.height = 220;
    const syncTex = new THREE.CanvasTexture(syncCanvas);
    syncTex.colorSpace = THREE.SRGBColorSpace;
    const syncScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 0.82),
      new THREE.MeshBasicMaterial({ map: syncTex })
    );
    syncScreen.position.set(0, 1.72, 0.79);
    syncGroup.add(syncScreen);

    // 3-phase R-S-T indicator lamps
    const phaseColors = [0xef4444, 0xf59e0b, 0x38bdf8];
    phaseColors.forEach((col, i) => {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 12, 12),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.3,
        })
      );
      lamp.position.set(-0.32 + i * 0.32, 2.32, 0.79);
      syncGroup.add(lamp);
    });

    scene.add(syncGroup);

    // === MAIN DISTRIBUTION PANEL (MDP) ===
    const mdpGroup = new THREE.Group();
    mdpGroup.position.set(5.3, 0, 0);

    const mdpBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.22, 4.4),
      darkMetalMat
    );
    mdpBase.position.y = 0.11;
    mdpGroup.add(mdpBase);

    const mdpBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 3.1, 4.1),
      cabinetMat
    );
    mdpBody.position.y = 0.22 + 1.55;
    mdpBody.castShadow = true;
    mdpBody.receiveShadow = true;
    mdpGroup.add(mdpBody);

    const mdpCrownMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const mdpCrown = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 0.12, 4.22),
      mdpCrownMat
    );
    mdpCrown.position.y = 3.38;
    mdpGroup.add(mdpCrown);

    // Dynamic Front SCADA Screen on MDP (visible from front & iso)
    const mdpCanvas = document.createElement("canvas");
    mdpCanvas.width = 512;
    mdpCanvas.height = 380;
    const mdpTex = new THREE.CanvasTexture(mdpCanvas);
    mdpTex.colorSpace = THREE.SRGBColorSpace;

    const mdpFrontScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.05, 1.52),
      new THREE.MeshBasicMaterial({ map: mdpTex })
    );
    mdpFrontScreen.position.set(0, 2.05, 2.07);
    mdpGroup.add(mdpFrontScreen);

    // Left-facing mirrored SCADA screen so it's readable from left-iso too
    const mdpSideScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.05),
      new THREE.MeshBasicMaterial({ map: mdpTex })
    );
    mdpSideScreen.rotation.y = -Math.PI / 2;
    mdpSideScreen.position.set(-1.17, 2.0, 0);
    mdpGroup.add(mdpSideScreen);

    // Outgoing feeder busbars on roof of MDP
    for (let f = -1; f <= 1; f++) {
      const feeder = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.55, 12),
        chromeMat
      );
      feeder.position.set(0.5, 3.65, f * 1.1);
      mdpGroup.add(feeder);
    }

    scene.add(mdpGroup);

    // === 3D BUSBAR PATHS ===
    const paths = {
      gs1ToSync: buildSegmentedPath(scene, [
        [-3.55, 0.65, -3.4],
        [-1.85, 0.65, -3.4],
        [-1.85, 0.65, -2.1],
        [-0.75, 0.65, -2.1],
      ]),
      gs2ToSync: buildSegmentedPath(scene, [
        [-3.55, 0.65, 0.0],
        [-1.85, 0.65, 0.0],
        [-1.85, 0.65, -1.3],
        [-0.75, 0.65, -1.3],
      ]),
      syncToMdp: buildSegmentedPath(scene, [
        [1.15, 0.65, -1.7],
        [2.75, 0.65, -1.7],
        [2.75, 0.65, -0.75],
        [4.15, 0.65, -0.75],
      ]),
      gs3ToMdp: buildSegmentedPath(scene, [
        [-3.35, 0.65, 3.5],
        [2.75, 0.65, 3.5],
        [2.75, 0.65, 1.05],
        [4.15, 0.65, 1.05],
      ]),
    };

    // === RAYCASTER CLICK & HOVER ===
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitUnit = (clientX: number, clientY: number): GensetId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.unitId) {
        return hits[0].object.userData.unitId as GensetId;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist < 6) {
        const hit = getHitUnit(e.clientX, e.clientY);
        if (hit) {
          liveRef.current.onSelectUnit(hit);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = getHitUnit(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      setHoveredUnit((curr) => (curr === hit ? curr : hit));
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointermove", onPointerMove);

    // ResizeObserver for crisp responsive sizing
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Track last painted texture signature so we only repaint CanvasTextures on state change
    let lastSig = "";
    const tempVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const st = liveRef.current;
      const isAuto = GENSET_UNITS[st.activeUnit].mode === "AUTO";
      const hasAnomaly = st.anomalyCount > 0;

      const activeFlowColor = hasAnomaly
        ? 0xfb7185
        : st.activeUnit === "GS-1"
          ? 0x38bdf8
          : st.activeUnit === "GS-2"
            ? 0x2dd4bf
            : 0xfbbf24;

      // Update dynamic CanvasTextures only when values change
      const sig = `${st.activeUnit}|${st.effectiveKw.toFixed(1)}|${st.loadPct.toFixed(1)}|${st.voltAvg.toFixed(1)}|${st.freq.toFixed(2)}|${st.anomalyCount}`;
      if (sig !== lastSig) {
        lastSig = sig;
        renderMdpScreenCanvas(
          mdpCanvas,
          st.effectiveKw,
          st.loadPct,
          st.activeUnit,
          st.voltAvg,
          st.freq,
          st.anomalyCount
        );
        mdpTex.needsUpdate = true;

        renderSyncScreenCanvas(syncCanvas, isAuto, st.freq, st.anomalyCount);
        syncTex.needsUpdate = true;

        for (const cfg of unitConfigs) {
          const uv = unitVisuals[cfg.id];
          renderUnitLabelCanvas(
            uv.labelCanvas,
            cfg.title,
            cfg.subtitle,
            st.activeUnit === cfg.id,
            cfg.accentHex,
            hasAnomaly
          );
          uv.labelTex.needsUpdate = true;
        }
      }

      // Animate units (fan spin, beacon pulse, subtle idle vibration)
      for (const cfg of unitConfigs) {
        const uv = unitVisuals[cfg.id];
        const online = st.activeUnit === cfg.id;
        if (online) {
          const speed = 5.5 + (st.loadPct / 100) * 8;
          uv.fanGroup.rotation.x += dt * speed;
          const pulse = 0.75 + 0.55 * Math.sin(elapsed * (hasAnomaly ? 9 : 4));
          const col = hasAnomaly ? 0xfb7185 : uv.accentNum;
          uv.beaconMat.color.setHex(col);
          uv.beaconMat.emissive.setHex(col);
          uv.beaconMat.emissiveIntensity = pulse * 1.4;
          uv.stripMat.color.setHex(col);
          uv.stripMat.emissive.setHex(col);
          uv.stripMat.emissiveIntensity = 0.85;
          uv.bayFrameMat.color.setHex(col);
          uv.group.position.y = Math.sin(elapsed * 42) * 0.004;
        } else {
          uv.beaconMat.color.setHex(0x475569);
          uv.beaconMat.emissive.setHex(0x000000);
          uv.beaconMat.emissiveIntensity = 0;
          uv.stripMat.emissiveIntensity = 0.05;
          uv.bayFrameMat.color.setHex(0x334155);
          uv.group.position.y = 0;
        }
      }

      // Update Sync & MDP crown emissive colors
      syncCrownMat.color.setHex(isAuto ? activeFlowColor : 0x475569);
      syncCrownMat.emissive.setHex(isAuto ? activeFlowColor : 0x000000);
      syncCrownMat.emissiveIntensity = isAuto ? 0.9 : 0;

      mdpCrownMat.color.setHex(activeFlowColor);
      mdpCrownMat.emissive.setHex(activeFlowColor);
      mdpCrownMat.emissiveIntensity = 0.95;

      // Animate power flow energy pulses along active paths
      const flowSpeed = 0.28 + (Math.min(100, st.loadPct) / 100) * 0.42;
      const activeMap: Record<keyof typeof paths, boolean> = {
        gs1ToSync: st.activeUnit === "GS-1",
        gs2ToSync: st.activeUnit === "GS-2",
        syncToMdp: isAuto,
        gs3ToMdp: st.activeUnit === "GS-3",
      };

      (Object.keys(paths) as (keyof typeof paths)[]).forEach((k) => {
        const p = paths[k];
        const energized = activeMap[k];
        if (energized) {
          p.coreMat.color.setHex(activeFlowColor);
          p.coreMat.emissive.setHex(activeFlowColor);
          p.coreMat.emissiveIntensity = 0.9;
          p.pulseMat.color.setHex(activeFlowColor);
          p.pulses.forEach((mesh, idx) => {
            mesh.visible = true;
            const offset = idx / p.pulses.length;
            samplePointAlongPath(p, elapsed * flowSpeed + offset, tempVec);
            mesh.position.copy(tempVec);
          });
        } else {
          p.coreMat.color.setHex(0x334155);
          p.coreMat.emissive.setHex(0x000000);
          p.coreMat.emissiveIntensity = 0;
          p.pulses.forEach((mesh) => {
            mesh.visible = false;
          });
        }
      });

      // Smooth camera preset transition
      if (cameraGoalRef.current.lerping) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.08);
        controls.target.lerp(cameraGoalRef.current.target, 0.08);
        if (
          camera.position.distanceTo(cameraGoalRef.current.pos) < 0.06 &&
          controls.target.distanceTo(cameraGoalRef.current.target) < 0.06
        ) {
          cameraGoalRef.current.lerping = false;
        }
      }

      controls.autoRotate = st.autoOrbit;
      controls.autoRotateSpeed = 0.85;
      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", stopLerp);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      envTex.dispose();
      pmrem.dispose();
      mdpTex.dispose();
      syncTex.dispose();
      Object.values(unitVisuals).forEach((uv) => uv.labelTex.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-64 items-center justify-center bg-slate-950 p-6 text-center text-xs text-slate-400">
        Browser tidak mendukung WebGL 3D. Gunakan mode 2D SLD pada tombol di
        pojok kanan atas.
      </div>
    );
  }

  return (
    <div className="relative">
      {/* 3D WebGL Canvas Container */}
      <div
        ref={mountRef}
        className={`w-full transition-all duration-300 ${
          expanded ? "h-[480px] sm:h-[580px]" : "h-[310px] sm:h-[400px]"
        }`}
      />

      {/* Top-Left Camera Preset Strip */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/80 p-1 backdrop-blur-md">
          <Compass className="ml-1.5 h-3.5 w-3.5 text-sky-400" />
          {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectCamera(key)}
              className={`rounded-lg px-2 py-1 text-[10px] font-bold transition sm:text-[11px] ${
                activeView === key
                  ? "bg-sky-600 text-white shadow-2xs"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {CAMERA_PRESETS[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Right 3D Utility Buttons */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAutoOrbit((v) => !v)}
          title="Auto-orbit 360°"
          className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold backdrop-blur-md transition ${
            autoOrbit
              ? "border-sky-500/60 bg-sky-600/90 text-white"
              : "border-slate-700/80 bg-slate-950/80 text-slate-300 hover:bg-slate-800"
          }`}
        >
          {autoOrbit ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">Orbit</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectCamera("iso")}
          title="Reset kamera"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/80 text-slate-300 backdrop-blur-md transition hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? "Perkecil tampilan 3D" : "Perbesar tampilan 3D"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/80 text-slate-300 backdrop-blur-md transition hover:bg-slate-800"
        >
          {expanded ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Bottom Interactive HUD Strip */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2">
        <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
          {hoveredUnit ? (
            <span className="font-bold text-sky-300">
              Klik untuk aktifkan {GENSET_UNITS[hoveredUnit].name} (
              {GENSET_UNITS[hoveredUnit].kva} kVA •{" "}
              {GENSET_UNITS[hoveredUnit].mode})
            </span>
          ) : (
            <span>
              Drag untuk putar 360° • Scroll zoom •{" "}
              <strong className="text-white">Klik unit Genset 3D</strong> untuk
              ganti cabang
            </span>
          )}
        </div>

        <div className="hidden items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3.5 py-2 text-xs backdrop-blur-md sm:flex tabular-nums">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              MDP Output
            </div>
            <div className="font-mono text-sm font-black text-white">
              {effectiveKw.toFixed(1)} kW{" "}
              <span className="text-[11px] font-bold text-sky-400">
                ({loadPct.toFixed(1)}%)
              </span>
            </div>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Volt / Freq
            </div>
            <div className="font-mono text-xs font-bold text-slate-200">
              {voltAvg.toFixed(1)} V • {freq.toFixed(2)} Hz
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
