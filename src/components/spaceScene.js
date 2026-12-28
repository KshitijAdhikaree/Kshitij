import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { systems, kmPerUnit } from "./orbits";
import { minutesSinceJ2000 } from "./planetOrbits";
import { solarRenderer } from "./solarRenderer";
import { stellarMaterial } from "./bodySurface";
import { regionPreview, regionSky } from "./regionView";
import { AU, catalog } from "./universeCatalog";
import { coordinate, sector, constrain, planTransit, populate, transitFrame } from "./deepSpace";
import { spacewalkLimit, steerSuit } from "./spacewalk";
import { vehicleLimit, steerVehicle } from "./vehicleMotion";
import { cameraRange, chaseOffset, stoppingRange, vehicleFraming } from "./flightFraming";
import { capturePhoto, frameArrival } from "./arrivalPhoto";
import { fleet, suits } from "./flightOptions";
import {
  advanceJump,
  arrivalTitle,
  beginJump,
  captureField,
  chooseExit,
  crossing,
  frameJump,
  hullClearance,
  isHole,
  observation,
  threshold,
} from "./blackHoleJump";
import { jumpScenery } from "./jumpScenery";
import { singularity } from "./blackHole";
import { buildVehicle } from "./spaceVehicles";
import { lifeSupportPack } from "./lifeSupportPack";
import { estimateFlightSeconds } from "./spaceDistance";
import { flightController } from "./flightController";
import { flightAudio } from "./flightAudio";
import { cameraEffects, guides } from "./flightVisuals";
import { storage } from "./FlightSettings";
import * as T from "three";

function texture(size, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d"), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
function sky(density) {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = 4096);
  const height = (canvas.height = width / 2);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#03060e";
  ctx.fillRect(0, 0, width, height);

  // Scatter stars uniformly over the sky and compensate for polar stretching.
  const count = { Minimal: 950, Subtle: 3600, Dense: 12500 }[density];
  for (let i = 0; i < count; i++) {
    const latitude = Math.asin(2 * Math.random() - 1);
    const brightness = Math.random() ** 4;
    const radius = 0.65 + brightness * 0.65;
    ctx.globalAlpha = 0.19 + brightness * 0.55;
    ctx.fillStyle = i % 9 ? "#dbe7ff" : "#ffe6cd";
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * width,
      height * (0.5 - latitude / Math.PI),
      radius / Math.max(0.05, Math.cos(latitude)),
      radius,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
const bright = (color) => new T.MeshBasicMaterial({ color });
function glow(parent, map, color, size) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}
// NASA / Michael D. Carbajal, Extravehicular Mobility Unit.
// https://science.nasa.gov/3d-resources/extravehicular-mobility-unit/
function suit() {
  const pilot = new T.Group();
  const facing = new T.Group();
  pilot.add(facing);
  const models = [facing];
  const finishes = new Map();
  let backpack;
  let ride = 0,
    finish = 0;
  function getModel(vehicle) {
    if (!models[vehicle]) {
      models[vehicle] = buildVehicle(vehicle);
      models[vehicle].visible = false;
      pilot.add(models[vehicle]);
    }
    return models[vehicle];
  }
  function paint(index) {
    for (const [material, key] of finishes) material.color.set(suits[index][key]);
  }
  function equip(vehicle, suitIndex) {
    if (ride) models[ride].userData.thrust(0, 1, 0, true, 6);
    models[ride].visible = false;
    ride = vehicle;
    getModel(ride).visible = true;
    finish = suitIndex;
    paint(finish);
  }
  const motion = { value: new T.Vector3() };
  let disposed = false;
  function release(root) {
    const assets = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      assets.add(o.geometry);
      assets.add(o.material);
      for (const value of Object.values(o.material)) if (value?.isTexture) assets.add(value);
    });
    assets.forEach((asset) => asset.dispose());
  }
  new GLTFLoader().load("/astronaut-flight.glb", ({ scene: model }) => {
    if (disposed) {
      release(model);
      return;
    }
    model.updateMatrixWorld(true);
    const center = new T.Box3().setFromObject(model).getCenter(new T.Vector3());
    model.position.sub(center);
    backpack = lifeSupportPack(finishes);
    facing.add(model, backpack.pack);
    model.traverse((o) => {
      if (!o.isMesh) return;
      // The source GLB exports even the fabric and backpack as transmissive.
      const visor =
        finishes.get(o.material) === "glass" ||
        (o.material.transmission > 0 && o.material.transmission < 0.5);
      if (visor) finishes.set(o.material, "glass");
      else if (/lambert4SG/.test(o.material.name)) finishes.set(o.material, "trim");
      else if (/lambert2SG|jetpack2SG|lambert5SG/.test(o.material.name))
        finishes.set(o.material, "shell");
      o.material.transmission = 0;
      if (visor) {
        o.material.color.setHex(0xbc7529);
        o.material.metalness = 0.55;
        o.material.roughness = 0.23;
      }
      o.material.onBeforeCompile = (shader) => {
        shader.uniforms.flightMotion = motion;
        shader.vertexShader =
          "uniform vec3 flightMotion;" +
          "\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
 // Blend the boots and gloves more than the anchored torso.
 
 float limb = smoothstep(0.75,1.54,position.z);
 float side = smoothstep(-0.09,0.09,position.x)*2.0-1.0;
 float drift = sin(flightMotion.x*1.55 + side*1.65);
 transformed.y += limb*(0.09*drift+flightMotion.y*0.12);
 transformed.x += limb*(side*0.035-0.08*flightMotion.z);
 float arm = smoothstep(0.34,0.56,abs(position.x))*(1.0-limb);
 transformed.z += arm*(drift*0.045+side*flightMotion.z*0.065);
 `,
          );
      };
    });
    equip(ride, finish);
  });
  const local = new T.Vector3(),
    heading = new T.Euler(0, 0, 0, "YXZ"),
    inverse = new T.Quaternion();
  let lean = 0,
    bank = 0,
    rise = 0;
  function animate(position, velocity, dt, t, reduced, thrust, distance, pilotScale) {
    backpack?.fire(ride ? 0 : thrust, dt, t, reduced);
    // Keep the last course while hovering, even when the camera orbits.
    const speed = velocity.length();
    if (speed > (ride ? 0.08 : 0.015)) {
      const horizontal = Math.hypot(velocity.x, velocity.z);
      const response = ride ? fleet[ride].handling.turn + 1 : 4.5;
      const turn = reduced ? 1 : 1 - Math.exp(-response * dt);
      // Near vertical flight, tiny lateral changes shouldn't spin the suit.
      if (horizontal > speed * 0.025) {
        const angle = Math.atan2(-velocity.x, -velocity.z) - heading.y;
        heading.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * turn;
      }
      heading.x += (Math.atan2(velocity.y, horizontal) - heading.x) * turn;
    }
    pilot.quaternion.setFromEuler(heading);
    local
      .copy(velocity)
      .applyQuaternion(inverse.copy(pilot.quaternion).invert())
      .multiplyScalar(1 / (speed + (ride ? 1.5 : 2.4)))
      .clampLength(0, 1);
    const blend = 1 - Math.exp(-5 * dt);
    lean += (Math.max(0, -local.z) - lean) * blend;
    bank += (local.x - bank) * blend;
    rise += (local.y - rise) * blend;
    motion.value.set(t, lean, bank);
    pilot.position.copy(position);
    pilot.position.y -= (0.18 - 0.055 * Math.sin(t * 1.3)) * pilotScale;
    pilot.scale.setScalar(0.91 * pilotScale);
    if (ride) {
      pilot.rotateZ(reduced ? 0 : -fleet[ride].handling.bank * bank);
      models[ride].userData.thrust(thrust, dt, t, reduced, distance, pilotScale);
      return;
    }
    pilot.rotateY(-0.18 * bank);
    pilot.rotateX(-0.22 - 0.76 * lean + 0.22 * rise);
    pilot.rotateZ(-0.36 * bank + 0.035 * Math.sin(t));
    if (reduced) motion.value.setScalar(0);
  }
  return {
    pilot,
    heading,
    animate,
    equip,
    getModel,
    previewFinish(index) {
      paint(index ?? finish);
    },
    dispose() {
      disposed = true;
      pilot.removeFromParent();
      release(pilot);
    },
  };
}
// Reuse the flight renderer and geometry. Only the hovered or focused card
// needs new frames once the initial views have been drawn.
function createGallery(renderer, astronaut, worlds, light) {
  const stage = new T.Scene();
  const key = new T.DirectionalLight(0xfff3de, 2.7);
  const rim = new T.DirectionalLight(0x90cbff, 3.2);
  key.position.set(4, 5, -3);
  rim.position.set(-3, 2, 3);
  const fill = new T.HemisphereLight(0xffffff, 0x91aacc, 1.65);
  stage.add(key, rim, fill);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const copies = new Map();
  const frames = new WeakMap();
  let target, pixels, image;
  function draw(cards, now, reduced) {
    const destinations = cards.classList.contains("destinations");
    const buttons = destinations ? cards.querySelectorAll("button[data-visible]") : cards.children;
    let rendered = 0;
    for (const card of buttons) {
      const canvas = card.querySelector("canvas");
      const world = worlds[canvas.dataset.world];
      const vehicle = Number(canvas.dataset.vehicle);
      const suit = !world && !vehicle;
      const source = world || astronaut.getModel(vehicle);
      const region = world && catalog[world.name].type === "Region";
      if (world && !region && !world.children.length) populate(world, light, glow, singularity);
      if (!region && !source.children.length) continue;
      // Invalidate an early preview when its surface, clouds or rings finish loading.
      const version = world
        ? world.children.reduce(
            (sum, part) =>
              sum +
              (part.material?.map?.version || 0) +
              (part.material?.normalMap?.version || 0) +
              (part.material?.alphaMap?.version || 0),
            0,
          )
        : 0;
      const active = !reduced && card.matches(":hover, :focus-visible");
      const last = frames.get(canvas);
      if (
        last &&
        version === last.version &&
        active === last.active &&
        (!active || now - last.time < 65)
      )
        continue;
      const start = last?.active ? last.start : now;
      frames.set(canvas, { active, start, time: now, version });
      const { width, height } = canvas;
      if (!target) {
        target = new T.WebGLRenderTarget(width, height, {
          colorSpace: T.SRGBColorSpace,
          samples: 4,
        });
        pixels = new Uint8Array(width * height * 4);
        image = new ImageData(new Uint8ClampedArray(pixels.buffer), width, height);
      }
      if (!copies.has(source)) {
        const copy = region ? regionPreview(world.name) : source.clone();
        if (world && catalog[world.name].type === "Black hole") {
          const disk = copy.children[0].children[0];
          disk.material = disk.material.clone();
          disk.material.uniforms.skyMap.value = null;
          disk.material.uniforms.preview.value = true;
        }
        if (world) {
          copy.position.set(0, 0, 0);
          copy.scale.setScalar(1);
        } else {
          copy.traverse((part) => {
            if (part.isPointLight || part.name === "Suit exhaust" || part.name === "exhaust")
              part.visible = false;
          });
        }
        copy.visible = true;
        copies.set(source, copy);
      }
      const model = copies.get(source);
      stage.add(model);
      const spin = active ? (now - start) * 0.0009 : 0;
      fill.intensity = world ? 0.38 : 1.65;
      let angle = (vehicle ? [0, 0.86, 1.04, 1.32, 1.06][vehicle] : 1.05) + spin;
      let elevation = vehicle === 1 ? 0.32 : vehicle ? 0.53 : 0.08;
      camera.top = vehicle ? [0, 1.32, 1.56, 1.32, 1.52][vehicle] : 1.15;
      if (world) {
        // Rotate the surface independently so the tilted rings keep their silhouette.
        angle = world.name === "Uranus" ? 0.4 : 0.1;
        elevation = world.name === "Saturn" ? 0.31 : 0.12;
        const kind = catalog[world.name].type;
        if (region) elevation = 0.58;
        camera.top =
          { Saturn: 1.75, Uranus: 1.8, Sun: 1.53, "Gaia BH1": 1.84 }[world.name] ||
          (kind === "Black hole" ? 1.84 : 1.2);
        model.children[0].rotation.y = spin + (world.name === "Earth" ? 1.4 : 0);
        if (world.name === "Earth") model.children[1].rotation.y = 1.4 + spin * 1.08;
        if (!catalog[world.name].file) {
          model.rotation.y = spin;
          if (kind === "Black hole") {
            model.children[0].children[0].material.uniforms.phase.value = spin * 3;
            elevation = 0.12;
            camera.top = 1.38;
          }
          if (kind === "Comet") {
            model.rotation.y = 1.1;
            model.children[0].rotation.y = spin - 1.1;
          }
          if (kind === "Pulsar") {
            camera.top = 1.65;
            model.rotation.y = 0;
          }
        }
      }
      camera.position.set(Math.sin(angle), Math.tan(elevation), -Math.cos(angle)).setLength(7);
      camera.lookAt(0, 0, 0);
      camera.bottom = -camera.top;
      camera.right = (camera.top * width) / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      const alpha = renderer.getClearAlpha();
      if (suit) astronaut.previewFinish(Number(canvas.dataset.suit));
      renderer.setClearAlpha(0);
      renderer.setRenderTarget(target);
      renderer.render(stage, camera);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      renderer.setRenderTarget(null);
      renderer.setClearAlpha(alpha);
      if (suit) astronaut.previewFinish();
      stage.remove(model);
      canvas.getContext("2d").putImageData(image, 0, 0);
      if (destinations && ++rendered >= 3) break;
    }
  }
  return {
    draw,
    dispose() {
      target?.dispose();
      for (const [source, copy] of copies)
        if (catalog[source.name]?.type === "Black hole")
          copy.children[0].children[0].material.dispose();
        else if (catalog[source.name]?.type === "Region") {
          copy.children[0].geometry.dispose();
          copy.children[0].material.dispose();
        }
    },
  };
}
function ring(group, r, width, color) {
  return mesh(group, new T.TorusGeometry(r, width, 8, 96), bright(color));
}
function surfacePath(file, quality) {
  if (quality === "4K" && ["uranus", "neptune"].includes(file)) quality = "2K";
  return "/planets/" + quality.toLowerCase() + "_" + file + (quality === "2K" ? ".jpg" : ".webp");
}
function globe(name, loader, quality) {
  const g = new T.Group();
  const file =
    { Earth: "earth_daymap", Venus: "venus_atmosphere", "The Moon": "moon" }[name] ||
    name.toLowerCase();
  g.userData.file = file;
  const map = loader.load(surfacePath(file, quality));
  map.colorSpace = T.SRGBColorSpace;
  const sphere = new T.SphereGeometry(1, 96, 64);
  mesh(
    g,
    sphere,
    name === "Sun"
      ? stellarMaterial(map)
      : new T.MeshStandardMaterial({ map, roughness: 1 }),
  );
  if (name === "Earth") {
    const clouds = loader.load(surfacePath("earth_clouds", quality));
    mesh(
      g,
      sphere,
      new T.MeshStandardMaterial({
        alphaMap: clouds,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    ).scale.setScalar(1.014);
  }
  if (name === "Saturn") {
    const rings = new T.RingGeometry(1.18, 2.29, 192, 1);
    const p = rings.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i));
      rings.attributes.uv.setXY(i, (r - 1.18) / 1.11, 0.5);
    }
    const ringMap = loader.load("/planets/2k_saturn_ring_alpha.png");
    ringMap.colorSpace = T.SRGBColorSpace;
    mesh(
      g,
      rings,
      new T.MeshBasicMaterial({
        map: ringMap,
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    ).rotation.x = Math.PI / 2;
  }
  g.rotation.z = -T.MathUtils.degToRad(systems[name][5]);
  return g;
}
export function mount(canvas, view) {
  const renderer = new T.WebGLRenderer({
    logarithmicDepthBuffer: true,
    canvas,
    antialias: true,
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.07, 600000);
  let current = view.settings;
  scene.background = sky(current.stars);
  const effects = cameraEffects(renderer);
  view.audio = flightAudio(view);
  const controller = flightController(view, canvas.parentElement);
  const light = texture(128, (ctx, n) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(0.32, "#ffffff65");
    gradient.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, n, n);
  });
  const starlight = new T.PointLight(0xfff2dc, 2.65, 0, 0);
  const origin = new T.Vector3().fromArray(view.trip?.origin || [0, 0, 0]);
  const diskLight = new T.PointLight(0xffac63, 0, 90, 2);
  scene.add(diskLight);
  const rim = new T.DirectionalLight(0xa5cbff, 0.45);
  rim.position.set(3, 2, 4);
  const astronaut = suit();
  let ride = 0;
  view.equip = (vehicle, finish) => {
    ride = vehicle;
    astronaut.equip(vehicle, finish);
  };
  view.equip(view.ride ?? 0, view.finish ?? 0);
  const { pilot } = astronaut;
  // Nearby particles give forward motion parallax even against a distant sky.
  const dust = new T.BufferGeometry();
  const forward = new T.Vector3(0, 0, -1);
  const tracks = new Float32Array(180 * 6);
  for (let i = 0; i < tracks.length; i += 6) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.3 + Math.random() * 9;
    tracks[i] = tracks[i + 3] = Math.cos(angle) * radius;
    tracks[i + 1] = tracks[i + 4] = Math.sin(angle) * radius;
    tracks[i + 2] = Math.random() * 24 - 20;
  }
  const segments = new T.BufferAttribute(tracks, 3).setUsage(T.DynamicDrawUsage);
  dust.setAttribute("position", segments);
  const wake = new T.LineSegments(dust, new T.LineBasicMaterial({
    color: 0xaddfff, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }));
  wake.frustumCulled = false;
  scene.add(wake);
  scene.add(pilot, starlight, rim, new T.HemisphereLight(0xcae0ff, 0x554c79, 0.7));
  const updateRegions = regionSky(scene);

  const loader = new T.TextureLoader();
  const names = Object.keys(systems);
  const worlds = names.map((name) => {
    const body = catalog[name].file ? globe(name, loader, current.textures) : new T.Group();
    body.name = name;
    if (name === "Sun") glow(body, light, 0xff982d, 5);
    if (name === "Uranus")
      for (const r of [1.33, 1.4, 1.65]) ring(body, r, 0.004, 0x779ca9).rotation.x = Math.PI / 2;
    body.scale.setScalar(systems[name][0]);
    scene.add(body);
    return body;
  });
  populate(worlds[4], light, glow, singularity);
  const holes = worlds.filter(isHole);
  const sun = worlds[names.indexOf("Sun")];
  const stars = worlds.filter((body) => catalog[body.name].type === "Star");
  const isRegion = (body) => catalog[body.name].type === "Region";
  const obstacles = worlds.filter((body) => !isRegion(body));
  const solidBodies = worlds.filter((body) => catalog[body.name].radius > 0);
  const recentExits = [];
  let jump = null,
    backdrop;
  const gallery = createGallery(renderer, astronaut, worlds, light);
  const earth = worlds.find((b) => b.name === "Earth");
  const guide = guides(scene, worlds, sun, earth, view);
  const drawPlanets = solarRenderer(worlds, (body) => populate(body, light, glow, singularity));
  view.drawPlanets = (frame, state) => drawPlanets(renderer, frame, state);
  let generation = 0;
  function replaceTextures(quality) {
    const request = ++generation;
    function replace(material, slot, file) {
      const url = surfacePath(file, quality);
      loader.load(url, (map) => {
        if (request !== generation) return map.dispose();
        map.colorSpace = material[slot].colorSpace;
        map.version = material[slot].version + 1;
        material[slot].dispose();
        material[slot] = map;
      });
    }
    for (const body of worlds) {
      if (!body.userData.file) continue;
      replace(body.children[0].material, "map", body.userData.file);
      if (body === earth) replace(body.children[1].material, "alphaMap", "earth_clouds");
    }
  }
  // Rotation periods (hours), NASA Planetary Fact Sheet.
  const rotationHours = {
    Mercury: 1407.6,
    Venus: 5832.5,
    Earth: 23.9,
    "The Moon": 655.7,
    Mars: 24.6,
    Jupiter: 9.9,
    Saturn: 10.7,
    Uranus: 17.2,
    Neptune: 16.1,
    Sun: 609.12,
  };
  function rescale() {
    for (const body of worlds) {
      const radius = catalog[body.name].radius;
      body.scale.setScalar(
        radius && current.scale === "Realistic" ? radius / kmPerUnit : systems[body.name][0],
      );
    }
  }
  rescale();
  const beacons = worlds.map((body) =>
    glow(scene, light, body.name === "Sun" ? 0xffca82 : 0xc4dbff, 1),
  );
  let time = 0;
  function updateWorlds(orbitTime) {
    sun.position.copy(origin).negate();
    for (const body of worlds) {
      coordinate(body.name, orbitTime, origin, body.position);
      if (!body.children.length || isRegion(body)) continue;
      const spin = rotationHours[body.name];
      if (spin) body.children[0].rotation.y = (orbitTime * 2 * Math.PI) / (spin * 60);
      else if (catalog[body.name].type === "Black hole") {
        const uniforms = body.children[0].children[0].material.uniforms;
        uniforms.steps.value =
          current.quality === "Ultra" ? 96 : current.quality === "High" ? 68 : 54;
        uniforms.phase.value = time;
        uniforms.skyMap.value = scene.background;
      } else if (catalog[body.name].type === "Comet") {
        // The tail follows the Sun-comet axis, independent of nucleus spin.
        body.rotation.y = Math.atan2(body.position.x - sun.position.x, body.position.z - sun.position.z);
        body.children[0].rotation.y = orbitTime * 0.035;
      } else if (catalog[body.name].type === "Pulsar") {
        // Slow the sweep for readability and hold it still under reduced motion.
        body.children[0].rotation.y = time * 1.45;
      } else body.rotation.y = orbitTime * 0.035;
      if (body.name === "Earth") body.children[1].rotation.y = body.children[0].rotation.y * 1.08;
    }
  }
  const startedAt = view.trip?.epoch === "J2000" ? view.trip.time : minutesSinceJ2000();
  let simulationTime = startedAt;
  let liveClock = current.clock === 1 && view.trip?.liveClock !== false;
  updateWorlds(simulationTime);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const size = new T.Vector2();
  function resize() {
    const width = canvas.clientWidth || 1,
      height = canvas.clientHeight || 1;
    const ratio = { Low: 0.65, Medium: 0.9, High: 1.65, Ultra: 2.5 }[current.quality];
    renderer.setPixelRatio(
      Math.min(devicePixelRatio * (current.quality === "Ultra" ? 1.5 : 1), ratio),
    );
    renderer.setSize(width, height, false);
    size.set(width, height);
    camera.aspect = width / height;
    camera.fov = current.fov || (width < height ? 83 : 60);
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const position = worlds[0].position.clone().add(new T.Vector3(0, 6, 31)),
    velocity = new T.Vector3(),
    delta = new T.Vector3(),
    direction = new T.Vector3();
  let frame,
    last = 0,
    yaw = view.trip?.yaw ?? 0,
    pitch = view.trip?.pitch ?? -0.36,
    distance = view.trip?.distance ?? 6,
    goal = null,
    freeLook = false;
  let transit = null;
  // Start thrust behind the fading stars, then coast into manual flight.
  const coastDuration = 5500;
  let launchRemaining = 0;
  const launchOrigin = new T.Vector3();
  view.beginLaunch = (duration) => {
    if (goal || jump) return;
    launchRemaining = coastDuration + duration;
    view.launchOrigin = launchOrigin;
  };
  let flightDrive = null;
  const incoming = new T.Vector3(),
    arrivalOrigin = new T.Vector3();
  function takeOver() {
    launchRemaining = 0;
    if (view.target == null && !goal) return;
    goal = null;
    transit = null;
    flightDrive = null;
    velocity.setScalar(0);
    view.endFlight();
  }
  if (view.trip) {
    position.fromArray(view.trip.position);
    if (!view.trip.origin) position.z += 65;
    const saved = view.trip.scenery;
    const valid = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
    if (
      saved &&
      valid(saved.anchor, 3) &&
      valid(saved.rotation, 4) &&
      Number.isFinite(saved.seed)
    ) {
      backdrop = jumpScenery(scene);
      backdrop.place(
        {
          origin,
          position: new T.Vector3().fromArray(saved.anchor),
          seed: saved.seed,
          name: !saved.generated,
        },
        new T.Quaternion().fromArray(saved.rotation).normalize(),
        current.quality,
      );
    }
  }
  function updateRanges() {
    view.ranges = worlds.map((body) => position.distanceTo(body.position) * kmPerUnit);
  }
  updateRanges();
  // Keep the pilot-relative offsets before adding the enormous sector origin.
  // The main atlas needs heliocentric coordinates, the local chart does not.
  view.localSnapshot = () => ({
    yaw,
    velocity: velocity.toArray(),
    bodies: worlds.map(({ position: p, scale }) => ({
      x: p.x - position.x,
      y: p.y - position.y,
      z: p.z - position.z,
      radius: scale.x,
    })),
  });
  view.mapSnapshot = () => {
    const relative = (p) => p.clone().add(origin).toArray();
    const zero = new T.Vector3(),
      point = new T.Vector3();
    return {
      time: simulationTime,
      position: relative(position),
      velocity: velocity.toArray(),
      // Avoid cancellation of the inner planets when the pilot is billions of light-years away.
      bodies: worlds.map((body) => coordinate(body.name, simulationTime, zero, point).toArray()),
      ranges: worlds.map((body) => body.position.distanceTo(position) * kmPerUnit),
    };
  };
  function saveTrip() {
    if ((jump && !jump.landed) || !view.settings.resume || !view.settings.remember) return;
    if (holes.some((h) => position.distanceTo(h.position) < observation(h) - 0.025)) return;
    storage("trip", {
      scenery: backdrop?.snapshot(),
      origin: origin.toArray(),
      position: position.toArray(),
      yaw,
      pitch,
      distance,
      epoch: "J2000",
      liveClock,
      time: simulationTime,
      ride,
      finish: view.finish ?? 0,
      first: view.first ?? false,
    });
  }
  window.addEventListener("pagehide", saveTrip);
  const host = canvas.parentElement;
  const logo = new Image();
  logo.src = "/images/projects/lost-in-space-icon.svg";
  let pendingPhoto = null;
  let exitPhoto = null;
  let encodingPhoto = false;
  view.takePhoto = () =>
    new Promise((resolve, reject) => {
      if (pendingPhoto || encodingPhoto || view.fullMap) {
        reject(new Error("Camera unavailable"));
        return;
      }
      pendingPhoto = { resolve, reject };
    });
  let arrival = null;
  function setArrivalTitle(exit) {
    const title = arrivalTitle(exit, earth.position);
    const [label, name, range] = view.arrival.children;
    label.textContent = title.label;
    name.textContent = title.title;
    range.textContent = exit.name === "Earth" ? title.distance + "’s center" : title.distance;
  }
  function animateTitle(elapsed, remaining, quiet, opacity) {
    const smooth = T.MathUtils.smoothstep;
    const style = view.arrival.style;
    const enter = quiet ? 1 : smooth(elapsed, 0.2, 1.5);
    style.opacity = String(opacity * smooth(remaining, 0.65, 1.45));
    style.setProperty("--arrival-progress", String(enter));
    style.setProperty("--range-opacity", String(quiet ? 1 : smooth(elapsed, 0.8, 1.75)));
  }
  function dismissArrival() {
    arrival = null;
    delete host.dataset.autopilotArrival;
  }
  view.dismissArrival = dismissArrival;
  function stage(name) {
    view.cinematic = name;
    if (name && host.dataset.jump === name) return;
    if (name) host.dataset.jump = name;
    else delete host.dataset.jump;
  }
  view.skipReveal = (held = false) => {
    if (!jump || jump.time < jump.emerge) return false;
    if (!held && jump.skip == null && jump.end - jump.time > 0.5) jump.skip = jump.time;
    return true;
  };
  function startJump(hole, quiet) {
    exitPhoto = null;
    const rotation = new T.Quaternion().setFromEuler(astronaut.heading);
    const exit = chooseExit(worlds, rotation, simulationTime, recentExits);
    jump = beginJump(hole, position, camera, rotation, exit, quiet);
    stage("capture");
    touching = null;
    view.close();
    view.endFlight();
    view.telemetry = null;
    keys.clear();
    for (const pointer of pointers.values()) pointer.suppressed = true;
    controller.pulse(0.65, 240);
    if (!backdrop) backdrop = jumpScenery(scene);
  }
  function relocate() {
    const { exit, rotation } = jump;
    origin.copy(exit.origin);
    recentExits.unshift(exit.name || exit.origin.toArray());
    recentExits.length = Math.min(recentExits.length, 3);
    rescale();
    updateWorlds(simulationTime);
    backdrop.place(exit, rotation, current.quality);
    exitPhoto = exit;
    setArrivalTitle(exit);
    lastReadout = -Infinity;
    covered = 0;
    saveTrip();
  }
  const previousBody = new T.Vector3();
  const beforeFlightStep = new T.Vector3();
  let covered = 0;
  let flightTime = 0;
  let flightProgress = 0;
  let lastReadout = -Infinity;
  let touching = null;
  const keys = new Set(),
    pointers = new Map(),
    ray = new T.Raycaster();
  function look(dx, dy) {
    launchRemaining = 0;
    if (arrival) arrival.directed = false;
    freeLook = true;
    const { sensitivity, invertX, invertY } = view.settings;
    yaw -= dx * sensitivity * (invertX ? -1 : 1);
    pitch = T.MathUtils.clamp(pitch - dy * sensitivity * (invertY ? -1 : 1), -1.54, 1.54);
  }
  function down(e) {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const stick = e.pointerType !== "mouse" && e.clientX < canvas.clientWidth * 0.46;
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      stick,
      suppressed: !!jump && jump.time < jump.emerge,
      dx: 0,
      dy: 0,
      moved: false,
    });
  }
  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p || p.suppressed) return;
    p.dx = e.clientX - p.x;
    p.dy = e.clientY - p.y;
    if (Math.hypot(p.dx, p.dy) > 6) p.moved = true;
    if (jump) {
      if (p.moved) {
        p.suppressed = !view.skipReveal();
        p.lastX = e.clientX;
        p.lastY = e.clientY;
      }
      return;
    }
    if (p.stick && p.moved) takeOver();
    if (!p.stick && p.moved) look((e.clientX - p.lastX) * 0.006, (e.clientY - p.lastY) * 0.006);
    p.lastX = e.clientX;
    p.lastY = e.clientY;
  }
  function up(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (jump || !p || p.suppressed || p.moved || e.type !== "pointerup") return;
    view.close();
  }
  function wheel(e) {
    e.preventDefault();
    if (jump) return;
    if (arrival) arrival.directed = false;
    distance = T.MathUtils.clamp(distance + e.deltaY * 0.006, 3, 11);
  }
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Let the picker handle arrows and Escape before the scene handles shortcuts.
    if (e.target.matches?.("option")) return;
    if (
      e.target.matches?.("select") &&
      CSS.supports("selector(:open)") &&
      e.target.matches(":open")
    )
      return;
    if (e.key !== "Escape" && e.target.matches?.("input,select,textarea")) return;
    if (!e.repeat) view.audio.start();
    const k = e.key.toLowerCase();
    if (jump) {
      if (
        !e.repeat &&
        ["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(
          k,
        )
      )
        if (view.skipReveal()) keys.add(k);
      return;
    }
    if (e.repeat && !keys.has(k)) return;
    if (["w", "a", "s", "d", "q", "e"].includes(k)) takeOver();
    if (
      [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        "w",
        "a",
        "s",
        "d",
        "q",
        "e",
        "shift",
      ].includes(k)
    ) {
      e.preventDefault();
      keys.add(k);
    }
    if (e.repeat) return;
    if (k === "n" || k === "i") view.toggleMap();
    if (k === "m") view.toggleChart();
    if (k === "escape") view.close();
  }
  const release = (e) => keys.delete(e.key.toLowerCase());
  const clear = () => {
    launchRemaining = 0;
    keys.clear();
    pointers.clear();
    velocity.setScalar(0);
  };
  const events = {
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    pointercancel: up,
    lostpointercapture: up,
    wheel,
  };
  for (const [name, fn] of Object.entries(events)) canvas.addEventListener(name, fn);
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", release);
  window.addEventListener("blur", clear);
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  let nextFrame = 0,
    fpsStart = 0,
    frameCount = 0,
    savedAt = 0;
  const gravity = new T.Vector3();
  const outward = new T.Vector3();
  // Steer along the nearest blocking body's surface until the route clears.
  // This also lets a flight depart from the far side of a previous destination.
  function steerAroundBodies() {
    let nearest = position.distanceTo(goal.position);
    let obstacle;
    for (const body of obstacles) {
      if (
        body === goal ||
        (catalog[goal.name].km < 100000 && body.name === catalog[goal.name].parent)
      )
        continue;
      outward.subVectors(body.position, position);
      const ahead = outward.dot(direction);
      const radius = body.scale.x + Math.min(2.5, body.scale.x * 0.4);
      if (ahead <= 0 || ahead >= nearest || ahead > radius * 4) continue;
      if (outward.lengthSq() - ahead * ahead > radius * radius) continue;
      nearest = ahead;
      obstacle = body;
    }
    if (!obstacle) return;
    outward.subVectors(position, obstacle.position).normalize();
    direction.projectOnPlane(outward);
    if (direction.lengthSq() < 0.0001) direction.set(0, 1, 0).projectOnPlane(outward);
    if (direction.lengthSq() < 0.0001) direction.set(1, 0, 0).projectOnPlane(outward);
    direction.normalize().addScaledVector(outward, 0.25).normalize();
  }
  function draw(now) {
    if (view.photoOpen || encodingPhoto) {
      keys.clear();
      pointers.clear();
      last = now;
      frame = requestAnimationFrame(draw);
      return;
    }
    const s = view.settings;
    const controls = controller.read(now);
    const requested = worlds[view.target] ?? null;
    if (requested !== goal) {
      goal = requested;
      transit = goal ? planTransit(position.distanceTo(goal.position), view.drive, s.speed) : null;
      flightDrive =
        transit?.drive ??
        (goal && view.fromMap
          ? view.drive === "Auto" || !view.drive
            ? "Hyperdrive"
            : view.drive
          : null);
      if (transit) {
        incoming.subVectors(goal.position, position).normalize();
        arrivalOrigin.fromArray(sector(goal.name));
      }
      covered = 0;
      flightTime = 0;
      flightProgress = 0;
      lastReadout = -Infinity;
      freeLook = false;
      velocity.setScalar(0);
    }
    if (s !== current) {
      const old = current;
      current = s;
      if (s.quality !== old.quality || s.fov !== old.fov) resize();
      if (s.textures !== old.textures) replaceTextures(s.textures);
      if (s.stars !== old.stars) {
        scene.background.dispose();
        scene.background = sky(s.stars);
      }
      if (s.scale !== old.scale) rescale();
      nextFrame = 0;
    }
    if (s.cap && now < nextFrame - 0.75) {
      frame = requestAnimationFrame(draw);
      return;
    }
    if (s.cap) {
      const interval = 1000 / s.cap;
      nextFrame = (now - nextFrame >= interval ? now : nextFrame) + interval;
    }
    frameCount++;
    if (now - fpsStart >= 600) {
      if (view.fps && s.fps)
        view.fps.textContent = Math.round((frameCount * 1000) / (now - fpsStart)) + " FPS";
      frameCount = 0;
      fpsStart = now;
    }
    const dt = Math.min(0.06, (now - last) / 1000);
    const elapsed = last && now - last < 1000 ? (now - last) / 1000 : 0;
    last = now;
    const quiet = reduced.matches || s.motion;
    if (quiet || goal || jump || view.panel != null) launchRemaining = 0;
    if (!quiet) time += dt;
    const rateOfTime = view.mapClock?.speed ?? s.clock;
    if (view.mapClock?.sync) {
      liveClock = true;
      view.mapClock.sync = false;
    } else if (rateOfTime !== 1) liveClock = false;
    simulationTime = liveClock ? minutesSinceJ2000() : simulationTime + (elapsed * rateOfTime) / 60;
    // Keep the same relative position during close inspection and at launch.
    const anchor =
      (goal && goal.position.distanceTo(position) < goal.scale.x + 100 ? goal : null) ||
      touching ||
      worlds.find((b) => b.position.distanceTo(position) < b.scale.x + 7) ||
      (goal === null && !keys.size && !pointers.size && position.distanceTo(worlds[0].position) < 33
        ? worlds[0]
        : null);
    if (anchor) previousBody.copy(anchor.position);
    updateWorlds(simulationTime);
    if (anchor) position.add(delta.subVectors(anchor.position, previousBody));
    const cruise = (fleet[ride].speed * 1e6) / kmPerUnit;
    const tanHalfFov = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const fit = (body) => cameraRange(body.name, body.scale.x, camera.aspect, tanHalfFov);
    const stopAt = (body) =>
      isHole(body)
        ? observation(body)
        : Math.max(
            observation(body),
            stoppingRange(fit(body), view.first, Boolean(ride && catalog[body.name].radius)),
          );
    const targetRange = goal ? stopAt(goal) : 0;
    let boost = false,
      thrust = 0,
      warp = 0,
      phase = 0,
      gap = Infinity,
      topSpeed,
      minimum,
      rate;
    if (jump) {
      if (
        (!pendingPhoto || jump.fade > 0.5) &&
        !document.hidden &&
        advanceJump(jump, Math.min(0.32, elapsed), position, velocity)
      )
        relocate();
      if (jump.time >= jump.emerge) stage("reveal");
      else if (jump.fade >= 0.999) stage("blackout");
      thrust = jump.landed ? 0.25 * (1 - jump.reveal) : 1 - jump.entry;
      camera.rotation.set(pitch, yaw, 0, "YXZ");
    } else {
      const turn = axis("arrowright", "arrowleft") + controls.look[0],
        tilt = axis("arrowdown", "arrowup") + controls.look[1];
      if (turn || tilt) look(turn * dt * 1.55, tilt * dt * 1.55);
      if (goal && !freeLook) {
        delta.subVectors(goal.position, position).normalize();
        const angle = Math.atan2(-delta.x, -delta.z) - yaw;
        const factor = quiet ? 1 : 1 - Math.exp(-8 * dt);
        yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * factor;
        pitch += (Math.asin(delta.y) - pitch) * factor;
      }
      camera.rotation.set(pitch, yaw, 0, "YXZ");
      direction.set(
        axis("d", "a") + controls.move[0],
        axis("e", "q") + controls.rise,
        axis("s", "w") + controls.move[1],
      );
      boost = keys.has("shift") || controls.boost;
      for (const p of pointers.values())
        if (!p.suppressed && p.stick && p.moved) {
          direction.x += p.dx / 54;
          direction.z += p.dy / 54;
          boost ||= Math.abs(p.dy) > 115;
        }
      if (direction.lengthSq()) {
        if (arrival) arrival.directed = false;
        takeOver();
        if (touching === null) view.closeInfo();
      }
      // Slow proportionally on approach so no frame can skip over a body.

      let localScale = 1;
      for (const body of worlds) {
        if (isRegion(body) && body !== goal) continue;
        const clearance = position.distanceTo(body.position) - observation(body);
        if (clearance < gap) {
          gap = clearance;
          // A normal docking speed could cross a small moon in a single frame.
          localScale = Math.min(1, body.scale.x + Math.max(0, gap) * 0.5);
        }
      }
      topSpeed = cruise * s.speed * (boost ? 2 : 1);
      minimum = (12 + ride * 2) * s.speed;
      rate = (boost ? 2.7 : 1.55) * s.speed;
      const handling = fleet[ride].handling;
      const speedLimit = goal
        ? Math.min(topSpeed, Math.max(minimum, gap * rate))
        : handling
          ? vehicleLimit(handling, cruise, gap, s)
          : spacewalkLimit(gap, s);
      let limit = !goal && s.braking ? speedLimit * localScale : speedLimit;
      if (launchRemaining > 0) {
        // Count simulated flight time so a slow first frame cannot consume the launch.
        launchRemaining = Math.max(0, launchRemaining - dt * 1000);
        direction.z = -T.MathUtils.smoothstep(launchRemaining, 0, 1600);
        limit = Math.min(limit, 4.5 - 3.5 * T.MathUtils.smoothstep(launchRemaining - coastDuration, 0, 2500));
      }
      if (goal) {
        direction.subVectors(goal.position, position).normalize();
        if (position.distanceTo(goal.position) < targetRange) direction.negate();
        else steerAroundBodies();
      } else direction.clampLength(0, 1).applyQuaternion(camera.quaternion);
      thrust = direction.length() * (boost ? 2 : 1);
      if (transit) {
        const leg = transit;
        leg.elapsed += Math.min(0.5, elapsed);
        // Finish the drive at the viewing distance. Stopping short forces
        // a second launch from rest under the local flight controller.
        const { t, left, speed } = transitFrame(leg, targetRange);
        phase = t;
        warp = Math.sin(Math.PI * t) ** 2;
        covered = leg.length - left;
        origin.copy(arrivalOrigin);
        coordinate(goal.name, simulationTime, origin, position).addScaledVector(incoming, -left);
        if (left > 300000) {
          origin.add(position);
          position.setScalar(0);
        }
        updateWorlds(simulationTime);
        velocity.copy(incoming).multiplyScalar(speed);
        if (t === 1) {
          transit = null;
          velocity.setScalar(0);
        }
      } else {
        if (goal) {
          flightTime += dt;
          const remaining = Math.abs(position.distanceTo(goal.position) - targetRange);
          if (flightDrive) {
            phase = covered / Math.max(1, covered + remaining);
            warp = 0.55 * Math.sin(Math.PI * phase) ** 2;
          }
          const speed = T.MathUtils.damp(velocity.length(), limit, 7, dt);
          const approachSpeed = 4 * remaining + targetRange * 0.15;
          velocity
            .copy(direction)
            .multiplyScalar(Math.min(speed, approachSpeed, remaining / Math.max(dt, 1e-6)));
        } else if (handling) {
          steerVehicle(velocity, direction, handling, limit, boost, s, dt);
        } else {
          steerSuit(velocity, direction, limit, boost, s, dt);
        }
        if (s.gravity && !goal) {
          for (const body of obstacles) {
            if (isHole(body)) continue;
            gravity.subVectors(body.position, position);
            const radius = hullClearance(body.scale.x);
            const strength = Math.min(1, (radius * radius) / Math.max(1, gravity.lengthSq()));
            velocity.addScaledVector(
              gravity.normalize(),
              dt * strength * (handling ? Math.min(10, limit * 0.6) : 0.4 * s.speed),
            );
          }
        }
        // Leave room to coast down from boost. Inside a black hole's
        // capture zone the gravity model applies its own velocity cap.
        if (goal || gap >= -0.025) velocity.clampLength(0, goal ? limit : limit * 2);
        if (!goal) for (const hole of holes) captureField(hole, position, velocity, dt, boost);
        // Sweep the entire step so high-speed unassisted flight cannot tunnel through a planet.
        if (velocity.length() * dt > 1) {
          ray.set(position, delta.copy(velocity).normalize());
          for (const body of obstacles) {
            if (isHole(body)) continue;
            const along = direction.subVectors(body.position, position).dot(ray.ray.direction);
            if (along <= 0) continue;
            const r = hullClearance(body.scale.x);
            const chord = r * r - ray.ray.distanceSqToPoint(body.position);
            if (chord >= 0) velocity.clampLength(0, Math.max(0, along - Math.sqrt(chord)) / dt);
          }
        }
        // Exclude orbital drift while counting actual flight, including detours.
        if (goal) beforeFlightStep.copy(position);
        let step = dt,
          entered = null;
        if (!goal)
          for (const hole of holes) {
            const hit = crossing(position, velocity, dt, hole.position, threshold(hole));
            if (hit <= step) {
              step = hit;
              entered = hole;
            }
          }
        position.addScaledVector(velocity, step);
        if (entered) startJump(entered, quiet);
        if (goal) covered += beforeFlightStep.distanceTo(position);
        constrain(origin, position);
        if (position.length() > 300000) {
          origin.add(position);
          position.setScalar(0);
          updateWorlds(simulationTime);
        }
      }
      if (transit) thrust = 1 + warp;
      // Slide along the surface, without damage or resets.
      for (const body of worlds) {
        delta.subVectors(position, body.position);
        const clearance = observation(body);
        if (isHole(body) && goal !== body) {
          if (jump) continue;
          if (touching === body && delta.length() < clearance - 0.025) {
            touching = null;
          }
          continue;
        }
        const automatic = goal === body;
        // Announce a manual approach before contact, with a wider exit
        // threshold so hovering at the boundary doesn't replay the title.
        const approaching =
          !jump && !goal && !touching && delta.length() <= clearance + Math.min(1.25, body.scale.x);
        if (
          (automatic &&
            !transit &&
            Math.abs(delta.length() - targetRange) <= Math.min(0.01, targetRange * 0.002)) ||
          approaching
        ) {
          if (automatic) takeOver();
          touching = body;
          controller.pulse(0.32, 180);
          setArrivalTitle({ name: body.name, position });
          arrival = { body, time: 0, directed: !quiet, first: view.first };
          host.dataset.autopilotArrival = "true";
          if (isHole(body)) saveTrip();
        }
        if (!isRegion(body) && delta.length() < clearance) {
          delta.normalize();
          position.copy(body.position).addScaledVector(delta, clearance);
          velocity.addScaledVector(delta, -Math.min(0, velocity.dot(delta)));
        }
      }
      if (
        touching &&
        position.distanceTo(touching.position) >
          stopAt(touching) + Math.min(2, touching.scale.x * 2)
      ) {
        touching = null;
      }
    }
    backdrop?.update(origin, position, s.quality);
    updateRegions(position, sun.position);
    // Switch the light and flare together without moving the Sun's orbital origin.
    const localStar = stars.find((star) => star.position.distanceTo(position) < 550000) ?? sun;
    starlight.position.copy(localStar.position);
    starlight.color.set(catalog[localStar.name].surface === "red-dwarf" ? 0xffc49b : 0xfff2dc);
    diskLight.intensity = 0;
    let framingBody = goal || touching;
    let largest = 0;
    for (const [i, body] of worlds.entries()) {
      const marker = beacons[i];
      const range = position.distanceTo(body.position);
      if (!goal && !touching && body.scale.x > largest * range) {
        largest = body.scale.x / range;
        framingBody = body;
      }
      if (range < 90 && catalog[body.name].type === "Black hole") {
        diskLight.position.copy(body.position);
        diskLight.intensity = body.scale.x ** 2 * 9;
      }
      body.visible = range < (isRegion(body) ? 4000 : 550000);
      if (range < 4000 && !body.children.length) populate(body, light, glow, singularity);
      marker.visible =
        body.visible && !isRegion(body) && (range > body.scale.x * 150 || !body.children.length);
      marker.position.copy(body.position);
      marker.scale.setScalar(range * (body === goal ? 0.023 : 0.009));
    }
    if (now - lastReadout >= (goal ? 100 : 250)) {
      lastReadout = now;
      updateRanges();
      view.speed = velocity.length() * kmPerUnit;
      if (goal) {
        const remaining = Math.abs(position.distanceTo(goal.position) - targetRange);
        // Distance collapses logarithmically during a drive. Use its clock so
        // the slow final approach gets its full share of the progress bar.
        const eta = transit
          ? transit.duration - transit.elapsed
          : Math.max(
              estimateFlightSeconds(remaining, gap, velocity.length(), topSpeed, minimum, rate),
              // Time to brake at the local approach limit 4d + 0.15r.
              Math.log1p((4 * remaining) / (0.15 * targetRange)) / 4,
            );
        const progress = transit ? phase : flightTime / Math.max(0.001, flightTime + eta);
        flightProgress = Math.max(flightProgress, progress);
        view.telemetry = {
          index: worlds.indexOf(goal),
          progress: flightProgress,
          covered: covered * kmPerUnit,
          remaining: Math.max(0, remaining) * kmPerUnit,
          speed: view.speed,
          drive: flightDrive || (boost ? "Boost" : "Normal"),
          eta,
        };
        view.onTelemetry?.(view.telemetry);
      }
    }
    camera.position.copy(position);
    let pilotScale = 1;
    const subject = !jump && framingBody && !isHole(framingBody) ? framingBody : null;
    const framingRange = subject ? fit(subject) : 0;
    let proximity = subject
      ? 1 -
        T.MathUtils.smoothstep(
          position.distanceTo(subject.position),
          framingRange,
          framingRange * 4,
        )
      : 0;
    if (!view.first) {
      let chase;
      const closeChase = ride && !jump && (!proximity || catalog[subject.name].radius);
      if (closeChase) {
        const framing = vehicleFraming(solidBodies, position, camera.aspect, tanHalfFov, distance);
        chase = framing.chase;
        pilotScale = framing.scale;
        proximity = framing.proximity;
      } else {
        const boom = chaseOffset(framingRange);
        const cruiseChase = ride ? Math.max(3, distance * 0.83) : distance;
        chase = cruiseChase * ((boom * distance) / (6 * cruiseChase)) ** proximity;
        const pilotFraction = ride ? Math.min(0.17, 0.21 * camera.aspect) : 0.15;
        pilotScale = Math.min(0.75, boom * tanHalfFov * pilotFraction) ** proximity;
      }
      const lift = T.MathUtils.lerp(
        ride ? 0.345 : 0.14,
        (closeChase ? 0.87 : 0.7) * tanHalfFov,
        proximity,
      );
      delta.set(0, chase * lift, chase).applyQuaternion(camera.quaternion);
      ray.set(position, delta.clone().normalize());
      const nearby = obstacles.filter(
        (w) => w.position.distanceTo(position) < w.scale.x + distance + 2,
      );
      const obstruction = nearby.length
        ? ray.intersectObjects(
            nearby.map((w) => w.children[0]).filter((part) => part?.isMesh),
            false,
          )[0]
        : null;
      if (obstruction) delta.clampLength(0, Math.max(0, obstruction.distance - 0.35 * pilotScale));
      camera.position.add(delta);
      camera.rotateX(-T.MathUtils.lerp(ride ? 0.166 : 0, Math.atan(0.24 * tanHalfFov), proximity));
    }
    const near = Math.min(
      0.07 * pilotScale,
      subject && !isRegion(subject) ? position.distanceTo(subject.position) * 0.025 : 0.07,
    );
    if (camera.near !== near) {
      camera.near = Math.max(1e-7, near);
      camera.updateProjectionMatrix();
    }
    pilot.visible = !view.first && camera.position.distanceTo(position) > 1.5 * pilotScale;
    if (!quiet && boost && thrust && s.shake) {
      camera.rotateX(Math.sin(time * 43) * s.shake * 0.00008);
      camera.rotateZ(Math.sin(time * 31) * s.shake * 0.0001);
    }
    view.audio.mix(ride, thrust, warp, jump);
    const presentation = jump?.landed;
    if (presentation) {
      astronaut.heading.setFromQuaternion(jump.rotation, "YXZ");
      direction
        .set(0, 0, -1)
        .applyQuaternion(jump.rotation)
        .multiplyScalar(ride ? 1 : 0.2);
      diskLight.position.set(-3, 3, -4).applyQuaternion(jump.rotation).add(position);
      diskLight.intensity = 95 * (1 - T.MathUtils.smoothstep(jump.time, jump.end - 0.9, jump.end));
    }
    astronaut.animate(
      position,
      presentation ? direction : velocity,
      dt,
      time,
      quiet || presentation,
      thrust,
      distance,
      pilotScale,
    );
    if (view.launchOrigin) {
      camera.updateMatrixWorld();
      if (ride && pilot.visible) launchOrigin.copy(pilot.position).project(camera);
      else launchOrigin.setScalar(0);
      if (launchRemaining <= coastDuration) delete view.launchOrigin;
    }
    // Only the introductory flight gets star streaks. Manual thrust keeps the engine plumes.
    const flow = launchRemaining > 0 ? Math.min(1, velocity.length() / 4.5) : 0;
    wake.visible = Boolean(ride && !jump && flow > 0.02);
    if (wake.visible) {
      wake.position.copy(position);
      wake.quaternion.setFromUnitVectors(forward, delta.copy(velocity).normalize());
      wake.scale.setScalar(pilotScale);
      wake.material.opacity = 0.55 * flow * T.MathUtils.smoothstep(launchRemaining, 0, 1600);
      for (let i = 2; i < tracks.length; i += 6) {
        const z = tracks[i] + dt * flow * 12;
        tracks[i] = z > 4 ? z - 24 : z;
        tracks[i + 3] = tracks[i] - 0.34 * flow * T.MathUtils.smoothstep(tracks[i], -20, -13);
      }
      segments.needsUpdate = true;
    }
    if (arrival) {
      if (
        jump ||
        goal ||
        touching !== arrival.body ||
        (arrival.time > 0 && view.panel != null && !view.miniMap)
      )
        dismissArrival();
      else {
        if (!document.hidden) arrival.time += Math.min(elapsed, 0.32);
        const remaining = (quiet ? 4 : 6) - arrival.time;
        if (arrival.first !== view.first || quiet) arrival.directed = false;
        if (arrival.directed)
          frameArrival(camera, position, arrival.body, arrival.time, view.first);
        animateTitle(
          arrival.time,
          remaining,
          quiet,
          T.MathUtils.smoothstep(arrival.time, 0, quiet ? 0.34 : 1),
        );
        if (remaining <= 0.65) {
          dismissArrival();
        }
      }
    }
    if (jump) {
      frameJump(jump, camera, pilot, ride, view.first);
      if (jump.landed) {
        const skipFade =
          jump.skip == null ? 1 : 1 - T.MathUtils.smoothstep(jump.time - jump.skip, 0, 0.16);
        animateTitle(
          jump.time - jump.emerge,
          jump.end - jump.time,
          jump.quiet,
          (1 - jump.fade) * skipFade,
        );
      }
    }
    if (exitPhoto && (goal || touching || position.distanceTo(exitPhoto.position) > 10))
      exitPhoto = null;
    if (view.gallery) gallery.draw(view.gallery, now, quiet);
    camera.updateMatrixWorld();
    // The full map uses this renderer for the planet layer while physics stays live.
    if (!view.fullMap) {
      const blur = quiet || jump ? 0 : Math.min(0.11, (velocity.length() / cruise) * 0.07);
      const drawScene = (lens) =>
        effects.draw(scene, lens, localStar, s, blur, quiet ? 0 : warp, jump, flightDrive, phase);
      // A shutter press during the black hole blackout waits for a visible frame.
      if (pendingPhoto && (!jump || jump.fade <= 0.5)) {
        const { resolve, reject } = pendingPhoto;
        pendingPhoto = null;
        const body = jump
          ? jump.landed
            ? jump.exit
            : jump.body
          : touching ||
            exitPhoto ||
            holes.find((hole) => position.distanceTo(hole.position) <= observation(hole));
        const location = goal || !body || body === earth ? { position } : body;
        const title = arrivalTitle(location, earth.position);
        const name = goal
          ? "En route to " + goal.name
          : body
            ? body.name || title.title
            : position.distanceTo(sun.position) <= 35 * AU
              ? "Solar System"
              : "Deep space";
        const range = !goal && body === earth ? title.distance + "’s center" : title.distance;
        encodingPhoto = true;
        capturePhoto(renderer, camera, logo, name, range, (lens) => {
          guide.draw(lens, size, goal, simulationTime, true);
          drawScene(lens);
        })
          .then(resolve, reject)
          .finally(() => {
            encodingPhoto = false;
          });
      }
      if (!jump) guide.draw(camera, size, goal, simulationTime);
      drawScene(camera);
      if (view.sceneReady) {
        const ready = view.sceneReady;
        delete view.sceneReady;
        ready();
      }
    }
    if (jump && (jump.time >= jump.end || (jump.skip != null && jump.time - jump.skip >= 0.42))) {
      jump = null;
      stage(null);
      velocity.setScalar(0);
    }
    if (now - savedAt > 2000) {
      saveTrip();
      savedAt = now;
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame((now) => {
    try {
      draw(now);
    } catch (error) {
      view.sceneFailed?.();
    }
  });
  return () => {
    cancelAnimationFrame(frame);
    pendingPhoto?.reject(new Error("Flight ended"));
    delete view.takePhoto;
    delete view.mapSnapshot;
    delete view.localSnapshot;
    generation++;
    saveTrip();
    window.removeEventListener("pagehide", saveTrip);
    stage(null);
    delete view.skipReveal;
    delete view.beginLaunch;
    delete view.launchOrigin;
    dismissArrival();
    delete view.dismissArrival;
    backdrop?.dispose();
    controller.dispose();
    view.audio.dispose();
    effects.dispose();
    guide.dispose();
    delete view.drawPlanets;
    drawPlanets.dispose();
    gallery.dispose();
    astronaut.dispose();
    observer.disconnect();
    for (const [name, fn] of Object.entries(events)) canvas.removeEventListener(name, fn);
    window.removeEventListener("keydown", key);
    window.removeEventListener("keyup", release);
    window.removeEventListener("blur", clear);
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.normalMap?.dispose();
      o.material?.alphaMap?.dispose();
      o.material?.dispose();
    });
    scene.background.dispose();
    light.dispose();
    renderer.dispose();
  };
}
