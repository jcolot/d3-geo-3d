import clipHorizon from "../clip/horizon.js";
import {atan2, cos, sin, sqrt} from "../math.js";
import {projectionMutator} from "./index.js";

// The viewer is on the x-axis (longitude 0°, latitude 0°), at the given distance
// from the center of the sphere, in sphere radii. Using its inverse d makes the
// orthographic projection the special case d = 0.
export function perspectiveElevationRaw(radius, distance) {
  var d = 1 / distance;

  function forward(lambda, phi, h) {
    var r = 1 + (+h || 0) / radius,
        cosPhi = cos(phi),
        k = r * (1 - d) / (1 - d * r * cosPhi * cos(lambda)); // 1 at the center
    return [k * cosPhi * sin(lambda), k * sin(phi)];
  }

  // Elevation can't be recovered from a planar point; assume the surface.
  // Points outside the sphere give the nearest point of its outline.
  forward.invert = function(x, y) {
    x /= 1 - d, y /= 1 - d;
    var q = x * x + y * y,
        s = 1 - q * (1 - d * d);
    if (s < 0) {
      var m = 1 / sqrt(1 - s);
      x *= m, y *= m, q *= m * m, s = 0;
    }
    var u = (q * d + sqrt(s)) / (1 + q * d * d), // distance towards the viewer
        k = 1 - d * u;
    return [atan2(x * k, u), atan2(y * k, sqrt(u * u + x * x * k * k))];
  };

  return forward;
}

export default function() {
  var radius = 6371000, // mean Earth radius in meters
      distance = 2,
      clip = clipHorizon(radius, distance),
      m = projectionMutator(perspectiveElevationRaw),
      p = m(radius, distance);

  function update() {
    var horizon = p.preclip() === clip; // keep any user-defined clipping
    clip = clipHorizon(radius, distance);
    if (horizon) p.preclip(clip);
    return m(radius, distance);
  }

  // The radius of the sphere, in the unit of the elevations.
  p.radius = function(_) {
    return arguments.length ? (radius = +_, update()) : radius;
  };

  // The distance from the center of the sphere to the viewer, in sphere radii.
  p.distance = function(_) {
    return arguments.length ? (distance = +_, update()) : distance;
  };

  return p.preclip(clip).scale(249.5);
}
