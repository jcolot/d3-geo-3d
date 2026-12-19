import {cartesian, cartesianDot, spherical} from "../cartesian.js";
import {acos, ceil, epsilon, radians, sin, sqrt} from "../math.js";
import clipCircle from "./circle.js";

var step = 2 * radians, // maximum angle between visibility samples
    clipRadius = (90 + epsilon) * radians,
    minX = -sin(epsilon * radians); // tolerance for points on the horizon

// Hides what an opaque sphere of the given radius occludes when viewed from
// infinity along the x-axis (longitude 0°, latitude 0°). Elevations are in the
// same unit as the radius. Elevated points and lines remain visible beyond the
// horizon while they stand out from behind the sphere. Polygons are clipped to
// the facing hemisphere, regardless of elevation.
export default function(radius) {

  // c is the unit vector of the point, h its elevation.
  function visible(c, h) {
    return c[0] >= minX
        || h > 0 && (1 + h / radius) * sqrt(c[1] * c[1] + c[2] * c[2]) > 1;
  }

  return function(sink) {
    var polygonSink = clipCircle(clipRadius)(sink),
        c0, h0, v0; // previous point

    var clip = {
      point: point,
      lineStart: lineStart,
      lineEnd: lineEnd,
      polygonStart: function() {
        polygonSink.polygonStart(); // swaps the line methods of polygonSink
        clip.point = polygonPoint;
        clip.lineStart = polygonSink.lineStart;
        clip.lineEnd = polygonSink.lineEnd;
      },
      polygonEnd: function() {
        polygonSink.polygonEnd();
        clip.point = point;
        clip.lineStart = lineStart;
        clip.lineEnd = lineEnd;
      },
      sphere: function() {
        polygonSink.sphere();
      }
    };

    function polygonPoint(lambda, phi, elevation) {
      polygonSink.point(lambda, phi, elevation);
    }

    function point(lambda, phi, elevation) {
      if (visible(cartesian([lambda, phi]), elevation)) sink.point(lambda, phi, elevation);
    }

    function lineStart() {
      clip.point = linePoint;
      c0 = null;
      v0 = false;
    }

    function lineEnd() {
      if (v0) sink.lineEnd();
      clip.point = point;
    }

    function linePoint(lambda, phi, elevation) {
      var c1 = cartesian([lambda, phi]),
          h1 = +elevation || 0,
          v1 = visible(c1, h1);
      if (!c0) {
        if (v1) sink.lineStart();
      } else if (!(c0[0] >= 0 && c1[0] >= 0)) { // else the arc faces the viewer
        cut(c0, h0, v0, c1, h1, v1);
      }
      if (v1) sink.point(lambda, phi, elevation);
      c0 = c1, h0 = h1, v0 = v1;
    }

    // Starts and ends lines wherever visibility changes along the great arc from
    // a to b. With varying elevation, this may happen several times.
    function cut(a, ha, va, b, hb, vb) {
      if (!va && !vb && ha <= 0 && hb <= 0) return;

      var angle = acos(cartesianDot(a, b)),
          k = sin(angle),
          n = k > epsilon ? ceil(angle / step) : 1,
          t0 = 0, v = va;

      function at(t) {
        var s0 = k > epsilon ? sin((1 - t) * angle) / k : 1 - t,
            s1 = k > epsilon ? sin(t * angle) / k : t,
            x = s0 * a[0] + s1 * b[0],
            y = s0 * a[1] + s1 * b[1],
            z = s0 * a[2] + s1 * b[2],
            m = sqrt(x * x + y * y + z * z) || 1;
        return {c: [x / m, y / m, z / m], h: ha + (hb - ha) * t};
      }

      for (var i = 1; i <= n; ++i) {
        var t1 = i / n, p = at(t1), w = i === n ? vb : visible(p.c, p.h);
        if (w !== v) {
          // Bisect, keeping s on the visible side of the crossing.
          var s = v ? t0 : t1, o = v ? t1 : t0;
          for (var j = 0; j < 40; ++j) {
            var m = (s + o) / 2;
            p = at(m);
            if (visible(p.c, p.h)) s = m; else o = m;
          }
          p = at(s);
          var q = spherical(p.c);
          if (w) sink.lineStart();
          sink.point(q[0], q[1], p.h);
          if (!w) sink.lineEnd();
          v = w;
        }
        t0 = t1;
      }
    }

    return clip;
  };
}
