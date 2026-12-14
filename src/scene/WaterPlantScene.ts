import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PROCESS_UNITS, STAGE_COLORS, type ProcessUnit, type UnitKind } from './plantData';

export interface SceneCallbacks {
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
}

const UNIT_USER_KEY = 'unitId';

export class WaterPlantScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private frameId = 0;
  private resizeObserver: ResizeObserver;

  private unitGroups = new Map<string, THREE.Group>();
  private pickTargets: THREE.Object3D[] = [];
  private waterSurfaces: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  private mixers: THREE.Object3D[] = [];
  private flowDots: { mesh: THREE.Mesh; offset: number; speed: number }[] = [];
  private flowCurve: THREE.CatmullRomCurve3;
  private selectedId: string | null = null;
  private hoverId: string | null = null;
  private disposables: { dispose: () => void }[] = [];

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private flowRunning = true;

  private onPointerDown = (e: PointerEvent) => this.handlePointerDown(e);
  private onPointerMove = (e: PointerEvent) => this.handlePointerMove(e);

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x08202b);
    this.scene.fog = new THREE.Fog(0x08202b, 55, 120);

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 400);
    this.camera.position.set(34, 34, 48);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 18;
    this.controls.maxDistance = 110;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.target.set(0, 1, 0);
    this.controls.autoRotateSpeed = 0.6;

    this.flowCurve = this.buildFlowCurve();

    this.setupLights();
    this.setupGround();
    this.buildUnits();
    this.buildPipes();
    this.buildFlowDots();
    this.buildEnvironment();

    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private track<T extends { dispose: () => void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private setupLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x0a1a22, 1.1));

    const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
    sun.position.set(28, 46, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const cam = sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = -60;
    cam.right = 60;
    cam.top = 60;
    cam.bottom = -60;
    cam.near = 1;
    cam.far = 140;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x4aa8d8, 0.7);
    fill.position.set(-30, 18, -24);
    this.scene.add(fill);
  }

  private setupGround(): void {
    const grassGeo = this.track(new THREE.PlaneGeometry(200, 200));
    const grassMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x14323a, roughness: 1, metalness: 0 })
    );
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    this.scene.add(grass);

    const grid = new THREE.GridHelper(200, 100, 0x2c5a66, 0x1c3d47);
    grid.position.y = 0.02;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    this.track(grid.geometry);
    this.track(grid.material as THREE.Material);
    this.scene.add(grid);

    // raised concrete platform under the whole plant
    const padGeo = this.track(new THREE.BoxGeometry(64, 0.6, 20));
    const padMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x2b4650, roughness: 0.9 })
    );
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, 0.3, 0);
    pad.receiveShadow = true;
    this.scene.add(pad);
  }

  private addWater(
    parent: THREE.Object3D,
    width: number,
    depth: number,
    y: number,
    color = STAGE_COLORS.water
  ): void {
    const geo = this.track(new THREE.PlaneGeometry(width, depth, 8, 8));
    const mat = this.track(
      new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 0.82,
        roughness: 0.18,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    parent.add(mesh);
    this.waterSurfaces.push({ mesh, baseY: y, phase: Math.random() * Math.PI * 2 });
  }

  private material(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
    return this.track(
      new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.08, ...opts })
    );
  }

  private box(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    opts: Partial<THREE.MeshStandardMaterialParameters> = {}
  ): THREE.Mesh {
    const geo = this.track(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, this.material(color, opts));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildUnits(): void {
    for (const unit of PROCESS_UNITS) {
      const group = new THREE.Group();
      group.position.set(...unit.position);
      group.userData[UNIT_USER_KEY] = unit.id;
      this.scene.add(group);
      this.unitGroups.set(unit.id, group);

      switch (unit.kind) {
        case 'intake':
          this.buildIntake(group, unit);
          break;
        case 'coagulation':
          this.buildCoagulation(group, unit);
          break;
        case 'sedimentation':
          this.buildSedimentation(group, unit);
          break;
        case 'filtration':
          this.buildFiltration(group, unit);
          break;
        case 'disinfection':
          this.buildDisinfection(group, unit);
          break;
        case 'reservoir':
          this.buildReservoir(group, unit);
          break;
        case 'pump':
          this.buildPump(group, unit);
          break;
        case 'screen':
          this.buildIntake(group, unit);
          break;
      }

      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) this.pickTargets.push(obj);
      });
    }
  }

  private buildIntake(group: THREE.Group, unit: ProcessUnit): void {
    // pump house
    this.box(group, 4.4, 3.2, 4.4, STAGE_COLORS.concrete, 0, 1.9, 0);
    const roofGeo = this.track(new THREE.ConeGeometry(3.6, 1.6, 4));
    const roof = new THREE.Mesh(roofGeo, this.material(0x375766));
    roof.position.y = 4.5;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    // intake channel with water
    this.box(group, 5.6, 0.8, 3.2, STAGE_COLORS.concreteDark, 0, 0.55, 3.2);
    this.addWater(group, 5.2, 2.8, 0.98, unit.color);
    // bar screen
    const barMat = this.material(0xb8c8cc, { metalness: 0.6, roughness: 0.4 });
    for (let i = 0; i < 7; i++) {
      const barGeo = this.track(new THREE.BoxGeometry(0.12, 1.6, 0.12));
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.set(-2.2 + i * 0.72, 1.1, 3.2);
      bar.rotation.z = -0.25;
      bar.castShadow = true;
      group.add(bar);
    }
  }

  private buildCoagulation(group: THREE.Group, unit: ProcessUnit): void {
    for (let i = 0; i < 3; i++) {
      const x = -2.6 + i * 2.6;
      // basin walls
      this.box(group, 2.5, 1.6, 4.4, STAGE_COLORS.concrete, x, 0.9, 0);
      this.box(group, 2.1, 0.1, 4.0, 0x1a4a5c, x, 1.72, 0);
      this.addWater(group, 2.1, 4.0, 1.78, unit.color);
      // mixer shaft + paddle
      const mixer = new THREE.Group();
      mixer.position.set(x, 2.6, 0);
      const shaftGeo = this.track(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8));
      const shaft = new THREE.Mesh(shaftGeo, this.material(0xc0ced2, { metalness: 0.7 }));
      shaft.position.y = -0.4;
      mixer.add(shaft);
      const paddleGeo = this.track(new THREE.BoxGeometry(1.5, 0.12, 0.28));
      const paddle = new THREE.Mesh(paddleGeo, this.material(0x9fb3bd, { metalness: 0.5 }));
      paddle.position.y = -1.1;
      mixer.add(paddle);
      group.add(mixer);
      this.mixers.push(mixer);
    }
  }

  private buildSedimentation(group: THREE.Group, unit: ProcessUnit): void {
    const r = 3.6;
    // circular basin wall
    const wallGeo = this.track(new THREE.CylinderGeometry(r, r, 1.7, 48, 1, true));
    const wallMat = this.material(STAGE_COLORS.concrete, { side: THREE.DoubleSide });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 0.95;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    // floor
    const floorGeo = this.track(new THREE.CylinderGeometry(r, r, 0.2, 48));
    const floor = new THREE.Mesh(floorGeo, this.material(STAGE_COLORS.concreteDark));
    floor.position.y = 0.15;
    group.add(floor);
    // water surface (circle)
    const waterGeo = this.track(new THREE.CircleGeometry(r - 0.1, 48));
    const waterMat = this.material(unit.color, {
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
      side: THREE.DoubleSide,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.6;
    group.add(water);
    this.waterSurfaces.push({ mesh: water, baseY: 1.6, phase: Math.random() * 6 });
    // center column + rotating scraper bridge
    const colGeo = this.track(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 16));
    const col = new THREE.Mesh(colGeo, this.material(0xb9c7cc, { metalness: 0.5 }));
    col.position.y = 1.4;
    col.castShadow = true;
    group.add(col);
    const bridge = new THREE.Group();
    bridge.position.y = 2.3;
    const beamGeo = this.track(new THREE.BoxGeometry(r * 2 - 0.4, 0.18, 0.3));
    const beam = new THREE.Mesh(beamGeo, this.material(0xd0dade, { metalness: 0.4 }));
    bridge.add(beam);
    group.add(bridge);
    this.mixers.push(bridge);
  }

  private buildFiltration(group: THREE.Group, unit: ProcessUnit): void {
    const cells = 4;
    const cellW = 1.35;
    for (let i = 0; i < cells; i++) {
      const x = -2.1 + i * (cellW + 0.15);
      this.box(group, cellW, 1.7, 5, STAGE_COLORS.concrete, x, 0.95, 0);
      this.box(group, cellW - 0.3, 0.1, 4.7, 0x1a3f4f, x, 1.84, 0);
      this.addWater(group, cellW - 0.3, 4.7, 1.9, unit.color);
      // filter media hint (dark sand band)
      this.box(group, cellW - 0.3, 0.28, 4.7, 0x6b5a3e, x, 1.55, 0);
    }
  }

  private buildDisinfection(group: THREE.Group, unit: ProcessUnit): void {
    this.box(group, 6.4, 1.6, 4.8, STAGE_COLORS.concrete, 0, 0.9, 0);
    this.box(group, 6.0, 0.1, 4.4, 0x1a4652, 0, 1.73, 0);
    this.addWater(group, 6.0, 4.4, 1.79, unit.color);
    // baffle walls
    for (let i = 0; i < 3; i++) {
      const x = -1.8 + i * 1.8;
      this.box(group, 0.16, 1.4, 3.6, STAGE_COLORS.concreteDark, x, 1.45, i % 2 === 0 ? 0.5 : -0.5);
    }
    // dosing tank
    const doseGeo = this.track(new THREE.CylinderGeometry(0.6, 0.6, 1.6, 16));
    const dose = new THREE.Mesh(doseGeo, this.material(0xd8e26a));
    dose.position.set(3.9, 1.6, -2.4);
    dose.castShadow = true;
    group.add(dose);
  }

  private buildReservoir(group: THREE.Group, unit: ProcessUnit): void {
    this.box(group, 8.2, 2.2, 6.4, STAGE_COLORS.concrete, 0, 1.2, 0);
    // lid
    this.box(group, 8.6, 0.3, 6.8, 0x3c5964, 0, 2.45, 0);
    // skylights
    for (let i = 0; i < 3; i++) {
      this.box(group, 0.9, 0.35, 0.9, 0x8fd4e6, -2.4 + i * 2.4, 2.75, 0, {
        transparent: true,
        opacity: 0.7,
      });
    }
    // water through a side viewing window
    this.addWater(group, 7.6, 5.8, 2.28, unit.color);
  }

  private buildPump(group: THREE.Group, unit: ProcessUnit): void {
    this.box(group, 4.6, 3.4, 4.6, STAGE_COLORS.concrete, 0, 2, 0);
    const roofGeo = this.track(new THREE.BoxGeometry(5.2, 0.4, 5.2));
    const roof = new THREE.Mesh(roofGeo, this.material(0x375766));
    roof.position.y = 3.9;
    roof.castShadow = true;
    group.add(roof);
    // pump cylinders outside
    for (let i = 0; i < 3; i++) {
      const pGeo = this.track(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 16));
      const pump = new THREE.Mesh(pGeo, this.material(0x2f6f7e, { metalness: 0.4 }));
      pump.rotation.z = Math.PI / 2;
      pump.position.set(0, 0.9 + i * 0.05, -3.1 + i * 1.1);
      pump.castShadow = true;
      group.add(pump);
    }
    void unit;
  }

  private buildFlowCurve(): THREE.CatmullRomCurve3 {
    const pts = PROCESS_UNITS.map((u) => new THREE.Vector3(u.position[0], 0.9, u.position[2] + 3.4));
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  }

  private buildPipes(): void {
    const pipeGeo = this.track(new THREE.TubeGeometry(this.flowCurve, 240, 0.22, 10, false));
    const pipeMat = this.material(STAGE_COLORS.pipe, { metalness: 0.55, roughness: 0.4 });
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.castShadow = true;
    this.scene.add(pipe);
  }

  private buildFlowDots(): void {
    const dotGeo = this.track(new THREE.SphereGeometry(0.3, 12, 12));
    const dotMat = this.material(0x8ff0ff, {
      emissive: 0x2aa7cf,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const count = 40;
    for (let i = 0; i < count; i++) {
      const dot = new THREE.Mesh(dotGeo, dotMat);
      this.scene.add(dot);
      this.flowDots.push({ mesh: dot, offset: i / count, speed: 0.03 + Math.random() * 0.01 });
    }
  }

  private buildEnvironment(): void {
    // simple perimeter trees for context
    const trunkGeo = this.track(new THREE.CylinderGeometry(0.12, 0.16, 1.2, 6));
    const crownGeo = this.track(new THREE.ConeGeometry(0.8, 2, 8));
    const trunkMat = this.material(0x6b5038);
    const crownMat = this.material(0x1f6b52);
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = -34 + (i / 22) * 68;
      const z = side * (12 + Math.random() * 5);
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.6;
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 2.0;
      tree.add(trunk, crown);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    }

    // water source plane on the intake side
    const sourceGeo = this.track(new THREE.PlaneGeometry(26, 26));
    const sourceMat = this.material(0x0f5d78, {
      transparent: true,
      opacity: 0.6,
      roughness: 0.1,
      side: THREE.DoubleSide,
    });
    const source = new THREE.Mesh(sourceGeo, sourceMat);
    source.rotation.x = -Math.PI / 2;
    source.position.set(-42, 0.05, 4);
    this.scene.add(source);
  }

  private resolveUnitId(obj: THREE.Object3D | null): string | null {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const id = cur.userData?.[UNIT_USER_KEY] as string | undefined;
      if (id) return id;
      cur = cur.parent;
    }
    return null;
  }

  private setPointerFromEvent(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pick(e: PointerEvent): string | null {
    this.setPointerFromEvent(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickTargets, false);
    return hits.length ? this.resolveUnitId(hits[0].object) : null;
  }

  private handlePointerDown(e: PointerEvent): void {
    const id = this.pick(e);
    this.select(id);
  }

  private handlePointerMove(e: PointerEvent): void {
    const id = this.pick(e);
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      this.callbacks.onHover?.(id);
    }
  }

  select(id: string | null): void {
    this.selectedId = id;
    this.unitGroups.forEach((group, key) => {
      const active = key === id;
      group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat || !('emissive' in mat)) return;
        if (active) {
          mat.emissive.setHex(0x16566b);
          mat.emissiveIntensity = 0.55;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    });
    this.callbacks.onSelect?.(id);
  }

  focusUnit(id: string): void {
    const group = this.unitGroups.get(id);
    if (!group) return;
    const target = group.position.clone();
    target.y = 1;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const dist = 16;
    this.controls.target.copy(target);
    this.camera.position.copy(target).add(dir.multiplyScalar(dist));
    this.controls.update();
  }

  resetView(): void {
    this.camera.position.set(34, 34, 48);
    this.controls.target.set(0, 1, 0);
    this.controls.update();
  }

  setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  setFlowRunning(running: boolean): void {
    this.flowRunning = running;
  }

  private animate = (): void => {
    this.frameId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    // gentle water surface motion
    for (const w of this.waterSurfaces) {
      w.mesh.position.y = w.baseY + Math.sin(t * 1.3 + w.phase) * 0.03;
    }
    // rotating mixers / scrapers
    for (const m of this.mixers) {
      m.rotation.y += dt * 0.8;
    }
    // flowing particles along the pipe curve
    if (this.flowRunning) {
      for (const dot of this.flowDots) {
        dot.offset = (dot.offset + dt * dot.speed) % 1;
        const p = this.flowCurve.getPointAt(dot.offset);
        dot.mesh.position.copy(p);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.controls.dispose();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
