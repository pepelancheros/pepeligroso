import { useEffect, useMemo } from "react";
import {
  BackSide,
  MathUtils,
  MeshBasicMaterial,
  MeshToonMaterial,
  Vector3,
} from "three";
import booksUrl from "../../../assets/images/around-the-world/books.svg";
import { AXIAL_TILT, DESK_DROP } from "./deskIntro.js";

// Not black-500: it reads gray next to the outline. The SPEC's #2b3437 one
// step darker, so under this light it renders like the prototype (#3b4448).
const STAND_COLOR = "#2a3336";
const OUTLINE_COLOR = "#1d2224";

const ARC_LENGTH = MathUtils.degToRad(225);
// Turns the open part of the arc toward the lower left, where the foot is.
const ARC_ROTATION = MathUtils.degToRad(-120);

// Where the base's bottom rests, in the desk group's space. The books' top
// cover sits there.
const DESK_ANCHOR_Y = -1.62;

// books.svg (viewBox 600 × 300): the point on the top book where the base
// rests, and how many SVG units make one world unit (one globe radius).
const BOOKS_SVG = {
  width: 600,
  height: 300,
  anchorX: 262,
  anchorY: 94,
  unitsPerWorld: 172,
};

// A toon mesh plus a slightly bigger copy drawn from the inside (BackSide):
// only its rim shows around the silhouette, which reads as an ink outline.
function OutlinedPart({ materials, geometry, outline, ...props }) {
  return (
    <group {...props}>
      <mesh material={materials.body}>{geometry}</mesh>
      <mesh material={materials.outline}>{outline}</mesh>
    </group>
  );
}

/**
 * The desk globe's stand: arc, pivots, foot and base. It doesn't hold the
 * globe (the globe lives in its own group); it just shares the axis tilt.
 * The parent's frame loop poses it with updateDesk.
 */
export function DeskStand({ deskRef, standTiltRef, materialsRef, gradientMap }) {
  const materials = useMemo(
    () => ({
      body: new MeshToonMaterial({
        color: STAND_COLOR,
        gradientMap,
        transparent: true,
      }),
      outline: new MeshBasicMaterial({
        color: OUTLINE_COLOR,
        side: BackSide,
        transparent: true,
      }),
    }),
    [gradientMap]
  );

  useEffect(() => {
    materialsRef.current = materials;
    return () => {
      materials.body.dispose();
      materials.outline.dispose();
    };
  }, [materials, materialsRef]);

  return (
    <group ref={deskRef}>
      <group ref={standTiltRef} rotation-z={AXIAL_TILT}>
        <OutlinedPart
          materials={materials}
          rotation-z={ARC_ROTATION}
          geometry={<torusGeometry args={[1.1, 0.034, 12, 120, ARC_LENGTH]} />}
          outline={<torusGeometry args={[1.1, 0.05, 12, 120, ARC_LENGTH]} />}
        />
        {[1.06, -1.06].map((y) => (
          <OutlinedPart
            key={y}
            materials={materials}
            position-y={y}
            geometry={<cylinderGeometry args={[0.028, 0.028, 0.16, 12]} />}
            outline={<cylinderGeometry args={[0.042, 0.042, 0.18, 12]} />}
          />
        ))}
      </group>
      <OutlinedPart
        materials={materials}
        position-y={-1.32}
        geometry={<cylinderGeometry args={[0.04, 0.05, 0.42, 16]} />}
        outline={<cylinderGeometry args={[0.055, 0.065, 0.44, 16]} />}
      />
      <OutlinedPart
        materials={materials}
        position-y={-1.55}
        geometry={<cylinderGeometry args={[0.26, 0.46, 0.14, 40]} />}
        outline={<cylinderGeometry args={[0.28, 0.48, 0.17, 40]} />}
      />
    </group>
  );
}

const anchor = new Vector3();
const oneUnitRight = new Vector3();

/**
 * Lines the books up with the base: projects the 3D anchor (and a point one
 * unit to its right, for the scale) to canvas pixels, then moves the SVG so
 * its own anchor lands on that pixel.
 */
function placeBooks(books, camera, size, deskY) {
  const y = DESK_ANCHOR_Y + deskY;
  // project(): world → NDC, x and y from -1 to 1 across the canvas.
  anchor.set(0, y, 0).project(camera);
  oneUnitRight.set(1, y, 0).project(camera);

  // NDC → CSS pixels. NDC y points up and CSS y points down.
  const x = ((anchor.x + 1) / 2) * size.width;
  const top = ((1 - anchor.y) / 2) * size.height;
  const pxPerUnit = ((oneUnitRight.x - anchor.x) / 2) * size.width;
  const scale = pxPerUnit / BOOKS_SVG.unitsPerWorld;

  books.style.transform = `translate(${x - BOOKS_SVG.anchorX * scale}px, ${
    top - BOOKS_SVG.anchorY * scale
  }px) scale(${scale})`;
}

// Leans, sinks and fades the stand and the books for the intro's progress.
// `parts` holds the refs' current values; the camera's matrices must be current.
export function updateDesk(parts, { drop, tilt }, reduceMotion, camera, size) {
  const { desk, standTilt, materials, books } = parts;
  const opacity = 1 - drop;
  const visible = opacity > 0;

  desk.visible = visible;
  books.style.visibility = visible ? "visible" : "hidden";
  if (!visible) return;

  const y = reduceMotion ? 0 : -DESK_DROP * drop;
  desk.position.y = y;
  standTilt.rotation.z = tilt;
  // Set by DeskStand's effect, which may land after the first frame.
  if (materials) {
    materials.body.opacity = opacity;
    materials.outline.opacity = opacity;
  }
  books.style.opacity = opacity;
  placeBooks(books, camera, size, y);
}

// A flat drawing behind the transparent canvas, lined up with the base by
// updateDesk. Origin top-left, so the translate places the SVG's corner.
export function DeskBooks({ booksRef }) {
  return (
    <img
      ref={booksRef}
      src={booksUrl}
      alt=""
      width={BOOKS_SVG.width}
      height={BOOKS_SVG.height}
      className="pointer-events-none absolute left-0 top-0 block h-auto max-w-none origin-top-left opacity-0 will-change-transform"
    />
  );
}
