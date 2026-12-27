import * as T from "three";
import { catalog } from "./universeCatalog";
import { systems } from "./orbits";

export function guides(scene, worlds, sun, earth, view) {
  const orbits = new T.Group();
  const sky = new T.Group();
  scene.add(orbits, sky);
  const line = new T.LineBasicMaterial({
    color: 0x91baff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  for (const world of worlds) {
    const radius = systems[world.name][1];
    if (!radius) continue;
    const points = [];
    for (let i = 0; i < 2048; i++) {
      const angle = (i * Math.PI) / 1024;
      points.push(new T.Vector3(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
    }
    const path = new T.LineLoop(new T.BufferGeometry().setFromPoints(points), line);
    path.name = world.name;
    path.userData.center = worlds.find((w) => w.name === catalog[world.name].parent) || sun;
    orbits.add(path);
  }

  const abort = new AbortController();
  let loading = false;
  function loadSky() {
    loading = true;
    fetch("/planets/constellations.lines.json", { signal: abort.signal })
      .then((response) => response.json())
      .then(({ features }) => {
        if (abort.signal.aborted) return;
        const stars = [],
          lines = [];
        for (const feature of features) {
          for (const chain of feature.geometry.coordinates) {
            let previous;
            for (const [ra, dec] of chain) {
              const point = new T.Vector3().setFromSphericalCoords(
                410000,
                T.MathUtils.degToRad(90 - dec),
                T.MathUtils.degToRad(180 - ra),
              );
              if (previous) lines.push(previous, point);
              stars.push(point);
              previous = point;
            }
          }
        }
        sky.add(
          new T.LineSegments(
            new T.BufferGeometry().setFromPoints(lines),
            new T.LineBasicMaterial({
              color: 0x93bffa,
              transparent: true,
              opacity: 0.24,
              depthWrite: false,
            }),
          ),
        );
        sky.add(
          new T.Points(
            new T.BufferGeometry().setFromPoints(stars),
            new T.PointsMaterial({
              size: 2,
              sizeAttenuation: false,
              color: 0xe3eeff,
              transparent: true,
              opacity: 0.85,
            }),
          ),
        );
      })
      .catch(() => {
        sky.visible = false;
      });
  }
  const point = new T.Vector3();
  function draw(camera, size, goal) {
    const s = view.settings;
    orbits.visible = s.paths;
    if (s.paths)
      for (const path of orbits.children) path.position.copy(path.userData.center.position);
    sky.visible = s.constellations;
    if (sky.visible && !loading) loadSky();
    sky.position.copy(camera.position);
    if (!view.labels) return;
    view.labels.hidden = !s.labels;
    if (!s.labels) return;
    const placed = [];
    const sorted = worlds
      .slice()
      .sort((a, b) =>
        a === goal
          ? -1
          : b === goal
            ? 1
            : camera.position.distanceToSquared(a.position) -
              camera.position.distanceToSquared(b.position),
      );
    for (const body of sorted) {
      const node = view.labels.children[worlds.indexOf(body)];
      if (!body.visible) {
        node.hidden = true;
        continue;
      }
      point.copy(body.position).project(camera);
      const x = ((point.x + 1) * size.x) / 2;
      const radius =
        (body.scale.x * size.y * camera.projectionMatrix.elements[5]) /
        (2 * camera.position.distanceTo(body.position));
      let y = ((1 - point.y) * size.y) / 2 - Math.min(radius, size.y * 0.26) - 10;
      for (const other of placed)
        if (Math.abs(x - other.x) < 84 && Math.abs(y - other.y) < 26) y = other.y - 27;
      node.hidden =
        point.z > 1 || point.z < -1 || x < 34 || x > size.x - 34 || y < 28 || y > size.y;
      if (node.hidden) continue;
      placed.push({ x, y });
      node.style.left = Math.round(x) + "px";
      node.style.top = Math.round(y) + "px";
      node.style.color = body === goal ? "#ffbb91" : "";
    }
  }
  return { draw, dispose: () => abort.abort() };
}

// A single optional screen pass keeps the UI and 404 mark sharp.
export function cameraEffects(renderer) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const sun = new T.Vector3();
  const size = new T.Vector2();
  const uniforms = {
    source: { value: null },
    resolution: { value: size },
    sun: { value: sun },
    bloom: { value: false },
    flare: { value: false },
    velocity: { value: 0 },
    warp: { value: 0 },
    collapse: { value: 0 },
    blackout: { value: 0 },
    clock: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
    uniform sampler2D source;
    uniform vec2 resolution;
    uniform vec3 sun;
    uniform float velocity,warp,clock,collapse,blackout;
    uniform bool bloom, flare;
    varying vec2 coord;
    void main(){
      vec2 v=coord-.5;
      vec2 sampleAt=coord-v*warp*dot(v,v)*.52;
      if(collapse>0.){
        float a=collapse*dot(v,v)*1.65;
        sampleAt=.5+mat2(cos(a),sin(a),-sin(a),cos(a))*v*(1.-.56*collapse);
      }
      vec3 color=texture2D(source,sampleAt).rgb;
      if(collapse>0.){
        for(int i=1;i<=8;i++)color+=texture2D(source,.5+(sampleAt-.5)*(1.-float(i)*collapse*.043)).rgb;
        color/=9.;
      }
      if(warp>0. && length(v)>.09){
        vec2 p=v*vec2(resolution.x/resolution.y,1.);
        float a=atan(p.y,p.x)*86.;
        float seed=fract(sin(floor(a)*42.1)*2345.);
        float streak=pow(max(0.,1.-abs(fract(a)-.5)*2.),10.);
        float depth=fract(length(p)*1.8-clock*(.65+seed)+seed*13.);
        color+=vec3(.34,.66,1.)*warp*streak*pow(depth,4.)*smoothstep(.12,.62,length(p));
      }
      if(velocity>0.){
        for(int i=1;i<=7;i++)color+=texture2D(source,coord-v*velocity*float(i)/7.).rgb;
        color*=.125;
      }
      if(bloom){
        vec3 glow=vec3(0.);
        for(int i=0;i<12;i++){
          float a=float(i)*2.39996;
          vec2 offset=vec2(cos(a),sin(a))*(2.+float(i)*1.25)/resolution;
          vec3 sampleColor=texture2D(source,coord+offset).rgb;
          glow+=sampleColor*smoothstep(.42,.95,max(max(sampleColor.r,sampleColor.g),sampleColor.b));
        }
        color+=glow*.045;
      }
      if(flare){
        vec2 aspect=vec2(resolution.x/resolution.y,1.);
        vec2 d=sun.xy*.5;
        float power=1.-smoothstep(.28,.65,length(d));
        color+=power*(vec3(1.,.54,.19)*.16*exp(-10.*length((v-d)*aspect))+
          vec3(.16,.36,.6)*.12*exp(-28.*length((v+d*.55)*aspect))+
          vec3(.62,.29,.16)*.08*exp(-12.*length((v+d*1.3)*aspect)));
      }
      gl_FragColor=vec4(color*(1.-blackout),1.);
      #include <colorspace_fragment>
    }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  scene.add(quad);
  let buffer;
  function draw(world, eye, star, settings, velocity, warp, clock, jump) {
    uniforms.collapse.value = jump?.stretch || 0;
    uniforms.blackout.value = jump?.fade || 0;
    uniforms.warp.value = warp;
    uniforms.clock.value = clock;
    sun.copy(star.position).project(eye);
    uniforms.flare.value =
      settings.flare && Math.abs(sun.z) < 1 && Math.abs(sun.x) < 1 && Math.abs(sun.y) < 1;
    uniforms.bloom.value = settings.bloom;
    uniforms.velocity.value = settings.blur ? velocity : 0;
    if (!jump && !warp && !settings.bloom && !uniforms.flare.value && !uniforms.velocity.value) {
      renderer.render(world, eye);
      return;
    }
    renderer.getDrawingBufferSize(size);
    if (!buffer) buffer = new T.WebGLRenderTarget(size.x, size.y);
    buffer.setSize(size.x, size.y);
    uniforms.source.value = buffer.texture;
    renderer.setRenderTarget(buffer);
    renderer.render(world, eye);
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      buffer?.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
