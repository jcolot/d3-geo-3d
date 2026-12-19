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

---

> ⚠️ <b>Status:</b> Work in progress — APIs may change. Not an official D3 package.

---

## Installation

```bash
npm install d3-geo-3d
```

## Usage

```js
import { geoPath, geoProjection } from "d3-geo-3d";

const earthRadius = 6371000; // meters

// A raw orthographic projection that raises points above the sphere.
// lambda and phi are in radians; h is the elevation, exactly as in the GeoJSON.
function orthographicElevationRaw(lambda, phi, h) {
  const r = 1 + h / earthRadius;
  return [r * Math.cos(phi) * Math.sin(lambda), r * Math.sin(phi)];
}

const projection = geoProjection(orthographicElevationRaw)
  .scale(250)
  .clipAngle(90);

projection([10, 20, 400000]); // [x, y]

geoPath(projection)({
  type: "LineString",
  coordinates: [[0, 0, 0], [40, 20, 400000]]
});
```

---

## What’s Different from d3-geo?

- **Elevation parameter:** Coordinates may be `[λ, φ, h]`. The elevation `h` is passed unchanged, in whatever unit your data uses, as the third argument of the raw projection. It defaults to 0.
- **Custom raw projections only:** The built-in projections (`geoMercator`, `geoOrthographic`, etc.) ignore elevation. Write a raw projection, as above, to use it.
- **Clipping:** Elevation is interpolated where lines and polygons are cut by the antimeridian or a clip circle, and along the resulting polygon edges. Visibility is still tested at the surface, so a high point beyond the clip circle is hidden.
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
