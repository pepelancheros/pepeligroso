import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import {
  BackSide,
  Color,
  DataTexture,
  MathUtils,
  NearestFilter,
  RedFormat,
  SRGBColorSpace,
  Vector3,
} from "three";
import worldMapUrl from "../../../assets/images/around-the-world/earth.webp";
import { slerpUnitVectors, vector3ToLatLon } from "../../../utilities/geo.js";
import {
  createFlightPath,
  easeInOut,
  getArcAltitude,
  getArcPoint,
  getFlownPointCount,
  getRoutePosition,
  writeLookahead,
} from "../flightPath.js";
import { Route, UpcomingRoute } from "../Route/Route.jsx";
import { Plane } from "../Plane/Plane.jsx";
import { DeskBooks, DeskStand, updateDesk } from "../DeskStand/DeskStand.jsx";
import {
  AXIAL_TILT,
  IDLE_SPIN_SPEED,
  INTRO_CONTENT_START,
  getDeskCamera,
  getDeskTransition,
  getSpaceIntensity,
} from "../DeskStand/deskIntro.js";
import { StaticRouteMap } from "../StaticRouteMap/StaticRouteMap.jsx";
import { StarField } from "../StarField/StarField.jsx";
import { usePrefersReducedMotion } from "../../../utilities/usePrefersReducedMotion.jsx";

// Scene colors come from the brand palette in src/assets/tailwind.css.
const LIGHT_COLOR = "#ffffff"; // white
const HALO_COLOR = new Color("#07004d"); // blue-500, reads as atmosphere on the beige stage
const HALO_COLOR_SPACE = new Color("#9fd3ea"); // space-halo, pale blue glow against space
const HALO_OPACITY = 0.35;
const HALO_OPACITY_DESK = 0.05;
const HALO_OPACITY_SPACE = 0.45;

// Star parallax: px the sky slides per radian the globe turns.
const STAR_DRIFT = 18;

const CAMERA_FOV = 35; // vertical field of view, in degrees

// How much of the stage's shorter side the globe's diameter fills at a stop.
const GLOBE_FILL = 0.72;

// Camera distance (in globe radii) at which the globe fills `fill` of the
// stage. fov is vertical, so on a portrait screen the width is the limit:
// the visible half-height shrinks by the aspect ratio.
function getFitDistance(fill, aspect) {
  const halfHeight = Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));
  return 1 / (fill * halfHeight * Math.min(1, aspect));
}

// Extra yaw (radians) at t = 0; the intro unwinds it, so the globe spins in.
const INTRO_SPIN = 2.4;

// Extra camera distance at mid-flight, per radian of leg: long flights pull
// back to show more of the arc, short hops barely move.
const FLIGHT_ZOOM_OUT = 0.11;

// Rotation that puts the point (lat, lon) in front of the camera, which
// looks down -Z from +Z. Euler order XYZ applies Y first, then X:
// - y = -π/2 - lon spins the point's meridian to face the camera,
// - x = lat then tilts it up or down to the equator line.
function getFacingRotation(lat, lon) {
  return {
    x: MathUtils.degToRad(lat),
    y: -Math.PI / 2 - MathUtils.degToRad(lon),
  };
}

const facing = new Vector3();

// Pose of the desk scene once the intro is over: stand gone, axis upright.
const NO_DESK = getDeskTransition(1);

// A pure function of t (plus the intro's idle spin), so scrolling back plays
// it in reverse. The point under the plane always faces the camera.
function getGlobePose({ phase, leg, s }, size, reduceMotion, idleSpin) {
  const aspect = size.width / size.height;
  slerpUnitVectors(leg.from, leg.to, s, facing);

  const { lat, lon } = vector3ToLatLon(facing);
  const rotation = getFacingRotation(lat, lon);
  const camera = { x: 0, y: 0, distance: getFitDistance(GLOBE_FILL, aspect) };

  if (phase.kind === "flight" && !reduceMotion) {
    // sin(π·progress): 0 at takeoff and landing, 1 at mid-flight.
    camera.distance *=
      1 + FLIGHT_ZOOM_OUT * leg.angle * Math.sin(Math.PI * phase.progress);
  }

  if (phase.kind !== "intro") return { rotation, camera, desk: NO_DESK };

  // Camera, spin and latitude tilt all blend with the same progress, so the
  // first stop arrives in front of the camera just as the move ends.
  const desk = getDeskTransition(phase.progress);
  const e = desk.approach;
  const start = getDeskCamera(aspect, size.height);
  camera.distance = MathUtils.lerp(start.distance, camera.distance, e);
  camera.x = start.x * (1 - e);
  camera.y = start.y * (1 - e);
  rotation.x *= e;
  // Reduced motion: no spin, the globe already shows the first stop's side.
  if (!reduceMotion) rotation.y -= (1 - e) * (INTRO_SPIN + idleSpin);

  return { rotation, camera, desk };
}

// Three brightness steps for MeshToonMaterial: each pixel's light amount
// (0 to 1) picks one of these, so shading falls in hard bands instead of a
// smooth gradient. NearestFilter keeps the bands from blending.
function useToonGradient() {
  const gradient = useMemo(() => {
    const texture = new DataTexture(
      new Uint8Array([110, 190, 255]),
      3,
      1,
      RedFormat
    );
    texture.minFilter = NearestFilter;
    texture.magFilter = NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
  }, []);

  useEffect(() => () => gradient.dispose(), [gradient]);
  return gradient;
}

// Soft atmosphere: a slightly bigger sphere drawn from the inside
// (BackSide), so only the ring around the globe's silhouette shows. The
// shader fades it from the globe's edge outward.
const haloShader = {
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    void main() {
      // Normal in camera space: z is how much it points at the camera.
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform float opacity;
    varying vec3 vNormal;
    void main() {
      // Back faces point away: z is about -0.5 next to the globe and 0 at
      // the halo's outer edge.
      float strength = smoothstep(0.0, 0.5, -vNormal.z);
      gl_FragColor = vec4(color, strength * opacity);
    }
  `,
};

// Plane heading, measured on screen two route points apart: the plane's own
// point and one this far ahead (radians of arc).
const HEADING_LOOKAHEAD = 0.04;
// How fast the heading catches up when the direction changes (on takeoff the
// new leg can point somewhere else). Higher = snappier.
const HEADING_DAMPING = 4;

// Bank (roll toward the inside of a turn), driven by how fast the heading is
// changing: radians of roll per radian/second of turn, capped.
const BANK_PER_TURN_RATE = 0.2;
const MAX_BANK = MathUtils.degToRad(35);
const BANK_DAMPING = 5;

const PLANE_BASE_SCALE = 0.85;
const PLANE_SCALE_PER_ALTITUDE = 4.5; // higher = closer to the camera = bigger
// The shadow drifts down-right as the plane climbs, as if lit from the
// upper left like the globe.
const SHADOW_OFFSET_X = 170; // px per unit of altitude
const SHADOW_OFFSET_Y = 240;
// CSS perspective for the bank, in px. Smaller = stronger foreshortening.
const PLANE_PERSPECTIVE = 240;

// A third of the flown route's density, so the dots read as dotted.
const UPCOMING_PATH_DENSITY = { pointsPerRadian: 45, minPointsPerLeg: 3 };
// Progress through the last stop over which it fades in.
const UPCOMING_FADE = [0.15, 0.6];
const UPCOMING_DOTS_OPACITY = 0.7;
const UPCOMING_RINGS_OPACITY = 0.8;

// "We're here" pulse. Runs on the clock, not on t, so it pulses while idle.
const PULSE_PERIOD = 1.8;
const PULSE_SCALE = 4.5;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
// Shortest signed difference between two angles, in (-π, π].
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const behind = new Vector3();
const ahead = new Vector3();

// Frame-rate independent easing: the share of the remaining distance to
// cover this frame. 1 - e^(-k·dt) moves the same amount per second at 30
// or 120 fps.
const damp = (damping, delta) => 1 - Math.exp(-damping * delta);

// Leg and position the plane's nose is measured on. Parked at a stop, it
// keeps facing the way it arrived and turns on takeoff, in the air.
function getHeadingSource({ phase, leg, s }, legs) {
  if (phase.kind === "stop" && phase.stopIndex > 0) {
    return { leg: legs[phase.stopIndex - 1], s: 1 };
  }
  return { leg, s };
}

// Direction of travel on screen, in radians clockwise from "up" (the same
// convention as CSS rotate). null if the two points land on the same pixel.
function getScreenHeading(leg, s, globe, camera, size) {
  const step = HEADING_LOOKAHEAD / leg.angle;
  // At the end of a leg there is nothing ahead: look behind instead.
  const [s1, s2] = s + step <= 1 ? [s, s + step] : [s - step, s];

  // Route points live in the globe's local space. matrixWorld carries them
  // to world space (applies the globe's rotation), then project() runs them
  // through the camera: view matrix, projection matrix and the divide by w.
  // The result is NDC: x and y from -1 to 1 across the canvas.
  getArcPoint(leg, s1, behind).applyMatrix4(globe.matrixWorld).project(camera);
  getArcPoint(leg, s2, ahead).applyMatrix4(globe.matrixWorld).project(camera);

  // NDC → pixels. NDC y points up and CSS y points down, hence the minus.
  const dx = ((ahead.x - behind.x) * size.width) / 2;
  const dy = (-(ahead.y - behind.y) * size.height) / 2;
  if (Math.hypot(dx, dy) < 0.3) return null;

  return Math.atan2(dx, -dy);
}

function GlobeScene({
  tRef,
  stops,
  upcomingStops,
  currentIndex,
  planeRef,
  shadowRef,
  booksRef,
  starsRef,
}) {
  const tiltRef = useRef(null);
  const globeRef = useRef(null);
  const deskRef = useRef(null);
  const standTiltRef = useRef(null);
  const deskMaterialsRef = useRef(null);
  // Radians the globe has turned on its own while resting at the intro.
  const idleSpinRef = useRef(0);
  const lookaheadRef = useRef(null);
  const flownRef = useRef(null);
  const markersRef = useRef([]);
  const pulseRef = useRef(null);
  const upcomingRef = useRef(null);
  const upcomingMaterialsRef = useRef(null);
  // Smoothed plane state, carried between frames. null = not placed yet.
  const motionRef = useRef({ heading: null, bank: 0, flying: false });
  const gl = useThree((state) => state.gl);

  const map = useTexture(worldMapUrl, (texture) => {
    // The webp holds sRGB colors; without this they render washed out.
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
  });
  const gradientMap = useToonGradient();

  const path = useMemo(() => createFlightPath(stops), [stops]);
  const upcomingPath = useMemo(
    () =>
      upcomingStops.length > 0
        ? createFlightPath(
            [stops[stops.length - 1], ...upcomingStops],
            UPCOMING_PATH_DENSITY
          )
        : null,
    [stops, upcomingStops]
  );
  // Before the first flight there is no flown leg: the plane sits at the start
  // of the first upcoming one.
  const legs = path.legs.length > 0 ? path.legs : upcomingPath.legs.slice(0, 1);
  const reduceMotion = usePrefersReducedMotion();
  // Scratch array for the per-dot alphas, reused every frame.
  const lookaheadAlphas = useRef(null);
  if (lookaheadAlphas.current?.length !== path.positions.length / 3) {
    lookaheadAlphas.current = new Float32Array(path.positions.length / 3);
  }

  const haloUniforms = useMemo(
    () => ({
      color: { value: HALO_COLOR.clone() },
      opacity: { value: HALO_OPACITY },
    }),
    []
  );

  // Runs before every rendered frame (~60 times a second). Reading t from a
  // ref and writing straight to the three objects skips React entirely: no
  // state, no re-render, just numbers on the mesh.
  useFrame(({ camera, size, clock }, delta) => {
    // When leaving the page, a last frame can run after React removed the DOM.
    if (!planeRef.current) return;

    const route = getRoutePosition(tRef.current, legs, stops.length);
    const { phase, leg, s } = route;
    const isIntro = phase.kind === "intro";
    if (isIntro && !reduceMotion) {
      idleSpinRef.current += IDLE_SPIN_SPEED * delta;
    }
    const { rotation, camera: cameraPose, desk } = getGlobePose(
      route,
      size,
      reduceMotion,
      idleSpinRef.current
    );
    // At the very top the idle spin applies in full, so dropping whole turns
    // doesn't show. Otherwise a long wait would make the intro unwind them all.
    if (desk.approach === 0) idleSpinRef.current %= Math.PI * 2;
    const motion = motionRef.current;
    const globe = globeRef.current;

    // Tilt group (parent) leans the axis; the globe turns inside it, so it
    // still spins around its own, tilted, poles.
    const tilt = AXIAL_TILT * (1 - desk.straighten);
    tiltRef.current.rotation.z = tilt;
    globe.rotation.set(rotation.x, rotation.y, 0);
    // Moving the camera without turning it keeps it looking straight down
    // -Z: the scene shifts on screen instead of tilting in perspective.
    camera.position.set(cameraPose.x, cameraPose.y, cameraPose.distance);
    // render() refreshes these matrices after this callback, but projecting
    // (the books, the plane's heading) needs this frame's values.
    camera.updateMatrixWorld();
    tiltRef.current.updateMatrixWorld();

    // On the beige desk the halo reads as a gray shadow: subtle there, full
    // strength once the camera has flown in, pale blue against space.
    const space = getSpaceIntensity(isIntro ? phase.progress : 1);
    haloUniforms.color.value.copy(HALO_COLOR).lerp(HALO_COLOR_SPACE, space);
    haloUniforms.opacity.value = MathUtils.lerp(
      MathUtils.lerp(HALO_OPACITY_DESK, HALO_OPACITY, desk.approach),
      HALO_OPACITY_SPACE,
      space
    );

    // A 2D canvas behind this one, drawn from the same loop. Sliding it
    // against the globe's turn makes the globe read as closer than the sky.
    starsRef.current?.draw({
      intensity: space,
      time: clock.elapsedTime,
      delta,
      drift: -rotation.y * STAR_DRIFT,
      reduceMotion,
    });
    updateDesk(
      {
        desk: deskRef.current,
        standTilt: standTiltRef.current,
        materials: deskMaterialsRef.current,
        books: booksRef.current,
      },
      { drop: desk.drop, tilt },
      reduceMotion,
      camera,
      size
    );

    // Reveal the flown route: the GPU draws only the first N red dots.
    flownRef.current.geometry.setDrawRange(0, getFlownPointCount(leg, s));

    // Fade the stretch ahead dot by dot. needsUpdate re-sends the buffer to
    // the GPU (a few KB, fine every frame).
    const colors = lookaheadRef.current.geometry.attributes.color;
    const alphas = lookaheadAlphas.current;
    const visibleStops = writeLookahead(route, alphas);
    for (let i = 0; i < alphas.length; i++) colors.setW(i, alphas[i]);
    colors.needsUpdate = true;
    markersRef.current.forEach((marker, i) => {
      // The current stop shows from the start: the trip flies toward it.
      marker.visible = i < visibleStops || i === currentIndex;
    });

    const pulse = pulseRef.current;
    if (pulse) {
      // 0 → 1 every period; under reduced motion it freezes halfway.
      const k = reduceMotion
        ? 0.5
        : (clock.elapsedTime % PULSE_PERIOD) / PULSE_PERIOD;
      pulse.scale.setScalar(1 + k * (PULSE_SCALE - 1));
      pulse.material.opacity = 0.9 * (1 - k);
    }

    // The route ahead appears once the plane is parked at the last stop.
    const upcomingMaterials = upcomingMaterialsRef.current;
    if (upcomingRef.current && upcomingMaterials) {
      const [from, to] = UPCOMING_FADE;
      const isLastStop =
        phase.kind === "stop" && phase.stopIndex === stops.length - 1;
      const fade = isLastStop
        ? easeInOut(clamp01((phase.progress - from) / (to - from)))
        : 0;
      upcomingRef.current.visible = fade > 0;
      upcomingMaterials.dots.opacity = fade * UPCOMING_DOTS_OPACITY;
      upcomingMaterials.rings.opacity = fade * UPCOMING_RINGS_OPACITY;
    }

    const nose = getHeadingSource(route, legs);
    const target = getScreenHeading(nose.leg, nose.s, globe, camera, size);
    let bankTarget = 0;
    if (target !== null) {
      if (reduceMotion || motion.heading === null) {
        motion.heading = target;
      } else {
        const turn =
          wrapAngle(target - motion.heading) * damp(HEADING_DAMPING, delta);
        motion.heading += turn;
        // Turn rate in rad/s; a right turn (clockwise) rolls right.
        if (delta > 0) {
          bankTarget = MathUtils.clamp(
            (turn / delta) * BANK_PER_TURN_RATE,
            -MAX_BANK,
            MAX_BANK
          );
        }
      }
    }
    motion.bank = reduceMotion
      ? 0
      : MathUtils.lerp(motion.bank, bankTarget, damp(BANK_DAMPING, delta));

    const altitude = getArcAltitude(leg, s);
    const scale = PLANE_BASE_SCALE + altitude * PLANE_SCALE_PER_ALTITUDE;
    // Fades in at the end of the intro, as the first stop settles under it:
    // earlier, it would hover over a random patch of ocean.
    const opacity = isIntro
      ? clamp01(
          (phase.progress - INTRO_CONTENT_START) / (1 - INTRO_CONTENT_START)
        )
      : 1;

    planeRef.current.style.opacity = opacity;
    const flying = phase.kind === "flight";
    if (flying !== motion.flying) {
      motion.flying = flying;
      planeRef.current.toggleAttribute("data-flying", flying);
    }
    // Read right to left: roll around the nose (rotateY, with perspective so
    // the lower wing shrinks), then size and heading.
    planeRef.current.style.transform = `rotate(${motion.heading ?? 0}rad) scale(${scale}) perspective(${PLANE_PERSPECTIVE}px) rotateY(${motion.bank}rad)`;
    shadowRef.current.style.opacity = opacity * 0.5;
    shadowRef.current.style.transform = `translate(${altitude * SHADOW_OFFSET_X}px, ${altitude * SHADOW_OFFSET_Y}px) scale(${scale * 0.9})`;
  });

  return (
    <>
      {/* Matches the prototype (three r128, no color management: ambient
          0.55 + directional 0.75). Here light is linear and divided by π, and
          the result is sRGB-encoded, so those values don't carry over ×π.
          This is the best fit measured side by side with earth.webp (mean
          error ~2/255). No ambient light: any extra brightens the dark bands. */}
      {/* Upper left and in front, fixed: the stop facing the camera is always lit. */}
      <directionalLight
        color={LIGHT_COLOR}
        intensity={5.55}
        position={[-3, 2.5, 4]}
      />

      <group ref={tiltRef}>
        <group ref={globeRef}>
          <mesh>
            <sphereGeometry args={[1, 96, 64]} />
            <meshToonMaterial map={map} gradientMap={gradientMap} />
          </mesh>
          <Route
            path={path}
            currentIndex={currentIndex}
            lookaheadRef={lookaheadRef}
            flownRef={flownRef}
            markersRef={markersRef}
            pulseRef={pulseRef}
          />
          {upcomingPath && (
            <UpcomingRoute
              path={upcomingPath}
              groupRef={upcomingRef}
              materialsRef={upcomingMaterialsRef}
            />
          )}
        </group>
      </group>

      <DeskStand
        deskRef={deskRef}
        standTiltRef={standTiltRef}
        materialsRef={deskMaterialsRef}
        gradientMap={gradientMap}
      />

      {/* Outside the group: a sphere looks the same however it turns. */}
      <mesh>
        <sphereGeometry args={[1.12, 64, 48]} />
        <shaderMaterial
          args={[haloShader]}
          uniforms={haloUniforms}
          side={BackSide}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

// Catches a WebGL context that fails to start or a texture that fails to
// load; R3F rethrows both outside the Canvas.
class GlobeErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const STATUS_CLASSES =
  "absolute inset-x-6 top-1/2 m-0 -translate-y-1/2 text-center font-body text-sm";

// Asked once per page load. Creating a context to check costs a little GPU
// memory, so it's released right away.
let webGLSupport = null;
function hasWebGL() {
  if (webGLSupport !== null) return webGLSupport;
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    webGLSupport = Boolean(context);
  } catch {
    webGLSupport = false;
  }
  return webGLSupport;
}

// Phones get at most 1.5 device pixels per CSS pixel: at their native 3×
// the GPU fills four times the pixels for a difference nobody sees on a
// moving globe.
const MAX_DPR = window.matchMedia("(max-width: 47.99rem)").matches ? 1.5 : 2;

// stops: flown stops, in order. currentIndex: the "we're here" stop, or -1.
export function Globe({ tRef, stops, upcomingStops, currentIndex }) {
  // DOM nodes outside the canvas, written by the frame loop inside it.
  const planeRef = useRef(null);
  const shadowRef = useRef(null);
  const booksRef = useRef(null);
  const starsRef = useRef(null);
  const [webGL] = useState(hasWebGL);

  // The plane needs a leg, flown or upcoming; tripStops.js warns in development.
  if (stops.length === 0 || stops.length + upcomingStops.length < 2) {
    return (
      <p className={STATUS_CLASSES}>
        The route is on its way.
      </p>
    );
  }

  const staticMap = (
    <StaticRouteMap
      stops={stops}
      upcomingStops={upcomingStops}
      currentIndex={currentIndex}
    />
  );

  return (
    <>
      {/* Outside the shifted layer below, so the sky covers the whole stage.
          Only with WebGL: the globe's frame loop is what draws it. */}
      {webGL && <StarField starsRef={starsRef} />}
      {/* On phones the panel takes the top and the photos the bottom: shifting
          the whole layer down 7svh puts the plane in the gap between them. The
          strip it uncovers up top is the stage's own color, so it doesn't show. */}
      <div className="absolute inset-0 max-md:top-[7svh] max-md:-bottom-[7svh]">
        {webGL ? (
          <GlobeErrorBoundary fallback={staticMap}>
            <Suspense
              fallback={<p className={STATUS_CLASSES}>Loading the map</p>}
            >
              {/* Before the canvas in the DOM, so it paints underneath and
                  the 3D base sits on top of the books. */}
              <DeskBooks booksRef={booksRef} />
              <Canvas
                aria-hidden="true"
                // flat = no tone mapping, so the palette colors render as written.
                flat
                dpr={[1, MAX_DPR]}
                camera={{
                  fov: CAMERA_FOV,
                  near: 0.1,
                  far: 100,
                  // useFrame sets the real distance on the first frame.
                  position: [0, 0, 8],
                }}
                // Purely visual: let wheel and touch fall through to the page scroll.
                style={{ pointerEvents: "none" }}
              >
                <GlobeScene
                  tRef={tRef}
                  stops={stops}
                  upcomingStops={upcomingStops}
                  currentIndex={currentIndex}
                  planeRef={planeRef}
                  shadowRef={shadowRef}
                  booksRef={booksRef}
                  starsRef={starsRef}
                />
              </Canvas>
              <Plane planeRef={planeRef} shadowRef={shadowRef} />
            </Suspense>
          </GlobeErrorBoundary>
        ) : (
          staticMap
        )}
      </div>
    </>
  );
}
