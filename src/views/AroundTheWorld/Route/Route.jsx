import { useEffect, useMemo } from "react";
import { CanvasTexture, DoubleSide, Quaternion, Vector3 } from "three";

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

/**
 * Lives inside the globe's group, so it turns with it. Nothing shows up
 * front: every frame the parent sets the alpha of each faint dot (the color
 * attribute of lookaheadRef), how many red dots are drawn (setDrawRange on
 * flownRef) and which markers are visible (markersRef, one group per stop).
 */
export function Route({ path, lookaheadRef, flownRef, markersRef }) {
  const dot = useDotTexture();

  // One RGBA per dot. RGB stays white (the material's color tints it); the
  // frame loop rewrites A. With 4 components, three multiplies each dot's
  // alpha into the material's opacity.
  const colors = useMemo(
    () => new Float32Array((path.positions.length / 3) * 4).fill(1),
    [path]
  );

  // Rotation that turns +Z into the stop's outward direction, so each marker
  // lies flat on the surface.
  const markers = useMemo(
    () =>
      path.stopVectors.map((vector) => ({
        position: vector.clone().multiplyScalar(MARKER_LIFT),
        quaternion: new Quaternion().setFromUnitVectors(RING_AND_DOT_FACE, vector),
      })),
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
          <mesh>
            <ringGeometry args={[0.02, 0.032, 32]} />
            <meshBasicMaterial color={FLOWN_COLOR} side={DoubleSide} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.011, 20]} />
            <meshBasicMaterial color={FLOWN_COLOR} side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </>
  );
}
