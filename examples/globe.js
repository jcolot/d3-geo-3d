// Renders the frames of img/globe.gif. Usage, from the root of the repository:
//   node examples/globe.js frames
//   ffmpeg -framerate 20 -i frames/%03d.png -vf "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none" -y img/globe.gif
//   gifsicle -O3 -b img/globe.gif
import {mkdirSync, readFileSync, writeFileSync} from "fs";
import {join} from "path";
import process from "process";
import canvas from "canvas";
import {feature} from "topojson-client";
import {geoGraticule10, geoInterpolate, geoOrthographicElevation, geoPath, geoRotation} from "../src/index.js";

const size = 480, frames = 160;
const directory = process.argv[2] || "frames";
const world = JSON.parse(readFileSync("node_modules/world-atlas/world/110m.json", "utf-8"));
const land = feature(world, world.objects.land);
const graticule = geoGraticule10();

// Orbits are fixed in space while the globe turns: {color, elevation, turns, position}.
const orbits = [
  {color: "#d62728", elevation: 2e6, turns: 2, position: geoRotation([40, 0, 60])},
  {color: "#1f77b4", elevation: 3e6, turns: -1, position: geoRotation([0, 0, -25])}
];

// Flights are attached to the ground, and rise in proportion to their length.
const flights = [
  [[2, 48], [140, 35], 1.5e6],
  [[-74, 41], [2, 48], 8e5],
  [[-47, -23], [18, -34], 8e5],
  [[151, -34], [-118, 34], 1.6e6]
].map(([a, b, height]) => {
  const at = geoInterpolate(a, b);
  return line(64, t => [...at(t), height * Math.sin(Math.PI * t)]);
});

function line(n, f) {
  return {type: "LineString", coordinates: Array.from({length: n + 1}, (_, i) => f(i / n))};
}

mkdirSync(directory, {recursive: true});

for (let frame = 0; frame < frames; ++frame) {
  const time = frame / frames, angle = time * 360;
  const context = canvas.createCanvas(size, size).getContext("2d");
  const projection = geoOrthographicElevation()
    .scale(size * 0.32)
    .translate([size / 2, size / 2])
    .rotate([angle, -20]);
  const path = geoPath(projection, context).pointRadius(5);

  const draw = (object, {fill, stroke, width = 1}) => {
    context.beginPath();
    path(object);
    if (fill) context.fillStyle = fill, context.fill();
    if (stroke) context.strokeStyle = stroke, context.lineWidth = width, context.stroke();
  };

  context.fillStyle = "#fff";
  context.fillRect(0, 0, size, size);
  draw({type: "Sphere"}, {fill: "#e3eef7"});
  draw(graticule, {stroke: "#c5d3e0", width: 0.5});
  draw(land, {fill: "#8fb08c"});
  draw({type: "Sphere"}, {stroke: "#667"});
  for (const flight of flights) draw(flight, {stroke: "#e8850c", width: 2});

  for (const {color, elevation, turns, position} of orbits) {
    const at = t => {
      const [lambda, phi] = position([t * 360 - 180, 0]);
      return [lambda - angle, phi, elevation]; // cancel the rotation of the globe
    };
    draw(line(180, at), {stroke: color, width: 1.5});
    draw({type: "Point", coordinates: at(time * turns)}, {fill: color});
  }

  writeFileSync(join(directory, `${String(frame).padStart(3, "0")}.png`), context.canvas.toBuffer());
}
