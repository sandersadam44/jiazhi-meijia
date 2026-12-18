"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { SandKind, SandNode } from "../lib/sand-nodes";

const KIND_COLOR: Record<SandKind, string> = {
  province: "#d7c4a3",
  city: "#f2d48a",
  district: "#efe7dc",
  office: "#8eb4d6",
  home: "#d7b08a",
  mall: "#e2c56b",
  campus: "#8fbfa8",
  metro: "#7fd0d8",
  competitor: "#e07a8a",
  transit: "#b7b1aa",
};

export function SandTable({
  mode,
  nodes,
  focusId,
  center,
  measured,
  onPick,
}: {
  mode: "nation" | "local";
  nodes: SandNode[];
  focusId?: string;
  center?: { lng: number; lat: number } | null;
  measured: boolean;
  onPick?: (node: SandNode) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<SandNode | null>(null);
  const [popup, setPopup] = useState<{ x: number; y: number } | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const resetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "low-power" });
    } catch {
      setFailed(true);
      return;
    }
    if (!renderer.getContext()) {
      setFailed(true);
      renderer.dispose();
      return;
    }
    renderer.setClearColor("#1c1714");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 8000);
    scene.add(new THREE.AmbientLight("#fff4e8", 0.7));
    const sun = new THREE.DirectionalLight("#fff1d6", 1.3);
    sun.position.set(40, 80, 20);
    scene.add(sun);
    const grid = new THREE.GridHelper(mode === "nation" ? 280 : 6800, mode === "nation" ? 28 : 16, "#4a3d34", "#2c2622");
    scene.add(grid);

    const clickables: THREE.InstancedMesh[] = [];
    const disposables: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
    const focus = new THREE.Vector3();
    const placeNation = (lng: number, lat: number) => new THREE.Vector3((lng - 104) * 4.2, 0, -(lat - 36) * 4.8);
    const placeLocal = (lng: number, lat: number) => {
      if (!center) return new THREE.Vector3();
      const dy = (lat - center.lat) * 111320;
      const dx = (lng - center.lng) * 111320 * Math.cos((center.lat * Math.PI) / 180);
      return new THREE.Vector3(dx, 0, -dy);
    };
    const place = mode === "nation" ? placeNation : placeLocal;

    if (mode === "local") {
      for (const radius of [500, 1000, 3000]) {
        const geometry = new THREE.RingGeometry(radius - 18, radius + 18, 64);
        const material = new THREE.MeshBasicMaterial({ color: radius === 500 ? "#f2d48a" : "#8eb4d6", transparent: true, opacity: 0.45, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(geometry, material);
        ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
        disposables.push({ geometry, material });
      }
      const hubGeometry = new THREE.CylinderGeometry(40, 40, 80, 12);
      const hubMaterial = new THREE.MeshStandardMaterial({ color: "#f4efe8", emissive: "#8c2438", emissiveIntensity: 0.35 });
      const hub = new THREE.Mesh(hubGeometry, hubMaterial);
      hub.position.y = 40;
      scene.add(hub);
      disposables.push({ geometry: hubGeometry, material: hubMaterial });
    }

    const placed = nodes.filter((node) => {
      if (mode === "local" && (!center || !Number.isFinite(node.lng) || !Number.isFinite(node.lat))) return false;
      if (mode === "local" && place(node.lng, node.lat).length() > 3200) return false;
      return true;
    });
    const byKind = new Map<SandKind, SandNode[]>();
    for (const node of placed) {
      const list = byKind.get(node.kind) ?? [];
      list.push(node);
      byKind.set(node.kind, list);
    }
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    for (const [kind, group] of byKind) {
      const tall = kind === "office" ? 220 : kind === "mall" ? 120 : kind === "home" ? 150 : kind === "province" ? 16 : kind === "city" ? 24 : kind === "district" ? 12 : 70;
      const wide = kind === "mall" ? 90 : kind === "metro" || kind === "competitor" ? 36 : 48;
      const geometry =
        kind === "metro" || kind === "competitor" || kind === "transit"
          ? new THREE.SphereGeometry(kind === "competitor" ? 46 : 34, 10, 10)
          : new THREE.BoxGeometry(wide, tall, kind === "mall" ? 90 : wide);
      const material = new THREE.MeshStandardMaterial({ color: KIND_COLOR[kind], roughness: 0.72 });
      const mesh = new THREE.InstancedMesh(geometry, material, group.length);
      mesh.userData.nodes = group;
      group.forEach((node, index) => {
        const position = place(node.lng, node.lat);
        dummy.position.copy(position);
        dummy.position.y = tall / 2;
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        tint.set(node.id === focusId ? "#e24b6a" : KIND_COLOR[kind]);
        mesh.setColorAt(index, tint);
        if (node.id === focusId) focus.copy(position);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      clickables.push(mesh);
      disposables.push({ geometry, material });
    }

    let radius = mode === "nation" ? 150 : 2200;
    let theta = 0.6;
    let phi = 1.05;
    const home = { radius, theta, phi, focus: focus.clone() };
    const aim = () => {
      camera.position.set(
        focus.x + radius * Math.sin(phi) * Math.sin(theta),
        focus.y + radius * Math.cos(phi),
        focus.z + radius * Math.sin(phi) * Math.cos(theta),
      );
      camera.lookAt(focus);
    };
    resetRef.current = () => {
      radius = home.radius;
      theta = home.theta;
      phi = home.phi;
      focus.copy(home.focus);
    };
    aim();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = 0;
    let lastX = 0;
    let lastY = 0;
    let pinch = 0;
    const pointers = new Map<number, { x: number; y: number }>();

    const resize = () => {
      const width = canvas.clientWidth || 320;
      const height = canvas.clientHeight || 280;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const projectPopup = (object: THREE.Object3D, instanceId: number) => {
      const mesh = object as THREE.InstancedMesh;
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(instanceId, matrix);
      const vector = new THREE.Vector3().setFromMatrixPosition(matrix).project(camera);
      const rect = canvas.getBoundingClientRect();
      setPopup({ x: (vector.x * 0.5 + 0.5) * rect.width, y: (-vector.y * 0.5 + 0.5) * rect.height });
    };

    const onPointerDown = (event: PointerEvent) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      dragging = true;
      moved = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      const previous = pointers.get(event.pointerId);
      if (previous) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) radius = Math.min(mode === "nation" ? 280 : 5200, Math.max(mode === "nation" ? 40 : 400, radius * (pinch / distance)));
        pinch = distance;
        moved = 20;
        return;
      }
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      theta -= dx * 0.008;
      phi = Math.min(1.35, Math.max(0.35, phi + dy * 0.006));
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const onPointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      pinch = 0;
      dragging = false;
      if (moved > 8) return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(clickables, false)[0];
      const instanceId = hit?.instanceId;
      const list = hit?.object.userData.nodes as SandNode[] | undefined;
      const node = typeof instanceId === "number" && list ? list[instanceId] : undefined;
      if (!node || !hit || typeof instanceId !== "number") {
        setPicked(null);
        setPopup(null);
        return;
      }
      setPicked(node);
      projectPopup(hit.object, instanceId);
      pickRef.current?.(node);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      radius = Math.min(mode === "nation" ? 280 : 5200, Math.max(mode === "nation" ? 40 : 400, radius * (event.deltaY > 0 ? 1.08 : 0.92)));
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      aim();
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      for (const item of disposables) {
        item.geometry.dispose();
        item.material.dispose();
      }
      for (const mesh of clickables) mesh.dispose();
      renderer.dispose();
      resetRef.current = null;
    };
  }, [mode, nodes, focusId, center, measured]);

  if (failed) {
    return <p className="quiet">这台设备没有可用的 WebGL，已改用列表。沙盘不编造点位。</p>;
  }

  return (
    <div className="sand">
      <canvas ref={canvasRef} className="sand-canvas" aria-label={mode === "nation" ? "全国城市沙盘" : "周边距离沙盘"} />
      <div className="sand-tools">
        <button type="button" className="ghost" onClick={() => resetRef.current?.()}>
          复位视角
        </button>
      </div>
      {mode === "local" && !measured ? <p className="sand-note">未获取高德实测数据。只保留距离圈，不放置建筑或竞品。</p> : null}
      {picked && popup ? (
        <div className="sand-popup" style={{ left: popup.x, top: popup.y }}>
          <strong>{picked.label}</strong>
          <p>{picked.detail}</p>
        </div>
      ) : null}
    </div>
  );
}
