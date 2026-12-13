import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCctvModel, CctvModelRig } from '../three/cctvModel';
import { exportCctvToGlb, GlbExportResult, inspectModelStats } from '../three/exportGlb';
import { createContactShadowTexture } from '../three/textures';
import {
  CAMERA_PRESET_POSITIONS,
  CameraViewPreset,
  computeTrackingAngles,
  isPointInDetectionZone,
  LensAngles,
  LensZone,
  normalizePan360,
  selectPrimaryTrackingZone,
  shortestAngleDeltaRad,
} from '../utils/cctvLogic';

export interface CctvViewportProps {
  lensAngles: LensAngles;
  autoPatrol: boolean;
  isNightMode: boolean;
  irStrength: number;
  showIrCones: boolean;
  motionArmed: boolean;
  autoTrack: boolean;
  wireframe: boolean;
  cameraPreset: CameraViewPreset;
  presetTriggerId: number;
  onLiveAnglesChange?: (angles: LensAngles) => void;
  onMotionDetected: (payload: {
    zone: LensZone;
    panAngle: number;
    tiltAngle: number;
  }) => void;
  onMotionSimChange?: (running: boolean) => void;
  onModelReady?: (stats: { meshCount: number; triangleCount: number }) => void;
}

export interface CctvViewportHandle {
  exportGlb: () => Promise<GlbExportResult>;
  triggerMotionSimulation: () => void;
}

const DEG2RAD = Math.PI / 180;

export const CctvViewport = forwardRef<CctvViewportHandle, CctvViewportProps>(
  function CctvViewport(props, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglError, setWebglError] = useState<string | null>(null);

    // Keep latest props in a mutable ref so WebGL mounts once and never resets on React state changes
    const propsRef = useRef(props);
    propsRef.current = props;

    const rigRef = useRef<CctvModelRig | null>(null);
    const requestRenderRef = useRef<() => void>(() => {});
    const triggerMotionFnRef = useRef<() => void>(() => {});
    const applyCameraPresetRef = useRef<(preset: CameraViewPreset) => void>(() => {});

    useImperativeHandle(ref, () => ({
      exportGlb: async () => {
        if (!rigRef.current) {
          throw new Error('Model 3D belum siap diekspor.');
        }
        return exportCctvToGlb(rigRef.current.root, 'cctv-v380-triple-lens-360.glb');
      },
      triggerMotionSimulation: () => {
        triggerMotionFnRef.current();
      },
    }));

    // Mount WebGLRenderer & Three.js scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Software WebGL guard via GPU renderer string
      const isSoftwareGl = (() => {
        try {
          const probe = document.createElement('canvas').getContext('webgl2');
          if (!probe) return true;
          const ext = probe.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
          const gpu = String(probe.getParameter(param));
          probe.getExtension('WEBGL_lose_context')?.loseContext();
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
          preserveDrawingBuffer: false,
        });
      } catch {
        setWebglError('WebGL tidak tersedia pada peramban ini.');
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('Konteks grafis 3D terputus. Muat ulang halaman untuk memulihkan.');
      };
      const handleContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Scene & Studio Environment Map (RoomEnvironment on all devices)
      const scene = new THREE.Scene();
      const dayBgColor = new THREE.Color(0xeef1f5);
      const nightBgColor = new THREE.Color(0x090d16);
      scene.background = dayBgColor.clone();
      const sceneFog = new THREE.Fog(0xeef1f5, 9, 24);
      scene.fog = sceneFog;

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmremGenerator.dispose();

      // Camera & OrbitControls
      const camera = new THREE.PerspectiveCamera(
        38,
        (container.clientWidth || 1280) / (container.clientHeight || 720),
        0.1,
        60,
      );
      const initialPreset = CAMERA_PRESET_POSITIONS[propsRef.current.cameraPreset];
      camera.position.set(...initialPreset.pos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(...initialPreset.target);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 2.1;
      controls.maxDistance = 12.0;
      controls.maxPolarAngle = Math.PI * 0.96;
      controls.update();

      // Three-Point Warm/Cool Studio Lighting Rig
      const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.05);
      keyLight.position.set(4.5, 6.2, 5.4);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      const d = 3.4;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x94a3b8, 1.05);
      scene.add(hemiLight);

      const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.15);
      rimLight.position.set(-4.2, 3.2, -5.0);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xf1f5f9, 0.55);
      fillLight.position.set(-3.8, -1.2, 3.5);
      scene.add(fillLight);

      // Build Ultra-Detailed Triple-Lens CCTV Model
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const rig = buildCctvModel(maxAniso, isSoftwareGl);
      rigRef.current = rig;
      scene.add(rig.root);
      scene.add(rig.fxGroup);

      // Report mesh & triangle telemetry to parent
      propsRef.current.onModelReady?.(inspectModelStats(rig.root));

      // Grounding Contact Shadow & Subtle Studio Floor Grid
      const contactTex = createContactShadowTexture();
      const shadowDiscGeo = new THREE.PlaneGeometry(4.4, 4.4);
      const shadowDiscMat = new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(0, -1.62, -0.15);
      scene.add(shadowDisc);

      // Subtle architectural detection perimeter arc on the studio floor
      const floorRingGeo = new THREE.RingGeometry(2.55, 2.6, 48, 1, -Math.PI * 0.38, Math.PI * 0.76);
      const floorRingMat = new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.rotation.z = Math.PI / 2;
      floorRing.position.set(0, -1.60, 0);
      scene.add(floorRing);

      // --- 3D Moving Target Silhouette for Motion Detection Simulation ---
      const intruderGroup = new THREE.Group();
      intruderGroup.visible = false;
      scene.add(intruderGroup);

      const intruderMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.72,
        roughness: 0.35,
        metalness: 0.1,
      });
      const intruderHeadGeo = new THREE.SphereGeometry(0.14, 18, 14);
      const intruderHead = new THREE.Mesh(intruderHeadGeo, intruderMat);
      intruderHead.position.y = 0.82;
      intruderGroup.add(intruderHead);

      const intruderBodyGeo = new THREE.CapsuleGeometry(0.18, 0.44, 8, 16);
      const intruderBody = new THREE.Mesh(intruderBodyGeo, intruderMat);
      intruderBody.position.y = 0.38;
      intruderGroup.add(intruderBody);

      // Tracking bounding wireframe box around the detected intruder
      const bboxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.56, 1.08, 0.46));
      const bboxMat = new THREE.LineBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.95,
      });
      const bboxWire = new THREE.LineSegments(bboxGeo, bboxMat);
      bboxWire.position.y = 0.52;
      intruderGroup.add(bboxWire);

      // Floor ripple ring beneath the intruder
      const rippleGeo = new THREE.RingGeometry(0.28, 0.36, 28);
      const rippleMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
      rippleMesh.rotation.x = -Math.PI / 2;
      rippleMesh.position.y = 0.02;
      intruderGroup.add(rippleMesh);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // --- Animation & Transition State ---
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      // Damped camera preset target
      let camTransitionActive = false;
      const camGoalPos = new THREE.Vector3(...initialPreset.pos);
      const camGoalTarget = new THREE.Vector3(...initialPreset.target);
      const _tmpColor = new THREE.Color();

      // Current physical angles (radians)
      let curLeftPan = propsRef.current.lensAngles.leftPan * DEG2RAD;
      let curLeftTilt = propsRef.current.lensAngles.leftTilt * DEG2RAD;
      let curRightPan = propsRef.current.lensAngles.rightPan * DEG2RAD;
      let curRightTilt = propsRef.current.lensAngles.rightTilt * DEG2RAD;
      let curCenterPan = propsRef.current.lensAngles.centerPan * DEG2RAD;
      let curCenterTilt = propsRef.current.lensAngles.centerTilt * DEG2RAD;

      // Motion simulation state
      let motionSimActive = false;
      let motionSimStartTime = 0;
      let motionSimDirection = 1;
      let motionAlertDispatchedForRun = false;
      let alertHighlightTimer = 0;

      // Night lighting blend (0 = day, 1 = night)
      let nightBlend = propsRef.current.isNightMode ? 1 : 0;

      // Patrol phase
      let patrolAngleDeg = 0;
      let lastLiveHudReport = 0;
      let lastFrameTime = performance.now();

      // Cancel camera preset transition immediately if user manually orbits
      const onControlsStart = () => {
        camTransitionActive = false;
      };
      const onControlsChange = () => {
        requestRender();
      };
      controls.addEventListener('start', onControlsStart);
      controls.addEventListener('change', onControlsChange);

      applyCameraPresetRef.current = (preset: CameraViewPreset) => {
        const cfg = CAMERA_PRESET_POSITIONS[preset];
        camGoalPos.set(...cfg.pos);
        camGoalTarget.set(...cfg.target);
        camTransitionActive = true;
        requestRender();
      };

      triggerMotionFnRef.current = () => {
        motionSimActive = true;
        motionSimStartTime = performance.now();
        motionSimDirection = motionSimDirection === 1 ? -1 : 1;
        motionAlertDispatchedForRun = false;
        intruderGroup.visible = true;
        propsRef.current.onMotionSimChange?.(true);
        requestRender();
      };

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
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

      function stepScene(now: number): boolean {
        const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
        lastFrameTime = now;

        const p = propsRef.current;
        let needsMoreFrames = false;

        // 1. Smooth Day / Night lighting & background interpolation
        const targetNight = p.isNightMode ? 1 : 0;
        if (Math.abs(nightBlend - targetNight) > 0.01) {
          nightBlend = isSoftwareGl
            ? targetNight
            : THREE.MathUtils.damp(nightBlend, targetNight, 7.5, dt);
          if (Math.abs(nightBlend - targetNight) > 0.01) needsMoreFrames = true;
        } else {
          nightBlend = targetNight;
        }

        _tmpColor.copy(dayBgColor).lerp(nightBgColor, nightBlend);
        (scene.background as THREE.Color).copy(_tmpColor);
        sceneFog.color.copy(_tmpColor);
        scene.environmentIntensity = THREE.MathUtils.lerp(1.0, 0.22, nightBlend);

        keyLight.intensity = THREE.MathUtils.lerp(2.05, 0.28, nightBlend);
        keyLight.color.setHex(nightBlend > 0.5 ? 0x60a5fa : 0xfff7ed);
        hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.24, nightBlend);
        hemiLight.color.setHex(nightBlend > 0.5 ? 0x1e3a8a : 0xdbeafe);
        hemiLight.groundColor.setHex(nightBlend > 0.5 ? 0x050811 : 0x94a3b8);
        rimLight.intensity = THREE.MathUtils.lerp(1.15, 0.45, nightBlend);
        fillLight.intensity = THREE.MathUtils.lerp(0.55, 0.14, nightBlend);
        shadowDiscMat.opacity = THREE.MathUtils.lerp(0.46, 0.18, nightBlend);
        floorRingMat.color.setHex(alertHighlightTimer > 0 ? 0xf97316 : p.isNightMode ? 0xff2238 : 0x0284c7);
        floorRingMat.opacity = alertHighlightTimer > 0 ? 0.48 : p.isNightMode ? 0.32 : 0.16;

        rig.setNightMode(p.isNightMode, p.irStrength, p.showIrCones);
        rig.setWireframe(p.wireframe);

        // 2. Determine target lens angles (Manual vs Auto-Patrol 360° vs Live Motion Tracking)
        let goalLeftPanDeg = p.lensAngles.leftPan;
        let goalLeftTiltDeg = p.lensAngles.leftTilt;
        let goalRightPanDeg = p.lensAngles.rightPan;
        let goalRightTiltDeg = p.lensAngles.rightTilt;
        let goalCenterPanDeg = p.lensAngles.centerPan;
        let goalCenterTiltDeg = p.lensAngles.centerTilt;

        if (motionSimActive) {
          // Wall-clock driven sweep across front detection field over 3.8 seconds
          const t = Math.min((now - motionSimStartTime) / 3800, 1);
          const xStart = motionSimDirection === 1 ? -2.2 : 2.2;
          const xEnd = -xStart;
          const ix = THREE.MathUtils.lerp(xStart, xEnd, t);
          const iz = 2.45 + Math.sin(t * Math.PI) * 0.38;
          const iy = -1.6;
          intruderGroup.position.set(ix, iy, iz);
          intruderGroup.visible = true;

          // Subtle ripple expansion
          const pulse = 1 + ((now * 0.0025) % 1) * 0.9;
          rippleMesh.scale.setScalar(pulse);
          rippleMat.opacity = Math.max(0.08, 0.78 * (1 - ((now * 0.0025) % 1)));

          const targetCenter = { x: ix, y: iy + 0.55, z: iz };
          const inZone = isPointInDetectionZone(targetCenter);

          if (inZone && p.motionArmed) {
            alertHighlightTimer = 1.6;
            const zone = selectPrimaryTrackingZone(ix);
            const leftAim = computeTrackingAngles(rig.pivotOrigins.left, targetCenter);
            const rightAim = computeTrackingAngles(rig.pivotOrigins.right, targetCenter);
            const centerAim = computeTrackingAngles(rig.pivotOrigins.center, targetCenter);

            if (p.autoTrack) {
              goalLeftPanDeg = leftAim.panDeg;
              goalLeftTiltDeg = leftAim.tiltDeg;
              goalRightPanDeg = rightAim.panDeg;
              goalRightTiltDeg = rightAim.tiltDeg;
              goalCenterPanDeg = centerAim.panDeg;
              goalCenterTiltDeg = centerAim.tiltDeg;
            }

            if (!motionAlertDispatchedForRun && t >= 0.06) {
              motionAlertDispatchedForRun = true;
              const primaryAim =
                zone === 'Lensa Kiri'
                  ? leftAim
                  : zone === 'Lensa Kanan'
                    ? rightAim
                    : centerAim;
              p.onMotionDetected({
                zone,
                panAngle: primaryAim.panDeg,
                tiltAngle: primaryAim.tiltDeg,
              });
            }
          }

          if (t >= 1) {
            motionSimActive = false;
            intruderGroup.visible = false;
            p.onMotionSimChange?.(false);
          } else {
            needsMoreFrames = true;
          }
        } else if (p.autoPatrol) {
          // Continuous smooth 360-degree sweep of the small black lenses & main PTZ dome
          patrolAngleDeg = normalizePan360(patrolAngleDeg + dt * 58);
          goalLeftPanDeg = patrolAngleDeg;
          goalRightPanDeg = normalizePan360(360 - patrolAngleDeg);
          goalCenterPanDeg = normalizePan360(patrolAngleDeg * 0.65);
          goalLeftTiltDeg = 8 + Math.sin(patrolAngleDeg * DEG2RAD * 2) * 10;
          goalRightTiltDeg = 8 + Math.cos(patrolAngleDeg * DEG2RAD * 2) * 10;
          goalCenterTiltDeg = 10 + Math.sin(patrolAngleDeg * DEG2RAD) * 8;
          needsMoreFrames = true;
        }

        if (alertHighlightTimer > 0) {
          alertHighlightTimer = Math.max(0, alertHighlightTimer - dt);
          rig.setMotionAlertState(true);
          if (alertHighlightTimer > 0) needsMoreFrames = true;
        } else {
          rig.setMotionAlertState(false);
        }

        // 3. Smooth damped 360-degree gimbal kinematics
        const dampK = 9.0;
        const factor = 1 - Math.exp(-dampK * dt);

        const stepAngle = (cur: number, goalDeg: number, wrap: boolean): number => {
          const goalRad = goalDeg * DEG2RAD;
          const diff = wrap ? shortestAngleDeltaRad(cur, goalRad) : goalRad - cur;
          if (Math.abs(diff) > 0.0025) {
            needsMoreFrames = true;
            return cur + diff * factor;
          }
          return goalRad;
        };

        curLeftPan = stepAngle(curLeftPan, goalLeftPanDeg, true);
        curLeftTilt = stepAngle(curLeftTilt, goalLeftTiltDeg, false);
        curRightPan = stepAngle(curRightPan, goalRightPanDeg, true);
        curRightTilt = stepAngle(curRightTilt, goalRightTiltDeg, false);
        curCenterPan = stepAngle(curCenterPan, goalCenterPanDeg, true);
        curCenterTilt = stepAngle(curCenterTilt, goalCenterTiltDeg, false);

        rig.leftPodPan.rotation.y = curLeftPan;
        rig.leftPodTilt.rotation.x = curLeftTilt;
        rig.rightPodPan.rotation.y = curRightPan;
        rig.rightPodTilt.rotation.x = curRightTilt;
        rig.centerPan.rotation.y = curCenterPan;
        rig.centerTilt.rotation.x = curCenterTilt;

        rig.syncFxTransforms();

        // Throttle React live HUD angle sync to <= 8Hz during auto-patrol / tracking
        if ((p.autoPatrol || motionSimActive) && now - lastLiveHudReport > 140) {
          lastLiveHudReport = now;
          p.onLiveAnglesChange?.({
            leftPan: Math.round(normalizePan360(curLeftPan / DEG2RAD)),
            leftTilt: Math.round(curLeftTilt / DEG2RAD),
            rightPan: Math.round(normalizePan360(curRightPan / DEG2RAD)),
            rightTilt: Math.round(curRightTilt / DEG2RAD),
            centerPan: Math.round(normalizePan360(curCenterPan / DEG2RAD)),
            centerTilt: Math.round(curCenterTilt / DEG2RAD),
          });
        }

        // 4. Damped camera preset transitions
        if (camTransitionActive) {
          const camFactor = 1 - Math.exp(-7.5 * dt);
          camera.position.lerp(camGoalPos, camFactor);
          controls.target.lerp(camGoalTarget, camFactor);
          if (
            camera.position.distanceTo(camGoalPos) < 0.015 &&
            controls.target.distanceTo(camGoalTarget) < 0.015
          ) {
            camera.position.copy(camGoalPos);
            controls.target.copy(camGoalTarget);
            camTransitionActive = false;
          } else {
            needsMoreFrames = true;
          }
        }

        if (controls.enableDamping) {
          controls.update();
        } else {
          controls.update();
        }

        return needsMoreFrames;
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const keepGoing = stepScene(now);
          renderer.render(scene, camera);

          const finishFrame = () => {
            if (disposed) return;
            renderBusy = false;
            if (renderDirty || keepGoing) {
              requestRender();
            }
          };

          if (isSoftwareGl) {
            afterDraw(finishFrame);
          } else {
            finishFrame();
          }
        });
      }

      requestRenderRef.current = requestRender;

      // Resize observer
      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = container.clientWidth || 1280;
        const h = container.clientHeight || 720;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      // Initial render
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlsStart);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        rig.dispose();
        rigRef.current = null;
        contactTex.dispose();
        shadowDiscGeo.dispose();
        shadowDiscMat.dispose();
        floorRingGeo.dispose();
        floorRingMat.dispose();
        intruderHeadGeo.dispose();
        intruderBodyGeo.dispose();
        intruderMat.dispose();
        bboxGeo.dispose();
        bboxMat.dispose();
        rippleGeo.dispose();
        rippleMat.dispose();
        envRT.dispose();
        renderer.dispose();
      };
    }, []);

    // Trigger on-demand renders whenever props update
    useEffect(() => {
      requestRenderRef.current();
    }, [
      props.lensAngles,
      props.autoPatrol,
      props.isNightMode,
      props.irStrength,
      props.showIrCones,
      props.motionArmed,
      props.autoTrack,
      props.wireframe,
    ]);

    // Trigger damped camera transition when user picks a view preset
    useEffect(() => {
      if (props.presetTriggerId > 0) {
        applyCameraPresetRef.current(props.cameraPreset);
      }
    }, [props.cameraPreset, props.presetTriggerId]);

    if (webglError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-100 p-8 text-center dark:bg-slate-950">
          <div className="max-w-md space-y-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Pratinjau 3D Tidak Tersedia
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{webglError}</p>
          </div>
        </div>
      );
    }

    return (
      <div
        data-testid="cctv-3d-viewport"
        data-mode={props.isNightMode ? 'night' : 'day'}
        data-view={props.cameraPreset}
        data-left-pan={props.lensAngles.leftPan}
        data-right-pan={props.lensAngles.rightPan}
        data-center-pan={props.lensAngles.centerPan}
        className="relative h-full w-full select-none"
      >
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      </div>
    );
  },
);
