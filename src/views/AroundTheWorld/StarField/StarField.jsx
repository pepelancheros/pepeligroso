import { useEffect, useRef } from "react";

const STAR_COLOR = "#f4f0e4"; // star, in src/assets/tailwind.css
const STAR_COUNT = 260;
const STAR_SEED = 42;
const STATIC_ALPHA = 0.7; // reduced motion: no twinkle
// Share of the stars that flash briefly instead of pulsing smoothly.
const SHARP_SHARE = 0.3;

// Shooting stars: rare, fast, and only once space is fully in.
const SHOOTER_MIN_INTENSITY = 0.8;
const SHOOTER_INTERVAL = 4.5; // seconds between them, on average
const SHOOTER_SPEED = 950; // px/s
const SHOOTER_TAIL = 160; // px
const SHOOTER_WIDTH = 1.8; // px
const SHOOTER_ANGLE = [200, 225]; // degrees, counterclockwise from +x
const SHOOTER_LIFE = [0.7, 1.1]; // seconds

const MAX_PIXEL_RATIO = 2;
// Longest frame a shooter advances in one go: after a stall (switching
// tabs) it would otherwise jump across the screen.
const MAX_DELTA = 0.05;

// Deterministic random numbers (Park–Miller), so every visit shows the same
// sky. Returns values in (0, 1).
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// Positions are fractions of the canvas, so a resize keeps the same sky.
const random = seededRandom(STAR_SEED);
const STARS = Array.from({ length: STAR_COUNT }, () => ({
  x: random(),
  y: random(),
  // Cubed: most stars are tiny, a few are big.
  radius: 0.4 + random() ** 3 * 1.4,
  speed: 0.6 + random() * 2.4, // twinkle, in radians per second
  phase: random() * Math.PI * 2,
  sharp: random() < SHARP_SHARE,
}));

const lerp = (a, b, k) => a + (b - a) * k;

/**
 * 2D-canvas sky behind the globe. draw() runs once per frame from the
 * globe's frame loop, with:
 * - intensity: getSpaceIntensity, 0..1. Becomes the canvas opacity.
 * - time, delta: seconds (clock time and time since the last frame).
 * - drift: horizontal offset in px. Stars wrap around the edges.
 */
export function createStarField(canvas) {
  const context = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let shooters = [];
  let opacity = null;
  // Reduced motion draws once and keeps the pixels until a resize clears them.
  let staticDrawn = false;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    // Setting width/height clears the canvas and resets the transform.
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // From here on, draw in CSS pixels; the canvas scales them up.
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    staticDrawn = false;
  }

  function drawStars(time, drift, reduceMotion) {
    context.fillStyle = STAR_COLOR;
    for (const star of STARS) {
      let twinkle = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
      if (star.sharp) twinkle **= 4;
      context.globalAlpha = reduceMotion ? STATIC_ALPHA : 0.25 + 0.75 * twinkle;
      // Double modulo: JS % keeps the sign, so negative drift needs +width.
      const x = (((star.x * width + drift) % width) + width) % width;
      context.beginPath();
      context.arc(x, star.y * height, star.radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  function spawnShooter() {
    const angle = (lerp(...SHOOTER_ANGLE, Math.random()) * Math.PI) / 180;
    shooters.push({
      // Right 75% of the width, top 45% of the height.
      x: width * (0.25 + Math.random() * 0.75),
      y: height * Math.random() * 0.45,
      // Canvas y points down, hence the minus.
      vx: Math.cos(angle) * SHOOTER_SPEED,
      vy: -Math.sin(angle) * SHOOTER_SPEED,
      life: 0,
      maxLife: lerp(...SHOOTER_LIFE, Math.random()),
    });
  }

  function drawShooters(delta) {
    shooters = shooters.filter((shooter) => {
      shooter.life += delta;
      return shooter.life < shooter.maxLife;
    });
    context.lineWidth = SHOOTER_WIDTH;
    context.lineCap = "round";
    for (const shooter of shooters) {
      shooter.x += shooter.vx * delta;
      shooter.y += shooter.vy * delta;
      const tailX = shooter.x - (shooter.vx / SHOOTER_SPEED) * SHOOTER_TAIL;
      const tailY = shooter.y - (shooter.vy / SHOOTER_SPEED) * SHOOTER_TAIL;
      // sin(π·life): fades in, peaks halfway, fades out.
      const alpha = Math.sin((Math.PI * shooter.life) / shooter.maxLife);
      const gradient = context.createLinearGradient(
        shooter.x,
        shooter.y,
        tailX,
        tailY
      );
      gradient.addColorStop(0, STAR_COLOR);
      gradient.addColorStop(1, `${STAR_COLOR}00`);
      context.globalAlpha = alpha;
      context.strokeStyle = gradient;
      context.beginPath();
      context.moveTo(shooter.x, shooter.y);
      context.lineTo(tailX, tailY);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function draw({ intensity, time, delta, drift, reduceMotion }) {
    const nextOpacity = intensity.toFixed(3);
    if (nextOpacity !== opacity) {
      opacity = nextOpacity;
      canvas.style.opacity = opacity;
    }
    if (intensity <= 0 || width === 0) {
      shooters = [];
      return;
    }

    if (reduceMotion) {
      // Fixed stars and no shooters: one draw is enough.
      if (staticDrawn) return;
      context.clearRect(0, 0, width, height);
      drawStars(0, 0, true);
      shooters = [];
      staticDrawn = true;
      return;
    }
    staticDrawn = false;

    const step = Math.min(delta, MAX_DELTA);
    context.clearRect(0, 0, width, height);
    drawStars(time, drift, false);
    // Chance per frame = step / interval: on average one every interval
    // seconds, whatever the frame rate.
    if (
      intensity > SHOOTER_MIN_INTENSITY &&
      Math.random() < step / SHOOTER_INTERVAL
    ) {
      spawnShooter();
    }
    drawShooters(step);
  }

  return { resize, draw };
}

// The canvas, sized to its box. Exposes the star field through starsRef for
// the globe's frame loop, which draws it.
export function StarField({ starsRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stars = createStarField(canvas);
    stars.resize();
    starsRef.current = stars;

    const observer = new ResizeObserver(() => stars.resize());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      starsRef.current = null;
    };
  }, [starsRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block size-full opacity-0"
    />
  );
}
