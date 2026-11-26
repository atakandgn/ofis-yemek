import React, { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera, type Group, type Mesh } from "three";
import {
  advanceCourier, courierObstaclePose, courierSpeedAt, LANE_WIDTH, ROUTE_LENGTH,
  type CourierRun, type ObstacleKind, type PickupKind,
} from "./courierRules";

type Vec3 = [number, number, number];
function Box({ position = [0, 0, 0], size, color, rotation = [0, 0, 0] }: {
  position?: Vec3; size: Vec3; color: string; rotation?: Vec3;
}) {
  return <mesh position={position} rotation={rotation} castShadow receiveShadow>
    <boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.8} />
  </mesh>;
}

function Person({ customer = false, walkingRun }: { customer?: boolean; walkingRun?: CourierRun }) {
  const limbs = useRef<Group>(null);
  useFrame(() => {
    limbs.current?.children.forEach((limb, i) => {
      limb.rotation.x = walkingRun ? Math.sin(walkingRun.routeTime * 10 + i * Math.PI) * 0.4 : 0;
    });
  });
  return <group>
    <Box position={[0, 1.2, 0]} size={[0.6, 0.75, 0.4]} color={customer ? "#f97316" : "#059669"} />
    <mesh position={[0, 1.85, 0]} castShadow><sphereGeometry args={[0.3, 10, 8]} /><meshStandardMaterial color={customer ? "#f4c69a" : "#f8fafc"} /></mesh>
    {!customer && <Box position={[0, 1.85, -0.24]} size={[0.42, 0.18, 0.15]} color="#143044" />}
    <group ref={limbs}>{[-1, 1].map((side) => <group key={side}>
      <Box position={[side * 0.18, 0.55, 0]} size={[0.23, 0.7, 0.25]} color="#243449" />
      <Box position={[side * 0.4, 1.15, customer ? 0 : -0.15]} size={[0.2, 0.65, 0.2]} color={customer ? "#f4c69a" : "#059669"} rotation={[-0.6, 0, side * 0.12]} />
    </group>)}</group>
  </group>;
}

function Bike({ run }: { run: CourierRun }) {
  const group = useRef<Group>(null);
  const wheels = useRef<Group>(null);
  const parcel = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const trail = useRef<Group>(null);
  useFrame(() => {
    if (!group.current) return;
    const delivery = run.phase === "delivering" || run.won;
    const t = delivery ? Math.min(1, run.phaseTime / 1.5) : 0;
    const smooth = t * t * (3 - 2 * t);
    group.current.position.x = run.x + (5.9 - run.x) * smooth;
    group.current.position.z = -3 * smooth;
    group.current.rotation.z = run.phase === "crashed" ? -0.45 : -(run.lane * LANE_WIDTH - run.x) * 0.055;
    group.current.rotation.y = delivery ? -0.35 * Math.sin(t * Math.PI) : 0;
    wheels.current?.children.forEach((wheel) => { wheel.rotation.x = -run.distance * 2.5; });
    if (parcel.current) {
      parcel.current.visible = !delivery || run.phaseTime < 2.4;
      // Move the parcel from the rear box into the recipient's hands.
      const handoff = delivery ? Math.max(0, Math.min(1, (run.phaseTime - 1.5) / 0.9)) : 0;
      parcel.current.position.set(-0.05 * handoff, 1.58 - 0.48 * handoff + Math.sin(handoff * Math.PI) * 0.4, 0.9 - 1.8 * handoff);
      parcel.current.scale.setScalar(1 - handoff * 0.25);
    }
    if (halo.current) halo.current.visible = run.shield;
    if (trail.current) trail.current.visible = run.agilityRemaining > 0;
  });
  return <group ref={group}>
    <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 1.5, 1]}><circleGeometry args={[1, 16]} /><meshBasicMaterial color="#0f172a" transparent opacity={0.25} depthWrite={false} /></mesh>
    <group ref={trail} visible={false}>
      {[-0.35, 0.35].map((x) => <mesh key={x} position={[x, 0.5, 1.65]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.2, 1.5, 6]} /><meshBasicMaterial color="#c084fc" transparent opacity={0.8} /></mesh>)}
    </group>
    <group ref={wheels}>
      {[-0.8, 0.8].map((z) => <group key={z} position={[0, 0.46, z]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.46, 0.46, 0.28, 12]} /><meshStandardMaterial color="#111827" /></mesh>
        <Box size={[0.32, 0.12, 0.65]} color="#cbd5e1" />
      </group>)}
    </group>
    <Box position={[0, 0.82, 0]} size={[0.65, 0.65, 1.65]} color="#10b981" />
    <Box position={[0, 1.2, 0.15]} size={[0.65, 0.16, 1]} color="#172033" />
    <Box position={[0, 1.2, -0.75]} size={[0.55, 0.65, 0.28]} color="#059669" />
    <Box position={[0, 1.26, -0.93]} size={[0.4, 0.22, 0.08]} color="#fef3c7" />
    <Box position={[0, 1.65, -0.72]} size={[1.1, 0.1, 0.12]} color="#334155" />
    <group position={[0, 0.68, -0.1]} scale={0.8}><Person /></group>
    <group ref={parcel} position={[0, 1.58, 0.9]}>
      <Box size={[0.95, 0.85, 0.8]} color="#fbbf24" />
      <Box position={[0, 0, 0.41]} size={[0.22, 0.85, 0.02]} color="#fff7ed" />
    </group>
    <mesh ref={halo} position={[0, 1.1, 0]} scale={[1, 1.3, 1.4]}>
      <sphereGeometry args={[1.15, 16, 12]} /><meshBasicMaterial color="#67e8f9" transparent opacity={0.12} depthWrite={false} />
    </mesh>
  </group>;
}

function TrafficCar({ kind, run }: { kind: ObstacleKind; run: CourierRun }) {
  const wheels = useRef<Group>(null);
  const signals = useRef<Group>(null);
  useFrame(() => {
    wheels.current?.children.forEach((wheel) => { wheel.rotation.x = kind === "car" ? 0 : run.routeTime * (kind === "oncoming" ? -24 : 18); });
    if (signals.current) signals.current.visible = Math.floor(run.routeTime * 4) % 2 === 0;
  });
  return <group>
    <Box position={[0, 0.65, 0]} size={[2.1, 0.85, 4]} color={kind === "traffic" ? "#2563eb" : kind === "oncoming" ? "#e11d48" : "#fb7185"} />
    <Box position={[0, 1.32, 0.2]} size={[1.8, 0.65, 1.85]} color={kind === "traffic" ? "#60a5fa" : "#fda4af"} />
    <Box position={[0, 1.35, 1.14]} size={[1.5, 0.44, 0.05]} color="#1e3a5f" />
    <Box position={[0, 1.35, -0.74]} size={[1.5, 0.44, 0.05]} color="#1e3a5f" />
    {[-0.8, 0.8].map((x) => <Box key={x} position={[x, 0.65, 2.02]} size={[0.3, 0.2, 0.06]} color="#fef08a" />)}
    {[-0.8, 0.8].map((x) => <Box key={x} position={[x, 0.65, -2.02]} size={[0.3, 0.2, 0.06]} color="#f43f5e" />)}
    <group ref={signals}>{[-0.95, 0.95].map((x) => <Box key={x} position={[x, 0.85, -2.04]} size={[0.15, 0.14, 0.06]} color="#fbbf24" />)}</group>
    <group ref={wheels}>{[-1, 1].flatMap((x) => [-1.25, 1.25].map((z) => <group key={`${x}:${z}`} position={[x, 0.42, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.42, 0.42, 0.22, 10]} /><meshStandardMaterial color="#172033" /></mesh>
      <Box size={[0.24, 0.1, 0.55]} color="#94a3b8" />
    </group>))}</group>
  </group>;
}

function Obstacle({ kind, run }: { kind: ObstacleKind; run: CourierRun }) {
  if (["car", "traffic", "oncoming"].includes(kind)) return <TrafficCar kind={kind} run={run} />;
  if (kind === "pedestrian") return <group scale={1.25}><Person customer walkingRun={run} /></group>;
  if (kind === "cones") return <group>
    {[-0.7, 0, 0.7].map((x) => <group key={x} position={[x, 0, 0]}>
      <Box position={[0, 0.08, 0]} size={[0.65, 0.16, 0.65]} color="#334155" />
      <mesh position={[0, 0.6, 0]}><coneGeometry args={[0.32, 1.05, 8]} /><meshStandardMaterial color="#f97316" /></mesh>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[0.12, 0.18, 0.2, 8]} /><meshStandardMaterial color="#fff7ed" /></mesh>
    </group>)}
  </group>;
  return <group>
    <Box position={[0, 0.85, 0]} size={[2.2, kind === "works" ? 1.65 : 0.65, 1.8]} color={kind === "works" ? "#f59e0b" : "#f1f5f9"} />
    {[-0.72, 0, 0.72].map((x) => <Box key={x} position={[x, 0.85, 0.91]} size={[0.28, 0.6, 0.025]} rotation={[0, 0, -0.45]} color="#ef4444" />)}
    {[-0.8, 0.8].map((x) => <Box key={x} position={[x, 0.3, 0]} size={[0.18, 0.6, 0.5]} color="#334155" />)}
  </group>;
}

const OBSTACLE_KINDS: ObstacleKind[] = ["barrier", "cones", "car", "works", "traffic", "oncoming", "pedestrian"];
function ObstaclePool({ run }: { run: CourierRun }) {
  const pool = useRef<Group>(null);
  useFrame(() => {
    if (!pool.current) return;
    const visible = run.obstacles.filter((obstacle) => {
      const ahead = courierObstaclePose(obstacle, run.routeTime).distance - run.distance;
      return !obstacle.hit && ahead < 200 && ahead > -15;
    });
    pool.current.children.forEach((slot, index) => {
      const obstacle = visible[index];
      slot.visible = Boolean(obstacle);
      if (!obstacle) return;
      const pose = courierObstaclePose(obstacle, run.routeTime);
      slot.position.set(pose.x, 0, run.distance - pose.distance);
      slot.children.forEach((shape, i) => {
        shape.visible = OBSTACLE_KINDS[i] === obstacle.kind;
        if (obstacle.kind === "pedestrian") shape.rotation.y = -(obstacle.crossingDirection ?? 1) * Math.PI / 2;
        else shape.rotation.y = obstacle.kind === "traffic" ? Math.PI : 0;
      });
    });
  });
  return <group ref={pool}>{Array.from({ length: 16 }, (_, index) => <group key={index} visible={false}>
    {OBSTACLE_KINDS.map((kind) => <group key={kind}><Obstacle kind={kind} run={run} /></group>)}
  </group>)}</group>;
}

const PICKUP_COLORS: Record<PickupKind, string> = { shield: "#22d3ee", freeze: "#38bdf8", agility: "#c084fc" };
function PickupPool({ run }: { run: CourierRun }) {
  const pool = useRef<Group>(null);
  useFrame(() => {
    pool.current?.children.forEach((slot, i) => {
      const pickup = run.pickups[i];
      slot.visible = Boolean(pickup && !pickup.resolved && pickup.distance - run.distance < 200);
      if (!pickup) return;
      slot.position.set(pickup.lane * LANE_WIDTH, 1.35 + Math.sin(run.routeTime * 4 + i) * 0.18, run.distance - pickup.distance);
      slot.rotation.y = Math.sin(run.routeTime * 2) * 0.3;
    });
  });
  return <group ref={pool}>{run.pickups.map((pickup) => <group key={pickup.id}>
    <mesh><octahedronGeometry args={[0.8]} /><meshStandardMaterial color={PICKUP_COLORS[pickup.kind]} emissive={PICKUP_COLORS[pickup.kind]} emissiveIntensity={0.6} transparent opacity={0.75} /></mesh>
    <mesh><torusGeometry args={[1, 0.07, 6, 20]} /><meshBasicMaterial color={PICKUP_COLORS[pickup.kind]} /></mesh>
    {pickup.kind === "freeze" ? [0, Math.PI / 3, -Math.PI / 3].map((angle) => <Box key={angle} position={[0, 0, 0.85]} size={[0.12, 0.9, 0.08]} rotation={[0, 0, angle]} color="#ffffff" />)
      : pickup.kind === "shield" ? <mesh position={[0, 0, 0.85]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.45, 0.85, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
        : <group position={[0, 0, 0.85]}><Box position={[0.1, 0.18, 0]} size={[0.15, 0.6, 0.1]} rotation={[0, 0, -0.5]} color="#ffffff" /><Box position={[-0.1, -0.18, 0]} size={[0.15, 0.6, 0.1]} rotation={[0, 0, -0.5]} color="#ffffff" /></group>}
  </group>)}</group>;
}

function Crosswalks({ run }: { run: CourierRun }) {
  const group = useRef<Group>(null);
  const crossings = run.obstacles.filter((obstacle) => obstacle.kind === "pedestrian");
  useFrame(() => {
    group.current?.children.forEach((crossing, i) => {
      const ahead = crossings[i].distance - run.distance;
      crossing.visible = ahead < 200 && ahead > -15;
      crossing.position.z = -ahead;
    });
  });
  return <group ref={group}>{crossings.map((crossing) => <group key={crossing.id}>
    {Array.from({ length: 7 }, (_, i) => <Box key={i} position={[(i - 3) * 1.35, 0.015, 0]} size={[0.85, 0.025, 3.2]} color="#fef9c3" />)}
    {[-5.8, 5.8].map((x) => <group key={x}><Box position={[x, 1.5, 0]} size={[0.1, 3, 0.1]} color="#334155" /><Box position={[x, 2.8, 0]} size={[0.75, 0.65, 0.1]} color="#fbbf24" /></group>)}
  </group>)}</group>;
}

const BUILDING_COLORS = ["#fda4af", "#fcd34d", "#a5b4fc", "#67e8f9", "#6ee7b7", "#fdba74"];
function Street({ run }: { run: CourierRun }) {
  const markings = useRef<Group>(null);
  const blocks = useRef<Group>(null);
  useFrame(() => {
    markings.current?.children.forEach((stripe, index) => {
      stripe.position.z = 12 - ((Math.floor(index / 2) * 8 + 240 - run.distance % 240) % 240);
    });
    blocks.current?.children.forEach((block, index) => {
      block.position.z = 20 - ((Math.floor(index / 2) * 20 + 240 - run.distance % 240) % 240);
    });
  });
  return <group>
    <Box position={[0, -0.5, -100]} size={[200, 0.1, 260]} color="#a8c9a0" />
    <Box position={[0, -0.24, -100]} size={[10.5, 0.4, 240]} color="#354155" />
    {[-1, 1].map((side) => <group key={side}>
      <Box position={[side * 6.2, -0.02, -100]} size={[1.8, 0.32, 240]} color="#d4cbbf" />
      <Box position={[side * 5.33, 0, -100]} size={[0.16, 0.35, 240]} color="#fef3c7" />
    </group>)}
    <group ref={markings}>{Array.from({ length: 60 }, (_, i) => <group key={i} position={[i % 2 ? 1.6 : -1.6, 0, 0]}><Box size={[0.12, 0.025, 3.5]} color="#f8fafc" /></group>)}</group>
    <group ref={blocks}>{Array.from({ length: 24 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const height = 5 + i % 5 * 1.6;
      return <group key={i} position={[side * 10, 0, 0]}>
        <Box position={[0, height / 2, 0]} size={[5, height, 8]} color={BUILDING_COLORS[i % BUILDING_COLORS.length]} />
        <Box position={[0, height + 0.15, 0]} size={[5.3, 0.3, 8.3]} color="#f8fafc" />
        {[1.8, 3.8].flatMap((y) => [-2.3, 0, 2.3].map((z) => <Box key={`${y}:${z}`} position={[-side * 2.52, y, z]} size={[0.04, 1.1, 1.25]} color="#24465a" />))}
        <Box position={[-side * 2.9, 2.6, 0]} size={[0.8, 0.16, 6]} color={i % 2 ? "#f97316" : "#10b981"} />
        <Box position={[-side * 3.8, 2, 4]} size={[0.1, 4, 0.1]} color="#334155" />
        <Box position={[-side * 3.8, 4, 4]} size={[0.6, 0.2, 0.6]} color="#fef3c7" />
      </group>;
    })}</group>
  </group>;
}

function SpeedLines({ run }: { run: CourierRun }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (!group.current) return;
    group.current.visible = run.phase === "playing" && run.freezeRemaining <= 0;
    group.current.children.forEach((line, i) => {
      line.position.z = 8 - ((i * 7 + 100 - run.distance * 1.8 % 100) % 100);
      line.scale.z = 0.6 + run.routeTime / 40;
    });
  });
  return <group ref={group}>{Array.from({ length: 16 }, (_, i) => <mesh key={i} position={[(i % 2 ? -1 : 1) * (4.9 + (i % 3) * 0.06), 0.25 + (i % 4) * 0.6, 0]}>
    <boxGeometry args={[0.025, 0.025, 4]} /><meshBasicMaterial color="#e0f2fe" transparent opacity={0.4} />
  </mesh>)}</group>;
}

function Destination({ run }: { run: CourierRun }) {
  const group = useRef<Group>(null);
  const packageRef = useRef<Group>(null);
  useFrame(() => {
    if (!group.current) return;
    group.current.visible = run.distance > ROUTE_LENGTH - 130;
    group.current.position.z = run.distance - ROUTE_LENGTH - 5;
    if (packageRef.current) packageRef.current.visible = run.phase === "delivering" && run.phaseTime >= 2.4;
  });
  return <group ref={group} position={[7.5, 0, -100]}>
    <Box position={[1.5, 2.7, 0]} size={[4, 5.4, 4]} color="#047857" />
    <Box position={[-0.55, 1.2, 0]} size={[0.08, 2.4, 1.3]} color="#fef3c7" />
    <Box position={[1.5, 5.55, 0]} size={[4.5, 0.35, 4.5]} color="#fbbf24" />
    <group position={[-1.3, 0, 1]} rotation={[0, -Math.PI / 2, 0]}><Person customer /></group>
    <group ref={packageRef} position={[-1.65, 1.1, 1.1]}><Box size={[0.7, 0.6, 0.6]} color="#fbbf24" /></group>
    <mesh position={[-1.1, 3.9, 0]} rotation={[0, 0, Math.PI]}><coneGeometry args={[0.5, 0.85, 4]} /><meshBasicMaterial color="#fbbf24" /></mesh>
    <mesh position={[-1.2, 0.02, 1]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.1, 1.4, 24]} /><meshBasicMaterial color="#fbbf24" /></mesh>
  </group>;
}

interface Props {
  run: CourierRun;
  onReady: () => void;
  onTick: () => void;
  onContextLost: () => void;
  reducedMotion: boolean;
}
function World({ run, onReady, onTick, onContextLost, reducedMotion }: Props) {
  const { camera, gl } = useThree();
  const uiElapsed = useRef(0);
  useEffect(() => {
    camera.position.set(0, 5.4, 10);
    camera.lookAt(0, 1, -18);
    const lost = (event: Event) => { event.preventDefault(); onContextLost(); };
    gl.domElement.addEventListener("webglcontextlost", lost);
    onReady();
    return () => gl.domElement.removeEventListener("webglcontextlost", lost);
  }, [camera, gl, onReady, onContextLost]);
  useFrame((_, delta) => {
    advanceCourier(run, delta);
    if (!run.paused) {
      const follow = run.phase === "delivering" ? 0.6 : reducedMotion ? 0 : run.x * 0.13;
      camera.position.x += (follow - camera.position.x) * Math.min(1, delta * 6);
      camera.lookAt(camera.position.x * 0.4, 1, -18);
      if (camera instanceof PerspectiveCamera) {
        const targetFov = reducedMotion || run.phase !== "playing" ? 55 : 57 + (courierSpeedAt(run.routeTime) - 28) / 4;
        const nextFov = camera.fov + (targetFov - camera.fov) * Math.min(1, delta * 3);
        if (Math.abs(camera.fov - nextFov) > 0.001) { camera.fov = nextFov; camera.updateProjectionMatrix(); }
      }
    }
    uiElapsed.current += delta;
    if (uiElapsed.current >= 0.08 || run.events.length || run.phase === "result") {
      uiElapsed.current = 0;
      onTick();
    }
  }, -1);
  return <>
    <color attach="background" args={["#b8e4f2"]} />
    <fog attach="fog" args={["#b8e4f2", 85, 205]} />
    <hemisphereLight args={["#ffffff", "#7b9b88", 2]} />
    <directionalLight position={[-8, 18, 8]} intensity={2.2} />
    <Street run={run} /><Crosswalks run={run} /><ObstaclePool run={run} /><PickupPool run={run} /><Destination run={run} /><Bike run={run} />
    {!reducedMotion && <SpeedLines run={run} />}
  </>;
}

function CourierScene(props: Props) {
  return <Canvas
    dpr={[1, 1.5]}
    camera={{ fov: 55, near: 0.1, far: 240 }}
    gl={{ antialias: true, powerPreference: "high-performance" }}
    fallback={<p>Bu cihazda 3D görüntü oluşturulamıyor.</p>}
    style={{ width: "100%", height: "100%" }}
  ><World {...props} /></Canvas>;
}

// The HUD refreshes independently. Mutable simulation data is consumed in
// useFrame; rebuilding every model on each score/speed update wastes CPU.
export default React.memo(CourierScene);
