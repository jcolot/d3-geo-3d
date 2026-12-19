import clipHorizon from "../clip/horizon.js";
import {cos, sin} from "../math.js";
import {projectionMutator} from "./index.js";
import {orthographicRaw} from "./orthographic.js";

export function orthographicElevationRaw(radius) {
  function forward(lambda, phi, h) {
    var r = 1 + (+h || 0) / radius;
    return [r * cos(phi) * sin(lambda), r * sin(phi)];
  }

  // Elevation can't be recovered from a planar point; assume the surface.
  forward.invert = orthographicRaw.invert;

  return forward;
}

export default function() {
  var radius = 6371000, // mean Earth radius in meters
      clip = clipHorizon(radius),
      m = projectionMutator(orthographicElevationRaw),
      p = m(radius);

  // The radius of the sphere, in the unit of the elevations.
  p.radius = function(_) {
    if (!arguments.length) return radius;
    var horizon = p.preclip() === clip; // keep any user-defined clipping
    clip = clipHorizon(radius = +_);
    if (horizon) p.preclip(clip);
    return m(radius);
  };

  return p.preclip(clip).scale(249.5);
}
