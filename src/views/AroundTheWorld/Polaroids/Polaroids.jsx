import { useState } from "react";
import { cloudinaryImageUrl } from "../../../utilities/cloudinary.js";

// Cropped to 4:5 by Cloudinary (g_auto picks the subject), so we never
// download pixels the card would hide.
const CROP = "c_fill,ar_4:5,g_auto";
// The browser picks one from `sizes` and the pixel density (3× phone → 320).
const WIDTHS = [160, 240, 320, 480, 640];
// Image width per breakpoint: keep in sync with the card's w-* and p-*.
const SIZES =
  "(min-width: 48rem) and (min-height: 500px) 9.75rem, 5.25rem";

const photoUrl = (publicId, width) =>
  cloudinaryImageUrl(publicId, `${CROP},w_${width}/f_auto,q_auto`);

// Resting spot (Tailwind, on the wrapper) and tilt (GSAP reads data-rotation).
const SLOTS = [
  { className: "left-[2%] top-4 roomy:left-0 roomy:top-8 short:left-0 short:top-2", rotation: -6 },
  { className: "left-[34%] top-0 roomy:left-40 short:left-28", rotation: 5 },
  { className: "left-[66%] top-6 roomy:left-4 roomy:top-52 short:left-1 short:top-24", rotation: -2 },
  { className: "hidden md:block roomy:left-44 roomy:top-60 short:left-30 short:top-26", rotation: 7 },
];

export const MAX_POLAROIDS = SLOTS.length;

function Polaroid({ photo, city, shouldLoad }) {
  const [loaded, setLoaded] = useState(false);
  const caption = photo.caption ?? city;

  return (
    <figure className="m-0 w-24 bg-white p-1.5 pb-5 shadow-xl roomy:w-44 roomy:p-2.5 roomy:pb-9">
      <div className="aspect-4/5 overflow-hidden bg-beige-500">
        <img
          // No src or srcset until the stop is near, so nothing downloads.
          // sizes comes first so the browser knows the width when it picks.
          sizes={SIZES}
          srcSet={
            shouldLoad
              ? WIDTHS.map((w) => `${photoUrl(photo.publicId, w)} ${w}w`).join(", ")
              : undefined
          }
          src={shouldLoad ? photoUrl(photo.publicId, 320) : undefined}
          alt={photo.alt ?? caption}
          decoding="async"
          onLoad={() => setLoaded(true)}
          // On error it stays hidden: the beige frame and caption remain.
          className={`block size-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
      <figcaption className="mt-1.5 truncate text-center font-mono text-[10px] text-black-500 roomy:mt-3 roomy:text-xs">
        {caption}
      </figcaption>
    </figure>
  );
}

// One stop's cards, hidden until the page timeline animates them (by
// data-polaroid). A stop without photos renders nothing.
export function Polaroids({ stop, stopIndex, shouldLoad }) {
  const photos = (stop.photos ?? []).slice(0, MAX_POLAROIDS);
  if (photos.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-x-4 bottom-16 h-44 md:inset-x-auto md:bottom-auto md:right-[5vw] md:top-1/2 md:-translate-y-1/2 roomy:h-[30rem] roomy:w-[22rem] short:mt-10 short:h-[17rem] short:w-56">
      {photos.map((photo, i) => (
        <div key={photo.publicId} className={`absolute ${SLOTS[i].className}`}>
          {/* GSAP owns this transform: no Tailwind transform utilities. */}
          <div
            data-polaroid={stopIndex}
            data-rotation={SLOTS[i].rotation}
            className="invisible"
          >
            <Polaroid photo={photo} city={stop.city} shouldLoad={shouldLoad} />
          </div>
        </div>
      ))}
    </div>
  );
}
