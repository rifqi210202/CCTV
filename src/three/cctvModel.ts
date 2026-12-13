import * as THREE from 'three';
import {
  createAbsGrainBumpTexture,
  createBrushedMetalRingTexture,
  createOpticalLensTexture,
  createSoftConeGradientTexture,
  createSpeakerGrilleTextures,
  createSpecLabelTexture,
} from './textures';

export interface CctvModelRig {
  /** Clean hardware root ready for GLB export (contains only physical meshes & pivots). */
  root: THREE.Group;
  /** Scene-only volumetric IR cones & local IR glow lights (excluded from GLB export). */
  fxGroup: THREE.Group;
  /** 360° pan & tilt pivots for the small left black lens pod. */
  leftPodPan: THREE.Group;
  leftPodTilt: THREE.Group;
  /** 360° pan & tilt pivots for the small right black lens pod. */
  rightPodPan: THREE.Group;
  rightPodTilt: THREE.Group;
  /** 360° pan & tilt pivots for the central black PTZ dome. */
  centerPan: THREE.Group;
  centerTilt: THREE.Group;
  /** Pivot origins in root space for accurate target tracking math. */
  pivotOrigins: {
    left: { x: number; y: number; z: number };
    right: { x: number; y: number; z: number };
    center: { x: number; y: number; z: number };
  };
  /** Updates infrared LED glow, beam cones, and status indicator for day/night/alert states. */
  setNightMode: (isNight: boolean, irStrength: number, showCones: boolean) => void;
  /** Updates motion alert visual indicator (amber-red pulse highlight on IR cones & status LED). */
  setMotionAlertState: (active: boolean) => void;
  /** Synchronizes scene-only volumetric IR cones with the current lens rotations. */
  syncFxTransforms: () => void;
  /** Sets wireframe inspection mode on housing materials. */
  setWireframe: (enabled: boolean) => void;
  /** Cleanly disposes all geometries, materials, and procedural textures. */
  dispose: () => void;
}

/**
 * Helper to create a rounded rectangle THREE.Shape centered at (0, 0).
 */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Builds the complete high-detail Triple-Lens V380 Pro Outdoor PTZ CCTV 3D model
 * matching all 6 orthographic reference views (Front, Back, Left, Right, Top, Bottom).
 */
export function buildCctvModel(maxAnisotropy = 4, isSoftwareGl = false): CctvModelRig {
  const root = new THREE.Group();
  root.name = 'CCTV_TripleLens_V380Pro';

  const fxGroup = new THREE.Group();
  fxGroup.name = 'CCTV_FX_Overlay';

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  // --- Procedural Textures ---
  const absBump = trackTex(createAbsGrainBumpTexture());
  const specLabelTex = trackTex(createSpecLabelTexture(maxAnisotropy));
  const speakerTex = createSpeakerGrilleTextures(maxAnisotropy);
  trackTex(speakerTex.map);
  trackTex(speakerTex.bumpMap);
  const opticalLensTex = trackTex(createOpticalLensTexture(maxAnisotropy));
  const brushedRingTex = trackTex(createBrushedMetalRingTexture(maxAnisotropy));
  const softConeAlphaTex = trackTex(createSoftConeGradientTexture());

  // --- Physically Calibrated PBR Materials (Varied roughness & metalness) ---
  const whiteAbsMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'White_ABS_Housing',
      color: 0xf2f4f7,
      roughness: 0.36,
      metalness: 0.04,
      bumpMap: absBump,
      bumpScale: 0.002,
    }),
  );

  const offWhiteTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'OffWhite_Bracket_Trim',
      color: 0xe6e9ee,
      roughness: 0.44,
      metalness: 0.05,
      bumpMap: absBump,
      bumpScale: 0.0025,
    }),
  );

  const seamGrooveMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Seam_Shadow_Groove',
      color: 0x9aa3b2,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );

  const blackMatteMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Black_Matte_PTZ_Shell',
      color: 0x1a1d22,
      roughness: 0.56,
      metalness: 0.08,
      bumpMap: absBump,
      bumpScale: 0.003,
    }),
  );

  const blackSatinMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Black_Satin_Gimbal',
      color: 0x13161b,
      roughness: 0.32,
      metalness: 0.18,
    }),
  );

  const glossyVisorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'Glossy_Acrylic_Visor',
      color: 0x0b0d12,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );

  const chromeScrewMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Stainless_Steel_Hardware',
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );

  const brushedBezelMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Brushed_Metal_Sensor_Ring',
      color: 0xffffff,
      map: brushedRingTex,
      roughness: 0.28,
      metalness: 0.85,
    }),
  );

  const reflectorCupMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'LED_Reflector_Cup',
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.72,
    }),
  );

  const irEmitterMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Infrared_LED_Core',
      color: 0xe3cf6b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
      metalness: 0.1,
    }),
  );

  const ledGlassDomeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'LED_Optical_Dome',
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: isSoftwareGl ? 0.34 : 0.42,
      clearcoat: 1.0,
      depthWrite: false,
    }),
  );

  const opticalGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      name: 'MultiCoated_Optical_Lens',
      color: 0xffffff,
      map: opticalLensTex,
      roughness: 0.05,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    }),
  );

  const cableRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Weatherproof_Cable_Jacket',
      color: 0x333a45,
      roughness: 0.62,
      metalness: 0.06,
    }),
  );

  const cableConnectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Connector_Polymer',
      color: 0x262c36,
      roughness: 0.44,
      metalness: 0.14,
    }),
  );

  const speakerGrilleMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Rear_Speaker_Grille',
      color: 0xffffff,
      map: speakerTex.map,
      bumpMap: speakerTex.bumpMap,
      bumpScale: 0.022,
      roughness: 0.58,
      metalness: 0.08,
    }),
  );

  const specStickerMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'V380Pro_Spec_Label',
      color: 0xffffff,
      map: specLabelTex,
      roughness: 0.42,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const statusLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Status_Indicator_LED',
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const cavityDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      name: 'Recessed_Cavity_Dark',
      color: 0x090b0e,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );

  // Shared micro-geometries
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12));
  const screwSlotGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.005, 0.006));
  const ledCupGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.036, 0.026, 18));
  const ledCoreGeo = trackGeo(new THREE.SphereGeometry(0.024, 14, 10));
  const ledDomeGeo = trackGeo(
    new THREE.SphereGeometry(0.046, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
  );

  function addMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    name: string,
    castShadow = true,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function createScrew(parent: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rx, ry, rz);
    g.scale.setScalar(scale);

    const head = new THREE.Mesh(screwHeadGeo, chromeScrewMat);
    g.add(head);

    const slot1 = new THREE.Mesh(screwSlotGeo, cavityDarkMat);
    slot1.position.y = 0.005;
    g.add(slot1);

    const slot2 = new THREE.Mesh(screwSlotGeo, cavityDarkMat);
    slot2.position.y = 0.005;
    slot2.rotation.y = Math.PI / 2;
    g.add(slot2);

    parent.add(g);
  }

  function createLedUnit(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1.0) {
    const g = new THREE.Group();
    g.name = 'Dual_IR_LED_Unit';
    g.position.set(x, y, z);
    g.scale.setScalar(scale);

    // Outer white/silver bezel collar
    const bezel = new THREE.Mesh(ledCupGeo, reflectorCupMat);
    bezel.rotation.x = Math.PI / 2;
    g.add(bezel);

    // Inner IR/White SMD emitter die
    const core = new THREE.Mesh(ledCoreGeo, irEmitterMat);
    core.position.z = 0.006;
    g.add(core);

    // Translucent optical TIR dome lens
    const dome = new THREE.Mesh(ledDomeGeo, ledGlassDomeMat);
    dome.rotation.x = Math.PI / 2;
    dome.position.z = 0.004;
    dome.renderOrder = 3;
    g.add(dome);

    parent.add(g);
  }

  function createOpticalLensAssembly(
    parent: THREE.Object3D,
    radius: number,
    zOffset: number,
    name: string,
  ) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(0, 0, zOffset);

    // Outer stepped dark metallic barrel
    const outerRingGeo = trackGeo(new THREE.CylinderGeometry(radius, radius * 1.05, 0.055, 32));
    const outerRing = addMesh(g, outerRingGeo, blackSatinMat, `${name}_OuterBarrel`);
    outerRing.rotation.x = Math.PI / 2;

    // Fine metallic inner chamfer ring
    const trimRingGeo = trackGeo(new THREE.TorusGeometry(radius * 0.86, radius * 0.05, 12, 32));
    const trimRing = addMesh(g, trimRingGeo, chromeScrewMat, `${name}_TrimRing`, false);
    trimRing.position.z = 0.025;

    // Deep optical recessed sleeve
    const innerBarrelGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 0.04, 28));
    const innerBarrel = addMesh(g, innerBarrelGeo, cavityDarkMat, `${name}_InnerSleeve`, false);
    innerBarrel.rotation.x = Math.PI / 2;
    innerBarrel.position.z = 0.006;

    // Convex multi-coated optical glass disc
    const lensDiscGeo = trackGeo(
      new THREE.SphereGeometry(radius * 0.76, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.36),
    );
    const lensDisc = addMesh(g, lensDiscGeo, opticalGlassMat, `${name}_GlassElement`, false);
    lensDisc.rotation.x = Math.PI / 2;
    lensDisc.scale.set(1, 0.45, 1);
    lensDisc.position.z = 0.004;

    parent.add(g);
  }

  // ============================================================================
  // 1. CENTRAL WHITE UPPER CYLINDRICAL HOUSING (Main_Body_White)
  // ============================================================================
  const mainBodyGroup = new THREE.Group();
  mainBodyGroup.name = 'Main_Body_White';
  root.add(mainBodyGroup);

  // Turned precision Lathe profile matching Front, Side, Top, Back views
  const bodyProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.17),
    new THREE.Vector2(0.65, -0.17),
    new THREE.Vector2(0.685, -0.14),
    new THREE.Vector2(0.705, -0.02),
    new THREE.Vector2(0.71, 0.56),
    new THREE.Vector2(0.685, 0.62),
    new THREE.Vector2(0.57, 0.685),
    new THREE.Vector2(0.41, 0.715),
    new THREE.Vector2(0.35, 0.745),
    new THREE.Vector2(0.0, 0.745),
  ];
  const mainCylinderGeo = trackGeo(new THREE.LatheGeometry(bodyProfile, 48));
  addMesh(mainBodyGroup, mainCylinderGeo, whiteAbsMat, 'Central_Housing_Shell');

  // Horizontal upper parting line groove
  const topGrooveGeo = trackGeo(new THREE.TorusGeometry(0.708, 0.006, 8, 48));
  const topGroove = addMesh(mainBodyGroup, topGrooveGeo, seamGrooveMat, 'Upper_Parting_Seam', false);
  topGroove.rotation.x = Math.PI / 2;
  topGroove.position.y = 0.575;

  // Lower white-to-black collar parting ring
  const lowerGrooveGeo = trackGeo(new THREE.TorusGeometry(0.685, 0.007, 8, 48));
  const lowerGroove = addMesh(mainBodyGroup, lowerGrooveGeo, seamGrooveMat, 'Lower_Parting_Seam', false);
  lowerGroove.rotation.x = Math.PI / 2;
  lowerGroove.position.y = -0.14;

  // Vertical front panel seam lines (visible in Front & Side views)
  for (const side of [-1, 1]) {
    const angle = side * 0.72;
    const seamGeo = trackGeo(new THREE.BoxGeometry(0.009, 0.72, 0.012));
    const seam = addMesh(mainBodyGroup, seamGeo, seamGrooveMat, `Front_Panel_Seam_${side > 0 ? 'R' : 'L'}`, false);
    seam.position.set(Math.sin(angle) * 0.708, 0.21, Math.cos(angle) * 0.708);
    seam.rotation.y = angle;
  }

  // Side recessed maintenance cover hatches (visible in Left & Right Side views)
  for (const side of [-1, 1]) {
    const hatchGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.48, 0.24));
    const hatch = addMesh(mainBodyGroup, hatchGeo, offWhiteTrimMat, `Side_Service_Hatch_${side > 0 ? 'R' : 'L'}`);
    hatch.position.set(side * 0.695, 0.19, -0.18);
    createScrew(mainBodyGroup, side * 0.708, 0.37, -0.18, 0, 0, -side * Math.PI / 2, 0.85);
    createScrew(mainBodyGroup, side * 0.708, 0.01, -0.18, 0, 0, -side * Math.PI / 2, 0.85);
  }

  // 4 outer top shoulder screws + 3 inner collar screws (visible in Top View)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    createScrew(mainBodyGroup, Math.cos(a) * 0.56, 0.692, Math.sin(a) * 0.56, 0, 0, 0, 1.15);
  }
  for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    createScrew(mainBodyGroup, Math.sin(a) * 0.365, 0.735, Math.cos(a) * 0.365, 0, 0, 0, 0.9);
  }

  // Rear V380 Pro / IP66 / QR Spec Sticker (curved around back of white cylinder, matching Back View)
  const stickerGeo = trackGeo(
    new THREE.CylinderGeometry(0.716, 0.716, 0.42, 24, 1, true, Math.PI - 0.58, 1.16),
  );
  const stickerMesh = addMesh(mainBodyGroup, stickerGeo, specStickerMat, 'Rear_V380Pro_Label', false);
  stickerMesh.position.y = 0.16;

  // ============================================================================
  // 2. CENTRAL UPPER FIXED CAMERA MODULE (Tilted ~13 deg downward, 4 LEDs)
  // ============================================================================
  const upperCamGroup = new THREE.Group();
  upperCamGroup.name = 'Upper_Fixed_Camera';
  upperCamGroup.position.set(0, 0.25, 0.63);
  upperCamGroup.rotation.x = 0.22; // ~12.6 deg downward tilt matching Side Views!
  mainBodyGroup.add(upperCamGroup);

  // Sculpted white outer hood
  const hoodShape = createRoundedRectShape(0.76, 0.63, 0.16);
  const hoodGeo = trackGeo(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 16,
    }),
  );
  hoodGeo.translate(0, 0, -0.14);
  addMesh(upperCamGroup, hoodGeo, whiteAbsMat, 'Upper_Camera_Hood');

  // Glossy dark smoked acrylic faceplate
  const visorShape = createRoundedRectShape(0.66, 0.53, 0.12);
  const visorGeo = trackGeo(
    new THREE.ExtrudeGeometry(visorShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 12,
    }),
  );
  visorGeo.translate(0, 0, 0.135);
  addMesh(upperCamGroup, visorGeo, glossyVisorMat, 'Upper_Camera_Visor');

  // 4 tiny faceplate corner screws
  for (const sx of [-0.25, 0.25]) {
    for (const sy of [-0.19, 0.19]) {
      createScrew(upperCamGroup, sx, sy, 0.175, Math.PI / 2, 0, 0, 0.72);
    }
  }

  // Brushed metallic central sensor/lens ring (distinctive silver ring in Front View)
  const brushedDiscGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.15, 0.025, 32));
  const brushedDisc = addMesh(upperCamGroup, brushedDiscGeo, brushedBezelMat, 'Upper_Brushed_Bezel');
  brushedDisc.rotation.x = Math.PI / 2;
  brushedDisc.position.z = 0.172;

  createOpticalLensAssembly(upperCamGroup, 0.072, 0.184, 'Upper_Fixed_Lens');

  // 4 Dual-Light White/IR LEDs flanking the upper lens (2 left, 2 right)
  for (const lx of [-0.215, 0.215]) {
    for (const ly of [-0.095, 0.095]) {
      createLedUnit(upperCamGroup, lx, ly, 0.174, 1.05);
    }
  }

  // Subtle status indicator diode at top edge of upper visor
  const statusGeo = trackGeo(new THREE.SphereGeometry(0.014, 10, 10));
  const statusMesh = addMesh(upperCamGroup, statusGeo, statusLedMat, 'Status_LED_Indicator', false);
  statusMesh.position.set(0, 0.21, 0.176);

  // ============================================================================
  // 3. TOP MOUNTING HUB, L-ARM, WALL BRACKET & 3 PIGTAIL CABLES
  // ============================================================================
  const mountGroup = new THREE.Group();
  mountGroup.name = 'Wall_Mount_Assembly';
  root.add(mountGroup);

  // Circular top hub cylinder
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.34, 0.26, 36));
  const hubMesh = addMesh(mountGroup, hubGeo, whiteAbsMat, 'Top_Mount_Hub');
  hubMesh.position.set(0, 0.87, 0);

  // Top rounded cap on hub
  const hubCapGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 36));
  const hubCap = addMesh(mountGroup, hubCapGeo, whiteAbsMat, 'Top_Mount_Hub_Cap');
  hubCap.position.set(0, 1.02, 0);

  // Horizontal L-arm beam extending back to wall bracket
  const armShape = createRoundedRectShape(0.62, 0.25, 0.07);
  const armGeo = trackGeo(
    new THREE.ExtrudeGeometry(armShape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 10,
    }),
  );
  armGeo.translate(0, 0.89, -1.25);
  addMesh(mountGroup, armGeo, whiteAbsMat, 'Horizontal_Support_Arm');

  // Rectangular Wall Mount Plate (z = -1.32)
  const plateShape = createRoundedRectShape(1.16, 0.78, 0.06);
  const plateGeo = trackGeo(
    new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 8,
    }),
  );
  plateGeo.translate(0, 0.88, -1.39);
  addMesh(mountGroup, plateGeo, offWhiteTrimMat, 'Wall_Mount_Plate');

  // Structural rear recess ribs & mounting slots on wall plate (visible in Back & Bottom views)
  const backRecessGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.62, 0.05));
  const backRecess = addMesh(mountGroup, backRecessGeo, whiteAbsMat, 'Wall_Plate_Center_Channel');
  backRecess.position.set(0, 0.88, -1.4);

  // Left & Right keyhole mounting slots (visible in Front & Back views)
  for (const sx of [-0.43, 0.43]) {
    const khTop = addMesh(
      mountGroup,
      trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.19, 14)),
      cavityDarkMat,
      `Keyhole_Upper_${sx > 0 ? 'R' : 'L'}`,
      false,
    );
    khTop.rotation.x = Math.PI / 2;
    khTop.position.set(sx, 1.07, -1.32);

    const khBot = addMesh(
      mountGroup,
      trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.19, 16)),
      cavityDarkMat,
      `Keyhole_Lower_${sx > 0 ? 'R' : 'L'}`,
      false,
    );
    khBot.rotation.x = Math.PI / 2;
    khBot.position.set(sx, 0.99, -1.32);

    // Lower round screw holes
    const lowHole = addMesh(
      mountGroup,
      trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.19, 14)),
      cavityDarkMat,
      `Bottom_Mount_Hole_${sx > 0 ? 'R' : 'L'}`,
      false,
    );
    lowHole.rotation.x = Math.PI / 2;
    lowHole.position.set(sx, 0.62, -1.32);
  }

  // Waterproof PG Cable Gland Nut emerging from back of wall plate
  const glandGroup = new THREE.Group();
  glandGroup.name = 'Waterproof_Cable_Gland';
  glandGroup.position.set(0, 0.81, -1.41);
  mountGroup.add(glandGroup);

  const glandBase = addMesh(
    glandGroup,
    trackGeo(new THREE.CylinderGeometry(0.115, 0.125, 0.08, 6)),
    cableConnectorMat,
    'PG_Gland_HexNut',
  );
  glandBase.rotation.x = Math.PI / 2;
  glandBase.position.z = -0.04;

  const glandCap = addMesh(
    glandGroup,
    trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 0.11, 18)),
    offWhiteTrimMat,
    'PG_Gland_SealCap',
  );
  glandCap.rotation.x = Math.PI / 2;
  glandCap.position.z = -0.12;

  // 3 Curved Pigtail Cables + Detailed Waterproof Connectors (DC 12V, RJ45 Ethernet, Reset Cap)
  const cableSpecs = [
    {
      name: 'DC12V_Power_Cable',
      points: [
        new THREE.Vector3(-0.02, 0.81, -1.55),
        new THREE.Vector3(-0.1, 0.78, -1.78),
        new THREE.Vector3(-0.18, 0.6, -1.87),
        new THREE.Vector3(-0.22, 0.36, -1.82),
      ],
      radius: 0.022,
      plugType: 'dc' as const,
    },
    {
      name: 'RJ45_Ethernet_Cable',
      points: [
        new THREE.Vector3(0.0, 0.81, -1.55),
        new THREE.Vector3(0.0, 0.76, -1.84),
        new THREE.Vector3(0.0, 0.56, -1.96),
        new THREE.Vector3(0.0, 0.32, -1.95),
      ],
      radius: 0.028,
      plugType: 'rj45' as const,
    },
    {
      name: 'Reset_Button_Cable',
      points: [
        new THREE.Vector3(0.02, 0.81, -1.55),
        new THREE.Vector3(0.11, 0.79, -1.82),
        new THREE.Vector3(0.18, 0.64, -1.96),
        new THREE.Vector3(0.22, 0.44, -2.01),
      ],
      radius: 0.019,
      plugType: 'reset' as const,
    },
  ];

  for (const spec of cableSpecs) {
    const curve = new THREE.CatmullRomCurve3(spec.points);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, spec.radius, 10, false));
    addMesh(mountGroup, tubeGeo, cableRubberMat, spec.name);

    const endPt = curve.getPoint(1);
    const tangent = curve.getTangent(1).normalize();
    const plugGroup = new THREE.Group();
    plugGroup.position.copy(endPt);
    plugGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tangent);
    mountGroup.add(plugGroup);

    if (spec.plugType === 'rj45') {
      // Chunky waterproof RJ45 coupler barrel
      const boot = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.036, 0.068, 0.09, 16)),
        cableConnectorMat,
        'RJ45_StrainRelief',
      );
      boot.position.y = -0.04;
      const body = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.076, 0.072, 0.14, 18)),
        cableConnectorMat,
        'RJ45_Waterproof_Coupler',
      );
      body.position.y = -0.14;
      const bore = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 16)),
        cavityDarkMat,
        'RJ45_Socket_Bore',
        false,
      );
      bore.position.y = -0.21;
    } else if (spec.plugType === 'dc') {
      const body = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.036, 0.044, 0.16, 14)),
        cableConnectorMat,
        'DC12V_Jack_Body',
      );
      body.position.y = -0.08;
      const bore = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12)),
        cavityDarkMat,
        'DC12V_Jack_Bore',
        false,
      );
      bore.position.y = -0.16;
    } else {
      const cap = addMesh(
        plugGroup,
        trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.11, 14)),
        cableConnectorMat,
        'Reset_Weather_Cap',
      );
      cap.position.y = -0.05;
    }
  }

  // ============================================================================
  // 4. TWIN ARTICULATED WIFI PADDLE ANTENNAS (Left & Right)
  // ============================================================================
  const antennaBladeShape = new THREE.Shape();
  antennaBladeShape.moveTo(-0.045, 0);
  antennaBladeShape.lineTo(0.045, 0);
  antennaBladeShape.quadraticCurveTo(0.055, 0.7, 0.04, 1.54);
  antennaBladeShape.lineTo(-0.04, 1.54);
  antennaBladeShape.quadraticCurveTo(-0.055, 0.7, -0.045, 0);

  const antennaBladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(antennaBladeShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 3,
      curveSegments: 10,
    }),
  );
  // Center along Z so the flat paddle faces side-to-side (matching Front & Side views!)
  antennaBladeGeo.translate(0, 0, -0.07);

  for (const side of [-1, 1]) {
    const antGroup = new THREE.Group();
    antGroup.name = side < 0 ? 'WiFi_Antenna_Left' : 'WiFi_Antenna_Right';
    antGroup.position.set(side * 0.74, 0.65, -0.82);
    root.add(antGroup);

    // Horizontal ribbed hinge mount connecting to the wall bracket side
    const hingeShaft = addMesh(
      antGroup,
      trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 18)),
      offWhiteTrimMat,
      `${antGroup.name}_HingeShaft`,
    );
    hingeShaft.rotation.z = Math.PI / 2;
    hingeShaft.position.set(-side * 0.11, 0.04, -0.1);

    // Knurled adjustment collar ring
    const knurlCollar = addMesh(
      antGroup,
      trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.07, 16)),
      whiteAbsMat,
      `${antGroup.name}_KnurlRing`,
    );
    knurlCollar.rotation.z = Math.PI / 2;
    knurlCollar.position.set(-side * 0.08, 0.04, -0.1);

    // Vertical tapered paddle antenna blade
    const blade = addMesh(antGroup, antennaBladeGeo, whiteAbsMat, `${antGroup.name}_PaddleBlade`);
    blade.position.set(0, -0.04, 0);
    // Subtle angled top cap chamfer
    blade.rotation.y = side * 0.04;

    // Pivot pin dot near bottom of blade
    const pin = addMesh(
      antGroup,
      trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.11, 10)),
      seamGrooveMat,
      `${antGroup.name}_PivotPin`,
      false,
    );
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.04, 0);
  }

  // ============================================================================
  // 5. LEFT & RIGHT SIDE OUTRIGGER ARMS, WHITE DRUMS & 360° SMALL BLACK LENS PODS
  // ============================================================================
  const leftPodOrigin = { x: -1.26, y: -0.34, z: -0.02 };
  const rightPodOrigin = { x: 1.26, y: -0.34, z: -0.02 };

  function buildSideCameraModule(side: -1 | 1): {
    panGroup: THREE.Group;
    tiltGroup: THREE.Group;
  } {
    const label = side < 0 ? 'Left' : 'Right';
    const moduleGroup = new THREE.Group();
    moduleGroup.name = `${label}_Side_Camera_Outrigger`;
    root.add(moduleGroup);

    // Primary front bridge arm bar
    const bridgeShape = createRoundedRectShape(0.46, 0.24, 0.045);
    const bridgeGeo = trackGeo(
      new THREE.ExtrudeGeometry(bridgeShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 2,
      }),
    );
    bridgeGeo.translate(side * 0.84, 0.16, -0.14);
    addMesh(moduleGroup, bridgeGeo, whiteAbsMat, `${label}_Bridge_Arm`);

    // Rear angled stabilizing strut (visible in Top View Y-fork geometry)
    const rearStrut = addMesh(
      moduleGroup,
      trackGeo(new THREE.BoxGeometry(0.44, 0.16, 0.12)),
      offWhiteTrimMat,
      `${label}_Rear_Y_Strut`,
    );
    rearStrut.position.set(side * 0.82, 0.22, -0.22);
    rearStrut.rotation.y = side * 0.22;

    // Underside reinforcing horizontal ribs (visible in Bottom View)
    for (const rz of [-0.07, 0.07]) {
      const rib = addMesh(
        moduleGroup,
        trackGeo(new THREE.BoxGeometry(0.38, 0.045, 0.032)),
        offWhiteTrimMat,
        `${label}_Under_Rib`,
      );
      rib.position.set(side * 0.82, 0.02, rz - 0.02);
    }
    createScrew(moduleGroup, side * 0.96, 0.02, -0.02, Math.PI, 0, 0, 0.9);

    // Cylindrical White Motor Drum Housing
    const drumProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -0.04),
      new THREE.Vector2(0.385, -0.04),
      new THREE.Vector2(0.39, 0.35),
      new THREE.Vector2(0.365, 0.395),
      new THREE.Vector2(0.28, 0.415),
      new THREE.Vector2(0.0, 0.415),
    ];
    const drumGeo = trackGeo(new THREE.LatheGeometry(drumProfile, 36));
    const drumMesh = addMesh(moduleGroup, drumGeo, whiteAbsMat, `${label}_Motor_Drum`);
    drumMesh.position.set(side * 1.26, 0.0, -0.02);

    // Recessed top circular seam ring & hinge tab (matching Top View)
    const drumTopSeam = addMesh(
      moduleGroup,
      trackGeo(new THREE.TorusGeometry(0.265, 0.008, 8, 32)),
      seamGrooveMat,
      `${label}_Drum_TopSeam`,
      false,
    );
    drumTopSeam.rotation.x = Math.PI / 2;
    drumTopSeam.position.set(side * 1.26, 0.416, -0.02);

    const hingeTab = addMesh(
      moduleGroup,
      trackGeo(new THREE.BoxGeometry(0.11, 0.025, 0.14)),
      offWhiteTrimMat,
      `${label}_Drum_TopHinge`,
      false,
    );
    hingeTab.position.set(side * 1.02, 0.412, -0.02);

    // --- 360-DEGREE ROTATING BLACK CAMERA POD (Pan Group) ---
    const panGroup = new THREE.Group();
    panGroup.name = `${label}_Small_Lens_360_Pan`;
    panGroup.position.set(side * 1.26, -0.04, -0.02);
    moduleGroup.add(panGroup);

    // Black swivel base disc under the white drum
    const swivelCollar = addMesh(
      panGroup,
      trackGeo(new THREE.CylinderGeometry(0.36, 0.34, 0.08, 32)),
      blackMatteMat,
      `${label}_Swivel_Collar`,
    );
    swivelCollar.position.y = -0.04;

    // Black U-Shaped Gimbal Yoke arms descending on left & right of the small pod
    for (const armSide of [-1, 1]) {
      const yokeArmShape = new THREE.Shape();
      yokeArmShape.moveTo(-0.12, 0);
      yokeArmShape.lineTo(0.12, 0);
      yokeArmShape.lineTo(0.1, -0.34);
      yokeArmShape.absarc(0, -0.34, 0.1, 0, Math.PI, true);
      yokeArmShape.closePath();

      const yokeArmGeo = trackGeo(
        new THREE.ExtrudeGeometry(yokeArmShape, {
          depth: 0.055,
          bevelEnabled: true,
          bevelThickness: 0.012,
          bevelSize: 0.01,
          bevelSegments: 2,
          curveSegments: 14,
        }),
      );
      yokeArmGeo.rotateY(Math.PI / 2);
      const yokeArm = addMesh(panGroup, yokeArmGeo, blackSatinMat, `${label}_YokeArm_${armSide > 0 ? 'R' : 'L'}`);
      yokeArm.position.set(armSide * 0.285 - (armSide > 0 ? 0.03 : 0.025), -0.04, 0);

      // Circular side pivot cap (clearly seen in Side Views!)
      const pivotCap = addMesh(
        panGroup,
        trackGeo(new THREE.CylinderGeometry(0.105, 0.115, 0.04, 24)),
        blackMatteMat,
        `${label}_PivotCap`,
      );
      pivotCap.rotation.z = Math.PI / 2;
      pivotCap.position.set(armSide * 0.325, -0.31, 0);

      // Tiny recessed screws on side pivot bracket
      createScrew(panGroup, armSide * 0.34, -0.22, -0.075, 0, 0, -armSide * Math.PI / 2, 0.72);
      createScrew(panGroup, armSide * 0.34, -0.4, -0.075, 0, 0, -armSide * Math.PI / 2, 0.72);
    }

    // --- TILT PIVOT GROUP (Black Small Camera Pod Head) ---
    const tiltGroup = new THREE.Group();
    tiltGroup.name = `${label}_Small_Lens_Tilt`;
    tiltGroup.position.set(0, -0.3, 0);
    panGroup.add(tiltGroup);

    // Front rounded-square matte black housing shell
    const podFrontShape = createRoundedRectShape(0.47, 0.47, 0.11);
    const podFrontGeo = trackGeo(
      new THREE.ExtrudeGeometry(podFrontShape, {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.03,
        bevelSegments: 3,
        curveSegments: 14,
      }),
    );
    podFrontGeo.translate(0, 0, -0.02);
    addMesh(tiltGroup, podFrontGeo, blackMatteMat, `${label}_Pod_FrontHousing`);

    // Smooth hemispherical black rear dome shell (visible in Back & Bottom Views)
    const podRearGeo = trackGeo(new THREE.SphereGeometry(0.258, 28, 20));
    const podRear = addMesh(tiltGroup, podRearGeo, blackMatteMat, `${label}_Pod_RearDome`);
    podRear.scale.set(0.98, 0.98, 0.92);
    podRear.position.set(0, -0.01, -0.04);

    // 4 silver rear corner screws (matching Back & Bottom Views!)
    for (const sx of [-0.15, 0.15]) {
      for (const sy of [-0.14, 0.14]) {
        createScrew(tiltGroup, sx, sy, -0.215, -Math.PI / 2, 0, 0, 0.8);
      }
    }

    // Glossy recessed front optical faceplate
    const podVisorShape = createRoundedRectShape(0.41, 0.41, 0.08);
    const podVisorGeo = trackGeo(
      new THREE.ExtrudeGeometry(podVisorShape, {
        depth: 0.02,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
    );
    podVisorGeo.translate(0, 0, 0.225);
    addMesh(tiltGroup, podVisorGeo, glossyVisorMat, `${label}_Pod_Visor`);

    // Multi-element optical camera lens centered slightly above midline
    const lensAnchor = new THREE.Group();
    lensAnchor.position.set(0, 0.035, 0);
    tiltGroup.add(lensAnchor);
    createOpticalLensAssembly(lensAnchor, 0.118, 0.242, `${label}_Small_Optical_Lens`);

    // 3 Horizontal Dual-Light / Infrared LEDs below the small black lens (matching Front View!)
    for (const lx of [-0.105, 0, 0.105]) {
      createLedUnit(tiltGroup, lx, -0.14, 0.244, 0.78);
    }

    return { panGroup, tiltGroup };
  }

  const leftSideRig = buildSideCameraModule(-1);
  const rightSideRig = buildSideCameraModule(1);

  // ============================================================================
  // 6. CENTRAL LOWER BLACK PTZ DOME ASSEMBLY (360° Pan + Vertical Tilt + 6 LEDs)
  // ============================================================================
  const centerOrigin = { x: 0, y: -0.68, z: 0 };

  // Matte black upper transition neck under central white body (bottom-to-top winding for outward normals)
  const neckProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.58, -0.14),
    new THREE.Vector2(0.625, -0.07),
    new THREE.Vector2(0.665, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const neckMesh = addMesh(
    root,
    trackGeo(new THREE.LatheGeometry(neckProfile, 44)),
    blackMatteMat,
    'Center_PTZ_Neck_Collar',
  );
  neckMesh.position.y = -0.15;

  // --- CENTER PTZ 360° PAN GROUP ---
  const centerPan = new THREE.Group();
  centerPan.name = 'Center_PTZ_Dome_360_Pan';
  centerPan.position.set(0, -0.27, 0);
  root.add(centerPan);

  // Upper rotating cap of the PTZ yoke
  const ptzYokeCrown = addMesh(
    centerPan,
    trackGeo(new THREE.CylinderGeometry(0.58, 0.59, 0.18, 40)),
    blackMatteMat,
    'Center_PTZ_Yoke_Crown',
  );
  ptzYokeCrown.position.y = -0.07;

  // Sculpted curved U-yoke cheeks wrapping tightly around both sides of the central black dome
  for (const side of [-1, 1]) {
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(-0.29, 0.06);
    cheekShape.lineTo(0.29, 0.06);
    cheekShape.quadraticCurveTo(0.31, -0.28, 0.2, -0.5);
    cheekShape.quadraticCurveTo(0.0, -0.64, -0.2, -0.5);
    cheekShape.quadraticCurveTo(-0.31, -0.28, -0.29, 0.06);

    const cheekGeo = trackGeo(
      new THREE.ExtrudeGeometry(cheekShape, {
        depth: 0.085,
        bevelEnabled: true,
        bevelThickness: 0.032,
        bevelSize: 0.024,
        bevelSegments: 4,
        curveSegments: 16,
      }),
    );
    cheekGeo.rotateY(Math.PI / 2);
    const cheek = addMesh(centerPan, cheekGeo, blackMatteMat, `Center_PTZ_Cheek_${side > 0 ? 'R' : 'L'}`);
    cheek.position.set(side * 0.47 - 0.042, -0.08, 0);
    cheek.rotation.z = side * 0.06;
  }

  // --- CENTER PTZ TILT GROUP (Main Black Spherical Ball) ---
  const centerTilt = new THREE.Group();
  centerTilt.name = 'Center_PTZ_Dome_Tilt';
  centerTilt.position.set(0, -0.44, 0);
  centerPan.add(centerTilt);

  // Main black PTZ ball shell
  const ballGeo = trackGeo(new THREE.SphereGeometry(0.495, 44, 32));
  const ballMesh = addMesh(centerTilt, ballGeo, blackMatteMat, 'Center_PTZ_Ball_Shell');
  ballMesh.scale.set(0.98, 1.03, 0.98);

  // Front sculpted rounded bezel housing on the PTZ ball
  const frontBezelShape = createRoundedRectShape(0.68, 0.68, 0.22);
  const frontBezelGeo = trackGeo(
    new THREE.ExtrudeGeometry(frontBezelShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.045,
      bevelSegments: 4,
      curveSegments: 18,
    }),
  );
  frontBezelGeo.translate(0, -0.02, 0.24);
  addMesh(centerTilt, frontBezelGeo, blackSatinMat, 'Center_PTZ_Front_Bezel');

  // Glossy curved-corner black faceplate
  const ptzVisorShape = createRoundedRectShape(0.61, 0.61, 0.19);
  const ptzVisorGeo = trackGeo(
    new THREE.ExtrudeGeometry(ptzVisorShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 16,
    }),
  );
  ptzVisorGeo.translate(0, -0.02, 0.51);
  addMesh(centerTilt, ptzVisorGeo, glossyVisorMat, 'Center_PTZ_Glossy_Visor');

  // Primary Large Optical Camera Lens
  const mainLensAnchor = new THREE.Group();
  mainLensAnchor.position.set(0, -0.06, 0);
  centerTilt.add(mainLensAnchor);
  createOpticalLensAssembly(mainLensAnchor, 0.145, 0.532, 'Center_PTZ_Main_Lens');

  // 6 Curved Dual-Light / Infrared LEDs (3 left arc, 3 right arc, matching Front View!)
  const ptzLedCoords: [number, number][] = [
    [-0.225, 0.08],
    [-0.24, -0.045],
    [-0.195, -0.17],
    [0.225, 0.08],
    [0.24, -0.045],
    [0.195, -0.17],
  ];
  for (const [lx, ly] of ptzLedCoords) {
    createLedUnit(centerTilt, lx, ly, 0.534, 0.95);
  }

  // Tiny microphone pinhole at lower right of visor
  const micHole = addMesh(
    centerTilt,
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 10)),
    cavityDarkMat,
    'Front_Mic_Pinhole',
    false,
  );
  micHole.rotation.x = Math.PI / 2;
  micHole.position.set(0.11, -0.25, 0.532);

  // Bottom chin cooling vent louver slits (matching Front, Back, Bottom Views!)
  for (let i = -4; i <= 4; i++) {
    const slat = addMesh(
      centerTilt,
      trackGeo(new THREE.BoxGeometry(0.018, 0.075, 0.05)),
      cavityDarkMat,
      `Chin_Vent_Slat_${i + 5}`,
      false,
    );
    const angle = i * 0.11;
    slat.position.set(Math.sin(angle) * 0.34, -0.455, Math.cos(angle) * 0.24 + 0.1);
    slat.rotation.y = angle;
    slat.rotation.x = 0.65;
  }

  // Rear Concentric Speaker Grille Disc (matching Back View!)
  const speakerCapGeo = trackGeo(
    new THREE.SphereGeometry(0.492, 32, 24, Math.PI * 0.28, Math.PI * 0.44, Math.PI * 0.28, Math.PI * 0.44),
  );
  const speakerMesh = addMesh(centerTilt, speakerCapGeo, speakerGrilleMat, 'Rear_Speaker_Grille_Mesh', false);
  speakerMesh.rotation.y = Math.PI;
  speakerMesh.scale.set(0.985, 1.035, 0.99);

  // 4 recessed rear screws around the speaker dome (matching Back View)
  for (const sx of [-0.27, 0.27]) {
    for (const sy of [-0.24, 0.24]) {
      createScrew(centerTilt, sx, sy, -0.355, -Math.PI / 2, 0, 0, 0.95);
    }
  }

  // Bottom circular microSD / reset waterproof cover hatch (matching Bottom View!)
  const sdCoverGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.17, 0.03, 28));
  const sdCover = addMesh(centerTilt, sdCoverGeo, blackSatinMat, 'Bottom_MicroSD_Cover', false);
  sdCover.position.set(0, -0.502, -0.05);

  const sdRing = addMesh(
    centerTilt,
    trackGeo(new THREE.TorusGeometry(0.11, 0.008, 8, 24)),
    seamGrooveMat,
    'Bottom_MicroSD_Ring',
    false,
  );
  sdRing.rotation.x = Math.PI / 2;
  sdRing.position.set(0, -0.517, -0.05);

  // ============================================================================
  // 7. SCENE-ONLY VOLUMETRIC IR CONES & NIGHT LIGHTS (fxGroup - excluded from GLB)
  // ============================================================================
  const irConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      name: 'IR_Beam_Cone_FX',
      color: 0xe11d48,
      alphaMap: softConeAlphaTex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  function createIrBeamCone(length: number, tipRadius: number, baseRadius: number): THREE.Mesh {
    const geo = trackGeo(new THREE.CylinderGeometry(tipRadius, baseRadius, length, 24, 1, true));
    // Shift so narrow tip sits at origin (0,0,0) and widens along +Z
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, length / 2);
    const mesh = new THREE.Mesh(geo, irConeMat);
    mesh.visible = false;
    mesh.renderOrder = 5;
    return mesh;
  }

  const coneUpper = createIrBeamCone(1.85, 0.16, 0.64);
  const coneLeft = createIrBeamCone(1.65, 0.13, 0.52);
  const coneRight = createIrBeamCone(1.65, 0.13, 0.52);
  const coneCenter = createIrBeamCone(2.05, 0.18, 0.72);

  fxGroup.add(coneUpper, coneLeft, coneRight, coneCenter);

  // Local crimson IR spill point lights for authentic night illumination on black bezels
  const irGlowLightFront = new THREE.PointLight(0xff0a24, 0, 2.8, 2);
  irGlowLightFront.position.set(0, -0.22, 1.05);
  fxGroup.add(irGlowLightFront);

  const irGlowLightLeft = new THREE.PointLight(0xff0a24, 0, 2.0, 2);
  irGlowLightLeft.position.set(-1.26, -0.34, 0.58);
  fxGroup.add(irGlowLightLeft);

  const irGlowLightRight = new THREE.PointLight(0xff0a24, 0, 2.0, 2);
  irGlowLightRight.position.set(1.26, -0.34, 0.58);
  fxGroup.add(irGlowLightRight);

  // Reusable scratch objects (zero GC in loop)
  const _worldPos = new THREE.Vector3();
  const _worldQuat = new THREE.Quaternion();
  const _localOffset = new THREE.Vector3();

  let currentIsNight = false;
  let currentIrStrength = 0.85;
  let currentShowCones = true;
  let currentAlertActive = false;

  const updateIrVisuals = () => {
    const activeGlow = currentIsNight ? currentIrStrength : 0;

    if (currentIsNight) {
      // Deep saturated 850nm ruby-crimson glow that stays vivid red under ACES Filmic tone mapping
      irEmitterMat.color.setHex(0x990012);
      irEmitterMat.emissive.setHex(0xff001c);
      irEmitterMat.emissiveIntensity = 0.95 + activeGlow * 1.45;
      reflectorCupMat.color.setHex(0x881326);
      reflectorCupMat.emissive.setHex(0x990018);
      reflectorCupMat.emissiveIntensity = 0.45 + activeGlow * 0.95;
    } else {
      irEmitterMat.color.setHex(0xe3cf6b);
      irEmitterMat.emissive.setHex(0x000000);
      irEmitterMat.emissiveIntensity = 0;
      reflectorCupMat.color.setHex(0xe2e8f0);
      reflectorCupMat.emissive.setHex(0x000000);
      reflectorCupMat.emissiveIntensity = 0;
    }

    // Status LED reflects Night IR / Motion Alert / Normal Standby
    if (currentAlertActive) {
      statusLedMat.color.setHex(0xf59e0b);
      statusLedMat.emissive.setHex(0xf97316);
      statusLedMat.emissiveIntensity = 2.0;
    } else if (currentIsNight) {
      statusLedMat.color.setHex(0xff0a24);
      statusLedMat.emissive.setHex(0xff0018);
      statusLedMat.emissiveIntensity = 1.6;
    } else {
      statusLedMat.color.setHex(0x38bdf8);
      statusLedMat.emissive.setHex(0x0284c7);
      statusLedMat.emissiveIntensity = 0.9;
    }

    // Volumetric cones visible when Night IR is active OR Motion Alert is active
    const coneVisible = (currentIsNight && currentShowCones && activeGlow > 0.05) || currentAlertActive;
    coneUpper.visible = coneVisible;
    coneLeft.visible = coneVisible;
    coneRight.visible = coneVisible;
    coneCenter.visible = coneVisible;

    if (currentAlertActive) {
      irConeMat.color.setHex(0xf59e0b);
      irConeMat.opacity = currentIsNight ? 0.28 : 0.22;
    } else {
      irConeMat.color.setHex(0xff102c);
      irConeMat.opacity = activeGlow * 0.26;
    }

    irGlowLightFront.intensity = activeGlow * 2.2;
    irGlowLightLeft.intensity = activeGlow * 1.3;
    irGlowLightRight.intensity = activeGlow * 1.3;
  };

  const syncFxTransforms = () => {
    root.updateMatrixWorld(true);

    const alignCone = (cone: THREE.Mesh, sourceObj: THREE.Object3D, zForward: number) => {
      sourceObj.getWorldQuaternion(_worldQuat);
      _localOffset.set(0, 0, zForward).applyQuaternion(_worldQuat);
      sourceObj.getWorldPosition(_worldPos).add(_localOffset);
      cone.position.copy(_worldPos);
      cone.quaternion.copy(_worldQuat);
    };

    alignCone(coneUpper, upperCamGroup, 0.2);
    alignCone(coneLeft, leftSideRig.tiltGroup, 0.25);
    alignCone(coneRight, rightSideRig.tiltGroup, 0.25);
    alignCone(coneCenter, centerTilt, 0.54);
  };

  const housingMaterials = [
    whiteAbsMat,
    offWhiteTrimMat,
    blackMatteMat,
    blackSatinMat,
  ];

  return {
    root,
    fxGroup,
    leftPodPan: leftSideRig.panGroup,
    leftPodTilt: leftSideRig.tiltGroup,
    rightPodPan: rightSideRig.panGroup,
    rightPodTilt: rightSideRig.tiltGroup,
    centerPan,
    centerTilt,
    pivotOrigins: {
      left: leftPodOrigin,
      right: rightPodOrigin,
      center: centerOrigin,
    },
    setNightMode: (isNight, irStrength, showCones) => {
      currentIsNight = isNight;
      currentIrStrength = irStrength;
      currentShowCones = showCones;
      updateIrVisuals();
    },
    setMotionAlertState: (active) => {
      currentAlertActive = active;
      updateIrVisuals();
    },
    syncFxTransforms,
    setWireframe: (enabled) => {
      for (const m of housingMaterials) {
        m.wireframe = enabled;
      }
    },
    dispose: () => {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      for (const t of disposableTexs) t.dispose();
    },
  };
}
