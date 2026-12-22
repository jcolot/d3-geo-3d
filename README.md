# d3-geo-3d

<p align="center">
  <a href="https://d3js.org">
    <img src="https://github.com/d3/d3/raw/main/docs/public/logo.svg" width="180" height="180" alt="D3 Logo">
  </a>
</p>

<p align="center">
  <b>Experimental fork of <a href="https://github.com/d3/d3-geo">d3-geo</a> passing elevation parameter from geojson to the raw projection</b>
</p>
<p align="center">
  <em>Project and manipulate 3D geographic data: <code>[longitude, latitude, elevation]</code></em>
</p>

<p align="center">
  <img src="img/globe.gif" width="480" height="480" alt="A rotating globe with two satellite orbits and several flight arcs, which disappear only where the globe covers them">
</p>
<p align="center">
  <sub>Made with <code>geoOrthographicElevation</code>: see <a href="examples/globe.js">examples/globe.js</a></sub>
</p>

---

> ⚠️ <b>Status:</b> Work in progress — APIs may change. Not an official D3 package.

---

## Installation

```bash
npm install d3-geo-3d
```

## Usage

```js
import { geoOrthographicElevation, geoPath } from "d3-geo-3d";

const projection = geoOrthographicElevation().rotate([-10, -20]);
const path = geoPath(projection);

// Elevations are in meters by default.
path({
  type: "LineString",
  coordinates: [[0, 0, 0], [60, 20, 2000000], [130, 10, 0]]
});
```

### geoOrthographicElevation()

An orthographic projection that raises points above the globe and hides what is behind it. Elevated points and lines stay visible beyond the horizon until the globe covers them, and lines are cut exactly there.

- `projection.radius([radius])` gets or sets the radius of the globe, in the unit of your elevations. It defaults to 6371000, for meters; use 6371 for kilometers.
- Polygons are always clipped to the facing hemisphere, whatever their elevation.
- Calling `clipAngle` or `preclip` replaces the horizon visibility.
- `projection.invert` assumes the point is on the surface.

### geoPerspectiveElevation()

Like `geoOrthographicElevation`, but seen from a finite distance, as a camera would: nearer things look larger, and less than half of the globe is visible. It also has `projection.radius`, and the same notes apply.

- `projection.distance([distance])` gets or sets the distance from the center of the globe to the viewer, in globe radii. It must be greater than 1, and defaults to 2. The larger it is, the closer the result is to `geoOrthographicElevation`.
- The scale applies at the center of the globe, so changing the distance keeps the size of what is there.
- Points and lines beside or behind the viewer are hidden. Polygons must be lower than the viewer.

To add stars, which are infinitely far away, draw them first with `geoGnomonic`: see [examples/stars.js](examples/stars.js).

### Your own projection

The raw projection receives elevation as its third argument:

```js
import { geoProjection } from "d3-geo-3d";

// lambda and phi are in radians; h is the elevation, exactly as in the GeoJSON.
const projection = geoProjection((lambda, phi, h) => [lambda, phi + h / 6371000]);
```

---

## What’s Different from d3-geo?

- **Elevation parameter:** Coordinates may be `[λ, φ, h]`. The elevation `h` is passed unchanged, in whatever unit your data uses, as the third argument of the raw projection. It defaults to 0.
- **Where elevation applies:** `geoOrthographicElevation`, `geoPerspectiveElevation` and your own raw projections use it. The projections inherited from d3-geo (`geoMercator`, `geoOrthographic`, etc.) ignore it.
- **Clipping:** Elevation is interpolated where lines and polygons are cut by the antimeridian or a clip circle, and along the resulting polygon edges. With `clipAngle`, visibility is tested at the surface, so a high point beyond the clip circle is hidden; `geoOrthographicElevation` and `geoPerspectiveElevation` take height into account.
- **Two-dimensional output:** Projected points are `[x, y]`, and `projection.invert` returns `[λ, φ]` without elevation.
- **Compatibility:** Works with existing D3 workflows, but experimental.

---

## Resources

- [Original d3-geo Documentation](https://github.com/d3/d3-geo)
- [Original d3-geo Examples](https://observablehq.com/@d3/geo-projection)
- [This fork on GitHub](https://github.com/jcolot/d3-geo-3d)
- [Releases of d3-geo-3d](https://github.com/jcolot/d3-geo-3d/releases)

---

## Acknowledgments

This project is a fork of [d3-geo](https://github.com/d3/d3-geo) by Mike Bostock.  
All credit for the original design belongs to the D3 contributors.  
This fork is maintained by Julien Colot.
