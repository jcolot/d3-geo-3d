import assert from "node:assert";
import {it} from "vitest";
import {geoAlbersUsa, geoMercator, geoPath, geoProjection} from "d3-geo";

const degrees = 180 / Math.PI;

// Returns the [longitude, latitude, elevation] passed to the raw projection.
function project(object, configure = p => p) {
  const points = [];
  const projection = configure(geoProjection((lambda, phi, h) => {
    points.push([lambda * degrees, phi * degrees, h]);
    return [lambda, phi];
  }).precision(0));
  points.length = 0; // ignore calls made while configuring
  geoPath(projection)(object);
  return points;
}

function assertInDelta(actual, expected, delta = 1e-3) {
  assert(Math.abs(actual - expected) <= delta, `${actual} should be within ${delta} of ${expected}`);
}

const raised = (lambda, phi, h) => [lambda * (1 + h), phi * (1 + h)];
const line = (...coordinates) => ({type: "LineString", coordinates});
const polygon = (...coordinates) => ({type: "Polygon", coordinates: [coordinates]});
const clip45 = p => p.clipAngle(45);

it("projection(point) passes elevation to the raw projection", () => {
  const p = geoProjection(raised).scale(1).translate([0, 0]);
  assertInDelta(p([10, 20, 1])[0], 20 / degrees, 1e-9);
  assertInDelta(p.rotate([5, 0])([10, 20, 1])[0], 30 / degrees, 1e-9);
});

it("projection(point) and projection.stream default elevation to zero", () => {
  const p = geoProjection(raised);
  assert.deepStrictEqual(p([10, 20]), p([10, 20, 0]));
  assert.deepStrictEqual(project({type: "Point", coordinates: [0, 0]}), [[0, 0, 0]]);
});

it("projection.invert and projection.center return two-element arrays", () => {
  const p = geoMercator();
  assert.strictEqual(p.invert(p([10, 20, 30])).length, 2);
  assert.deepStrictEqual(p.center(), [0, 0]);
  assert.strictEqual(p.center([1, 2]).center().length, 2);
});

it("antimeridian clipping interpolates elevation along lines", () => {
  const h = project(line([170, 0, 0], [-170, 0, 100])).map(p => p[2]);
  assert.strictEqual(h.length, 4);
  [0, 50, 50, 100].forEach((e, i) => assertInDelta(h[i], e));
});

it("antimeridian clipping interpolates elevation across a pole", () => {
  const h = project(line([0, 80, 0], [180, 70, 90])).map(p => p[2]);
  assertInDelta(h[0], 0);
  assertInDelta(h[1], 30);
  assertInDelta(h[h.length - 1], 90);
});

it("circle clipping interpolates elevation when leaving and entering", () => {
  const out = project(line([0, 0, 0], [90, 0, 100]), clip45);
  assertInDelta(out[out.length - 1][0], 45);
  assertInDelta(out[out.length - 1][2], 50);
  const into = project(line([90, 0, 100], [0, 0, 0]), clip45);
  assertInDelta(into[0][2], 50);
});

it("circle clipping interpolates elevation when both ends are hidden", () => {
  const h = project(line([-60, 0, 0], [60, 0, 120]), clip45).map(p => p[2]).sort((a, b) => a - b);
  assert.strictEqual(h.length, 2);
  assertInDelta(h[0], 15);
  assertInDelta(h[1], 105);
});

it("clipping a polygon of constant elevation preserves it on every point", () => {
  const ring = (a, b) => polygon([a, -10, 100], [a, 10, 100], [b, 10, 100], [b, -10, 100], [a, -10, 100]);
  for (const points of [project(ring(170, -170)), project(ring(0, 90), clip45), project(ring(0, 20))]) {
    assert(points.length > 0);
    points.forEach(p => assertInDelta(p[2], 100));
  }
});

it("clipping a polygon interpolates elevation along the clip edge", () => {
  const points = project(polygon([0, -10, 0], [0, 10, 100], [90, 10, 100], [90, -10, 0], [0, -10, 0]), clip45);
  const edge = points.filter(p => p[0] > 40 && p[1] > -13 && p[1] < 13).sort((a, b) => a[1] - b[1]);
  assert(edge.length > 5);
  for (let i = 1; i < edge.length; ++i) assert(edge[i][2] > edge[i - 1][2]);
  assertInDelta(edge.find(p => Math.abs(p[1]) < 1e-3)[2], 50, 1);
});

it("albersUsa accepts points with elevation", () => {
  const p = geoAlbersUsa();
  assert.deepStrictEqual(p([-122, 37, 1000]), p([-122, 37]));
  const points = [];
  const sink = {point: (x, y) => points.push([x, y])};
  p.stream(sink).point(-122, 37, 1000);
  assert.deepStrictEqual(points, [p([-122, 37])]);
});
