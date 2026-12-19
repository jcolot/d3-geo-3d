import {cartesian, cartesianCross, cartesianDot} from "../cartesian.js";
import {atan2, sqrt} from "../math.js";

// Angular distance between two spherical points, in radians.
function distance(a, b) {
  var ca = cartesian(a),
      cb = cartesian(b),
      n = cartesianCross(ca, cb);
  return atan2(sqrt(cartesianDot(n, n)), cartesianDot(ca, cb));
}

function mix(h0, h1, d, total) {
  h0 = +h0 || 0, h1 = +h1 || 0;
  return total > 0 ? h0 + (h1 - h0) * d / total : h0;
}

// Returns the elevation at point p, which lies on the great arc from a to b.
// Points are [lambda, phi, elevation].
export function elevationAt(a, b, p) {
  if (a[2] === b[2]) return a[2];
  var d = distance(a, p);
  return mix(a[2], b[2], d, d + distance(p, b));
}

// Wraps a clip edge interpolator such that the elevation of the points it emits
// varies linearly, by distance along the edge, between the two intersections.
export function interpolateEdge(interpolate) {
  return function(from, to, direction, stream) {
    var points = [], distances = [], total = 0, previous = from;
    interpolate(from, to, direction, {
      point: function(lambda, phi) {
        var p = [lambda, phi];
        distances.push(total += distance(previous, p));
        points.push(previous = p);
      }
    });
    total += distance(previous, to);
    points.forEach(function(p, i) {
      stream.point(p[0], p[1], from[2] === to[2] ? from[2] : mix(from[2], to[2], distances[i], total));
    });
  };
}
