import assert from "node:assert";
import {it} from "vitest";
import {geoGraticule10, geoOrthographic, geoOrthographicElevation, geoPath} from "d3-geo";

const R = 6371000;
const unit = () => geoOrthographicElevation().scale(1).translate([0, 0]).precision(0);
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

it("orthographicElevation(point) raises points above the sphere", () => {
  const p = unit();
  assertInDelta(p([90, 0, R])[0], 2);
  assertInDelta(p([30, 0, R])[0], 1);
  assertInDelta(p([0, 30, R])[1], -1);
});

it("orthographicElevation matches orthographic at the surface", () => {
  const a = geoOrthographicElevation().rotate([20, -30, 10]);
  const b = geoOrthographic().rotate([20, -30, 10]);
  const polygon = {type: "Polygon", coordinates: [[[0, 0], [0, 60], [120, 60], [120, 0], [0, 0]]]};
  assert.deepStrictEqual(a([10, 20]), b([10, 20]));
  assert.deepStrictEqual(a.invert([500, 200]), b.invert([500, 200]));
  for (const o of [{type: "Sphere"}, polygon]) assert.strictEqual(geoPath(a)(o), geoPath(b)(o));
  assertInDelta(geoPath(a).measure(geoGraticule10()), geoPath(b).measure(geoGraticule10()), 0.1);
});

it("orthographicElevation shows points that rise above the horizon", () => {
  const path = geoPath(unit()); // at 120°, visible if 1 + h / R > 1 / sin(120°)
  const h = R * (1 / Math.sin(Math.PI / 3) - 1);
  assert(path(point(120, 0, h * 1.001)));
  assert.strictEqual(path(point(120, 0, h * 0.999)), null);
  assert.strictEqual(path(point(120, 0)), null);
  assert.strictEqual(path(point(180, 0, 100 * R)), null);
  assert(path(point(60, 0, -1000)));
});

it("orthographicElevation takes rotation into account", () => {
  assert.strictEqual(geoPath(unit())(point(180, 0)), null);
  assert(geoPath(unit().rotate([180, 0]))(point(180, 0)));
});

it("orthographicElevation cuts elevated lines where they pass behind the sphere", () => {
  for (const l of [line([0, 0, R], [170, 0, R]), line([170, 0, R], [0, 0, R])]) {
    const [first, ...rest] = lines(unit(), l);
    assert.strictEqual(rest.length, 0);
    const end = l.coordinates[0][0] === 0 ? first[first.length - 1] : first[0];
    assertInDelta(end[0], 1); // occluded at the edge of the sphere, not at 90°
  }
});

it("orthographicElevation shows an arc whose ends are both hidden", () => {
  const result = lines(unit(), line([140, -60, 0], [140, 0, 2 * R], [140, 60, 0]));
  assert.strictEqual(result.length, 1);
  for (const p of [result[0][0], result[0][result[0].length - 1]]) assertInDelta(Math.hypot(...p), 1);
});

it("orthographicElevation splits an orbit that passes behind the sphere", () => {
  const orbit = line(...Array.from({length: 73}, (_, i) => [i * 5 - 180, 0, R]));
  const result = lines(unit(), orbit);
  assert.strictEqual(result.length, 1);
  assertInDelta(result[0][0][0], -1);
  assertInDelta(result[0][result[0].length - 1][0], 1);
});

it("orthographicElevation clips polygons to the facing hemisphere", () => {
  const ring = a => ({type: "Polygon", coordinates: [[[a, -5, R], [a, 5, R], [a + 10, 5, R], [a + 10, -5, R], [a, -5, R]]]});
  assert(geoPath(unit())(ring(0)));
  assert.strictEqual(geoPath(unit())(ring(100)), null);
});

it("orthographicElevation.radius sets the unit of elevation", () => {
  const p = unit();
  assert.strictEqual(p.radius(), R);
  assert.strictEqual(p.radius(6371), p);
  assertInDelta(p([90, 0, 6371])[0], 2);
  assert(geoPath(p)(point(120, 0, 6371)));
});

it("orthographicElevation.radius preserves custom clipping", () => {
  const p = unit().clipAngle(30).radius(1);
  assertInDelta(p.clipAngle(), 30);
  assert.strictEqual(geoPath(p)(point(60, 0, 1)), null);
});
