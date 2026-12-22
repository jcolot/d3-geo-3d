import assert from "node:assert";
import {it} from "vitest";
import {geoGraticule10, geoOrthographicElevation, geoPath, geoPerspectiveElevation} from "d3-geo";

const R = 6371000;
const radians = Math.PI / 180;
const unit = distance => geoPerspectiveElevation().distance(distance).scale(1).translate([0, 0]).precision(0);
const line = (...coordinates) => ({type: "LineString", coordinates});
const point = (...coordinates) => ({type: "Point", coordinates});

// Returns the projected lines, as arrays of points.
function lines(projection, object) {
  const result = [];
  geoPath(projection, {
    moveTo: (x, y) => result.push([[x, y]]),
    lineTo: (x, y) => result[result.length - 1].push([x, y]),
    closePath: () => {}
  })(object);
  return result;
}

function assertInDelta(actual, expected, delta = 1e-6) {
  assert(Math.abs(actual - expected) <= delta, `${actual} should be within ${delta} of ${expected}`);
}

// The position of a point in space, in sphere radii.
function position([lambda, phi, h = 0]) {
  const r = 1 + h / R, cosPhi = Math.cos(phi * radians);
  return [r * cosPhi * Math.cos(lambda * radians), r * cosPhi * Math.sin(lambda * radians), r * Math.sin(phi * radians)];
}

// Whether the segment from the viewer to a point avoids the sphere.
function seen([x, y, z], distance) {
  const v = [x - distance, y, z], a = v[0] ** 2 + y ** 2 + z ** 2, b = distance * v[0];
  const t = Math.max(0, Math.min(1, -b / a));
  return x < distance && Math.hypot(distance + t * v[0], t * y, t * z) > 1;
}

it("perspectiveElevation(point) matches a pinhole camera", () => {
  for (const distance of [1.2, 2, 10]) {
    const p = unit(distance);
    for (const c of [[0, 0], [30, 10], [90, 0, R], [150, -40, 3 * R], [20, 50, 1e5]]) {
      const [x, y, z] = position(c), k = (distance - 1) / (distance - x), q = p(c);
      assertInDelta(q[0], k * y);
      assertInDelta(q[1], -k * z);
    }
  }
});

it("perspectiveElevation hides exactly what the sphere occludes", () => {
  let shown = 0, hidden = 0;
  for (const distance of [1.1, 2, 5]) {
    const path = geoPath(unit(distance));
    for (let lambda = -179.5; lambda < 180; lambda += 7) {
      for (let phi = -88.5; phi < 90; phi += 7) {
        for (const h of [1e3, 4e5, R, 3 * R, 9 * R]) {
          const c = [lambda, phi, h], p = position(c), expected = seen(p, distance);
          if (distance - p[0] > 0 && distance - p[0] < 0.01) continue; // near plane
          assert.strictEqual(path(point(...c)) !== null, expected, `${c} from ${distance}`);
          if (expected) ++shown; else ++hidden;
        }
      }
    }
  }
  assert(shown > 1000 && hidden > 1000);
});

it("perspectiveElevation converges to orthographicElevation", () => {
  const a = geoPerspectiveElevation().distance(1e9).rotate([20, -30, 10]);
  const b = geoOrthographicElevation().rotate([20, -30, 10]);
  for (const c of [[10, 20], [100, 20, R], [-60, -50, 4e5]]) a(c).forEach((v, i) => assertInDelta(v, b(c)[i], 1e-4));
  a.invert([500, 200]).forEach((v, i) => assertInDelta(v, b.invert([500, 200])[i], 1e-4));
  const orbit = line(...Array.from({length: 73}, (_, i) => [i * 5 - 180, 0, R]));
  for (const o of [{type: "Sphere"}, orbit, geoGraticule10()]) assertInDelta(geoPath(a).measure(o), geoPath(b).measure(o), 1);
});

it("perspectiveElevation.invert returns the point of the surface", () => {
  for (const distance of [1.1, 2, 10]) {
    const p = geoPerspectiveElevation().distance(distance).rotate([20, -30, 10]);
    for (const c of [[-20, 30], [-10, 40], [-30, 15]]) p.invert(p(c)).forEach((v, i) => assertInDelta(v, c[i]));
  }
  const [lambda, phi] = unit(2).invert([5, 0]); // outside of the sphere
  assertInDelta(lambda, 60);
  assertInDelta(phi, 0);
});

it("perspectiveElevation outlines the sphere at the horizon", () => {
  const [[x0, y0], [x1, y1]] = geoPath(unit(2).precision(0.01)).bounds({type: "Sphere"});
  for (const v of [-x0, -y0, x1, y1]) assertInDelta(v, 1 / Math.sqrt(3), 1e-3);
});

it("perspectiveElevation cuts lines at the edge of the sphere", () => {
  const edge = 1 / Math.sqrt(3);
  const orbit = line(...Array.from({length: 73}, (_, i) => [i * 5 - 180, 0, R / 2]));
  for (const l of [orbit, line([-85, 0], [85, 0])]) { // the ends of the second one are hidden
    const result = lines(unit(2), l);
    assert.strictEqual(result.length, 1);
    assertInDelta(result[0][0][0], -edge);
    assertInDelta(result[0][result[0].length - 1][0], edge);
  }
});

it("perspectiveElevation cuts lines that pass behind the viewer", () => {
  const l = line([-60, 10, 2 * R], [60, 10, 2 * R]); // rises to 3 radii; the viewer is at 2
  const result = lines(unit(2), l);
  assert.strictEqual(result.length, 2);
  assert(result[0].every(([x]) => x < 0) && result[1].every(([x]) => x > 0));
  assert.strictEqual(geoPath(unit(2))(point(0, 0, 2 * R)), null);
});

it("perspectiveElevation clips polygons to the visible surface", () => {
  const ring = a => ({type: "Polygon", coordinates: [[[a, -5], [a, 5], [a + 10, 5], [a + 10, -5], [a, -5]]]});
  assert(geoPath(unit(2))(ring(45)));
  assert.strictEqual(geoPath(unit(2))(ring(65)), null);
  assert(geoPath(unit(10))(ring(65)));
});

it("perspectiveElevation.distance and radius can be set in any order", () => {
  const p = unit(2), q = geoPerspectiveElevation().radius(6371).distance(4).scale(1).translate([0, 0]);
  assert.strictEqual(p.distance(), 2);
  assert.strictEqual(p.radius(), R);
  assert.strictEqual(p.distance(4), p);
  assert.strictEqual(p.radius(6371), p);
  assert.deepStrictEqual(p([90, 0, 6371]), q([90, 0, 6371]));
  assertInDelta(p([90, 0, 6371])[0], 1.5);
  assert.strictEqual(geoPath(p)(point(80, 0)), null);
  assert(geoPath(p)(point(70, 0)));
});

it("perspectiveElevation preserves custom clipping", () => {
  const p = unit(2).clipAngle(30).radius(1).distance(3);
  assertInDelta(p.clipAngle(), 30);
  assert.strictEqual(geoPath(p)(point(50, 0, 1)), null);
});
