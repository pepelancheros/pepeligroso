import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  DoubleSide,
  MeshBasicMaterial,
  PointsMaterial,
  Quaternion,
  Vector3,
} from "three";

// Scene colors come from the brand palette in src/assets/tailwind.css.
// Beige reads on both the blue ocean and the green land; black-500 vanished.
const ROUTE_COLOR = "#efe5df"; // beige-500
const FLOWN_COLOR = "#a41623"; // red-500

const MARKER_LIFT = 1.004; // just above the surface, like the route dots

// White disc on transparent: turns each square point sprite into a round dot.
// The material's color tints it.
function useDotTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(32, 32, 28, 0, Math.PI * 2);
    context.fill();
    return new CanvasTexture(canvas);
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const RING_AND_DOT_FACE = new Vector3(0, 0, 1); // ring/circle geometries face +Z

// Rotation that turns +Z into each stop's outward direction, so its marker
// lies flat on the surface.
function getMarkerPlacements(vectors) {
  return vectors.map((vector) => ({
    position: vector.clone().multiplyScalar(MARKER_LIFT),
    quaternion: new Quaternion().setFromUnitVectors(RING_AND_DOT_FACE, vector),
  }));
}

// The frame loop grows the pulse ring past the plane's wings, since the plane
// parks right on top of this marker.
function CurrentMarker({ pulseRef }) {
  return (
    <>
      <mesh ref={pulseRef}>
        <ringGeometry args={[0.036, 0.042, 48]} />
        <meshBasicMaterial
          color={FLOWN_COLOR}
          side={DoubleSide}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <circleGeometry args={[0.042, 32]} />
        <meshBasicMaterial color={ROUTE_COLOR} side={DoubleSide} />
      </mesh>
      <mesh position-z={0.001}>
        <circleGeometry args={[0.024, 32]} />
        <meshBasicMaterial color={FLOWN_COLOR} side={DoubleSide} />
      </mesh>
    </>
  );
}

/**
 * Lives inside the globe's group, so it turns with it. Nothing shows up
 * front: every frame the parent sets the alpha of each faint dot (the color
 * attribute of lookaheadRef), how many red dots are drawn (setDrawRange on
 * flownRef) and which markers are visible (markersRef, one group per stop).
 */
export function Route({
  path,
  currentIndex,
  lookaheadRef,
  flownRef,
  markersRef,
  pulseRef,
}) {
  const dot = useDotTexture();

  // One RGBA per dot. RGB stays white (the material's color tints it); the
  // frame loop rewrites A. With 4 components, three multiplies each dot's
  // alpha into the material's opacity.
  const colors = useMemo(
    () => new Float32Array((path.positions.length / 3) * 4).fill(1),
    [path]
  );

  const markers = useMemo(
    () => getMarkerPlacements(path.stopVectors),
    [path]
  );

  return (
    <>
      {/* The stretch ahead of the plane, faint and fading. depthWrite off
          so it never hides the red dots drawn at the same positions. */}
      <points ref={lookaheadRef} renderOrder={0}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[path.positions, 3]}
          />
          <bufferAttribute attach="attributes-color" args={[colors, 4]} />
        </bufferGeometry>
        <pointsMaterial
          map={dot}
          color={ROUTE_COLOR}
          vertexColors
          size={0.016}
          transparent
          opacity={0.6}
          // Low, so the faded tail survives; it only drops the sprite's
          // empty corners.
          alphaTest={0.02}
          depthWrite={false}
        />
      </points>

      {/* Same dots, bigger and red, so neighbors overlap into a solid line.
          Only the first N are drawn: N grows with the scroll. */}
      <points ref={flownRef} renderOrder={1}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[path.positions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          map={dot}
          color={FLOWN_COLOR}
          size={0.036}
          transparent
          alphaTest={0.4}
        />
      </points>

      {markers.map(({ position, quaternion }, i) => (
        <group
          key={i}
          ref={(group) => {
            markersRef.current[i] = group;
          }}
          position={position}
          quaternion={quaternion}
          visible={false}
        >
          {i === currentIndex ? (
            <CurrentMarker pulseRef={pulseRef} />
          ) : (
            <>
              <mesh>
                <ringGeometry args={[0.02, 0.032, 32]} />
                <meshBasicMaterial color={FLOWN_COLOR} side={DoubleSide} />
              </mesh>
              <mesh>
                <circleGeometry args={[0.011, 20]} />
                <meshBasicMaterial color={FLOWN_COLOR} side={DoubleSide} />
              </mesh>
            </>
          )}
        </group>
      ))}
    </>
  );
}

// The route still to fly, from the last flown stop on. The frame loop fades
// it in through materialsRef once the plane parks.
export function UpcomingRoute({ path, groupRef, materialsRef }) {
  const dot = useDotTexture();

  // Two shared materials, so one opacity write fades every dot and ring.
  const materials = useMemo(
    () => ({
      dots: new PointsMaterial({
        map: dot,
        color: ROUTE_COLOR,
        size: 0.014,
        transparent: true,
        opacity: 0,
        alphaTest: 0.02,
        depthWrite: false,
      }),
      rings: new MeshBasicMaterial({
        color: ROUTE_COLOR,
        side: DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    }),
    [dot]
  );

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.dots.dispose();
      materials.rings.dispose();
      materialsRef.current = null;
    };
  }, [materials, materialsRef]);

  // stopVectors[0] is the last flown stop, which already has its marker.
  const markers = useMemo(
    () => getMarkerPlacements(path.stopVectors.slice(1)),
    [path]
  );

  return (
    <group ref={groupRef} visible={false}>
      <points material={materials.dots}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[path.positions, 3]}
          />
        </bufferGeometry>
      </points>
      {markers.map(({ position, quaternion }, i) => (
        <mesh
          key={i}
          position={position}
          quaternion={quaternion}
          material={materials.rings}
        >
          <ringGeometry args={[0.018, 0.026, 32]} />
        </mesh>
      ))}
    </group>
  );
}
