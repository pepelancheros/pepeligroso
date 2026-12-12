import { MathUtils, Vector3 } from "three";

// Spherical coordinates → 3D point. Latitude is the angle from the equator
// (north +), longitude the angle around the poles (east +), both in degrees.
//
// The axes match three's SphereGeometry and an equirectangular texture:
// +Y is the north pole and lon -180 sits at u = 0, the left edge of the map.
// With that, lon 0 (Greenwich) lands on +X and lon 90°E on -Z.
export function latLonToVector3(lat, lon, radius = 1, target = new Vector3()) {
  const polar = MathUtils.degToRad(90 - lat); // 0 at the north pole
  const azimuth = MathUtils.degToRad(lon + 180);

  return target.set(
    -radius * Math.sin(polar) * Math.cos(azimuth),
    radius * Math.cos(polar),
    radius * Math.sin(polar) * Math.sin(azimuth)
  );
}

// Inverse of latLonToVector3. Only the direction matters, not the length.
export function vector3ToLatLon(vector) {
  const { x, y, z } = vector.clone().normalize();

  return {
    lat: MathUtils.radToDeg(Math.asin(y)),
    lon: MathUtils.radToDeg(Math.atan2(-z, x)),
  };
}

// Point a fraction `s` of the way from a to b along the sphere's surface
// (the great circle, the shortest route a plane flies). Plain lerp would cut
// through the inside of the globe. a and b must be unit vectors.
export function slerpUnitVectors(a, b, s, target = new Vector3()) {
  const angle = a.angleTo(b);
  if (angle < 1e-6) return target.copy(a);

  const sinAngle = Math.sin(angle);
  const weightA = Math.sin((1 - s) * angle) / sinAngle;
  const weightB = Math.sin(s * angle) / sinAngle;

  return target.set(
    a.x * weightA + b.x * weightB,
    a.y * weightA + b.y * weightB,
    a.z * weightA + b.z * weightB
  );
}
