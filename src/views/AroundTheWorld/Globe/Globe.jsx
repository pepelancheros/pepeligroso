import { Component, Suspense, useEffect, useMemo, useRef } from "react";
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
import worldMapUrl from "../../../assets/images/around-the-world/world-map-temp.webp";
import {
  latLonToVector3,
  slerpUnitVectors,
  vector3ToLatLon,
} from "../../../utilities/geo.js";
import { getPhase } from "../tripTimeline.js";

// Scene colors come from the brand palette in src/assets/tailwind.css.
const LIGHT_COLOR = "#ffffff"; // white
const HALO_COLOR = "#efe5df"; // beige-500

const CAMERA_FOV = 35; // vertical field of view, in degrees

// How much of the stage's shorter side the globe's diameter fills.
const GLOBE_FILL = 0.72; // at a stop: big, but clear of the stop rail
const GLOBE_FILL_INTRO = 0.42; // at t = 0, small under the title

// Camera distance (in globe radii) at which the globe fills `fill` of the
// stage. fov is vertical, so on a portrait screen the width is the limit:
// the visible half-height shrinks by the aspect ratio.
function getFitDistance(fill, aspect) {
  const halfHeight = Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));
  return 1 / (fill * halfHeight * Math.min(1, aspect));
}

// Extra yaw (radians) at t = 0; the intro unwinds it, so the globe spins in.
const INTRO_SPIN = 2.4;

const easeInOut = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p);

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

// Everything the globe does is a pure function of t: scrolling back plays
// it in reverse for free.
function getGlobePose(t, stopVectors, aspect) {
  const phase = getPhase(t, stopVectors.length);

  if (phase.kind === "flight") {
    slerpUnitVectors(
      stopVectors[phase.stopIndex],
      stopVectors[phase.stopIndex + 1],
      easeInOut(phase.progress),
      facing
    );
  } else {
    facing.copy(stopVectors[phase.stopIndex]);
  }

  const { lat, lon } = vector3ToLatLon(facing);
  const rotation = getFacingRotation(lat, lon);
  let distance = getFitDistance(GLOBE_FILL, aspect);

  if (phase.kind === "intro") {
    const e = easeInOut(phase.progress);
    rotation.y -= (1 - e) * INTRO_SPIN;
    rotation.x *= e;
    distance = MathUtils.lerp(
      getFitDistance(GLOBE_FILL_INTRO, aspect),
      distance,
      e
    );
  }

  return { rotation, distance };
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

function GlobeScene({ tRef, stops }) {
  const globeRef = useRef(null);
  const gl = useThree((state) => state.gl);

  const map = useTexture(worldMapUrl, (texture) => {
    // The webp holds sRGB colors; without this they render washed out.
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = gl.capabilities.getMaxAnisotropy();
  });
  const gradientMap = useToonGradient();

  const stopVectors = useMemo(
    () => stops.map((stop) => latLonToVector3(stop.lat, stop.lon)),
    [stops]
  );

  const haloUniforms = useMemo(
    () => ({ color: { value: new Color(HALO_COLOR) }, opacity: { value: 0.35 } }),
    []
  );

  // Runs before every rendered frame (~60 times a second). Reading t from a
  // ref and writing straight to the three objects skips React entirely: no
  // state, no re-render, just numbers on the mesh.
  useFrame(({ camera, size }) => {
    const { rotation, distance } = getGlobePose(
      tRef.current,
      stopVectors,
      size.width / size.height
    );

    globeRef.current.rotation.set(rotation.x, rotation.y, 0);
    camera.position.set(0, 0, distance);
  });

  return (
    <>
      <ambientLight color={LIGHT_COLOR} intensity={1.7} />
      {/* Upper left and in front, fixed: the stop facing the camera is always lit. */}
      <directionalLight
        color={LIGHT_COLOR}
        intensity={2.4}
        position={[-3, 2.5, 4]}
      />

      <group ref={globeRef}>
        <mesh>
          <sphereGeometry args={[1, 96, 64]} />
          <meshToonMaterial map={map} gradientMap={gradientMap} />
        </mesh>
      </group>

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

// Catches a missing WebGL context or a texture that fails to load; R3F
// rethrows both outside the Canvas.
class GlobeErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <p className={STATUS_CLASSES}>
          No se pudo dibujar el globo. Las paradas siguen abajo.
        </p>
      );
    }
    return this.props.children;
  }
}

const STATUS_CLASSES =
  "absolute inset-x-6 top-1/2 m-0 -translate-y-1/2 text-center font-body text-sm text-beige-500";

export function Globe({ tRef, stops }) {
  return (
    <div className="absolute inset-0">
      <GlobeErrorBoundary>
        <Suspense fallback={<p className={STATUS_CLASSES}>Cargando el mapa</p>}>
          <Canvas
            aria-hidden="true"
            // flat = no tone mapping, so the palette colors render as written.
            flat
            dpr={[1, 2]}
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
            <GlobeScene tRef={tRef} stops={stops} />
          </Canvas>
        </Suspense>
      </GlobeErrorBoundary>
    </div>
  );
}
