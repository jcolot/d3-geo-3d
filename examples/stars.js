// Renders the frames of img/stars.gif. Usage, from the root of the repository:
//   node examples/stars.js frames
//   ffmpeg -framerate 10 -i frames/%03d.png -vf "split[a][b];[a]palettegen=max_colors=32[p];[b][p]paletteuse=dither=none" -y img/stars.gif
//   gifsicle -O3 -b img/stars.gif
//
// The globe, the orbits and the stars are seen by the same camera, which turns
// around the Earth. Stars are at infinity, so they are directions rather than
// elevated points: they are drawn first, with a gnomonic projection that looks
// past the globe and has the focal length of the camera. The globe covers them.
//
// examples/stars.json holds the stars brighter than magnitude 5.5 of the Yale
// Bright Star Catalogue, 5th edition (Hoffleit & Warren 1991, VizieR V/50), as
// [right ascension, declination, magnitude, B-V], J2000, in degrees.
import {mkdirSync, readFileSync, writeFileSync} from "fs";
import {join} from "path";
import process from "process";
import canvas from "canvas";
import {feature} from "topojson-client";
import {geoGnomonic, geoPath, geoPerspectiveElevation, geoRotation} from "../src/index.js";

const size = 480, frames = 160, tilt = -20;

// From the center of the Earth to the camera, in Earth radii. The closer it is, the
// more the near side of the orbits is magnified, and the more they seem to swing.
const distance = 4;

// The focal length in pixels that gives the outline of the globe a radius of 140.
const focal = 140 * Math.sqrt(distance * distance - 1);
const directory = process.argv[2] || "frames";
const world = JSON.parse(readFileSync("node_modules/world-atlas/world/110m.json", "utf-8"));
const land = feature(world, world.objects.land);

// At sidereal time 0, the right ascension of a star is the longitude below it.
const stars = JSON.parse(readFileSync("examples/stars.json", "utf-8")).map(([ra, dec, magnitude, bv]) => ({
  point: {type: "Point", coordinates: [ra, dec]},
  radius: Math.max(0.5, 2.6 - 0.42 * magnitude),
  opacity: Math.min(1, 1.25 - 0.15 * magnitude),
  color: bv < 0 ? "#a9c4ff" : bv < 0.4 ? "#e6ecff" : bv < 0.9 ? "#fff6e0" : bv < 1.4 ? "#ffd9a0" : "#ffb27a"
}));

const orbits = [
  {color: "#ff5a5a", elevation: 1e6, turns: 2, position: geoRotation([40, 0, 60])},
  {color: "#4db2ff", elevation: 2e6, turns: -1, position: geoRotation([0, 0, -25])}
];

mkdirSync(directory, {recursive: true});

for (let frame = 0; frame < frames; ++frame) {
  const time = frame / frames, angle = time * 360;
  const context = canvas.createCanvas(size, size).getContext("2d");
  const center = [size / 2, size / 2];
  const globe = geoPerspectiveElevation().distance(distance).scale(focal / (distance - 1)).translate(center).rotate([angle, tilt]);

  // The gnomonic projection faces the center of its map, here the point of the sky
  // behind the globe. Turning by 180° reverses the tilt, and swaps left and right.
  const sky = geoGnomonic().scale(focal).translate(center).rotate([angle + 180, -tilt]).reflectX(true).clipAngle(60);

  const path = geoPath(globe, context).pointRadius(5);
  const skyPath = geoPath(sky, context);

  const draw = (object, {fill, stroke, width = 1}) => {
    context.beginPath();
    path(object);
    if (fill) context.fillStyle = fill, context.fill();
    if (stroke) context.strokeStyle = stroke, context.lineWidth = width, context.stroke();
  };

  context.fillStyle = "#070a14";
  context.fillRect(0, 0, size, size);
  for (const {point, radius, opacity, color} of stars) {
    context.beginPath();
    skyPath.pointRadius(radius)(point);
    context.globalAlpha = opacity;
    context.fillStyle = color;
    context.fill();
  }
  context.globalAlpha = 1;

  draw({type: "Sphere"}, {fill: "#fff"});
  draw(land, {fill: "#000"});
  draw({type: "Sphere"}, {stroke: "#889"}); // separates the land from the sky

  for (const {color, elevation, turns, position} of orbits) {
    const at = t => [...position([t * 360 - 180, 0]), elevation];
    draw({type: "LineString", coordinates: Array.from({length: 181}, (_, i) => at(i / 180))}, {stroke: color, width: 1.5});
    draw({type: "Point", coordinates: at(time * turns)}, {fill: color});
  }

  writeFileSync(join(directory, `${String(frame).padStart(3, "0")}.png`), context.canvas.toBuffer());
}
