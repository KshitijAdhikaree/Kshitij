import * as T from "three";

// A reusable local sky, independent of the navigation catalog. A low cost
// noise texture supplies different scales of dust, backlit gas and star knots.
export function jumpScenery(scene) {
  const sky = new T.Group();
  const random = new Uint8Array(256 * 256);
  for (let i = 0; i < random.length; i++) random[i] = Math.random() * 256;
  const noise = new T.DataTexture(random, 256, 256, T.RedFormat);
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.needsUpdate = true;
  const uniforms = {
    grain: { value: noise },
    seed: { value: 0 },
    strength: { value: 1 },
    rich: { value: true },
    generated: { value: true },
  };
  const clouds = new T.Mesh(
    new T.SphereGeometry(1600, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms,
      vertexShader: `
   #include <common>
   #include <logdepthbuf_pars_vertex>
   varying vec3 local;
   void main(){
    local=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
   }`,
      fragmentShader: `
   #include <common>
   #include <logdepthbuf_pars_fragment>
   uniform sampler2D grain;
   uniform float seed,strength;
   uniform bool rich,generated;
   varying vec3 local;
   float dust(vec2 p){
     float f=0.,amp=.52;
     for(int i=0;i<7;i++){
       f+=texture2D(grain,p/256.).r*amp;
       p=mat2(1.64,1.28,-1.28,1.64)*p+13.4;
       amp*=.52;
       if(!rich&&i==3)break;
     }
     return f;
   }
   void main(){
     #include <logdepthbuf_fragment>
     vec3 dir=normalize(local);
     vec2 p=vec2(dir.x+.3*dir.z,dir.y+.22*dir.x);
     float tilt=seed*1.25-.45;
     p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*p;
     vec2 q=p*4.5+seed*127.;
     float flow=dust(q);
     float gas=dust(q*2.3+flow*3.8);
     float filaments=rich?dust(q*6.+gas*4.):gas;
     float band=exp(-abs(p.y+.3*flow-.32)*5.);
     float cloud=band*smoothstep(.29,.81,gas)*(.25+filaments);
     vec3 cool=mix(vec3(.043,.15,.44),vec3(.028,.31,.37),seed);
     vec3 warm=mix(vec3(.49,.093,.16),vec3(.86,.32,.082),seed);
     vec3 color=mix(cool,warm,smoothstep(.32,.67,flow))*cloud;
     color+=vec3(.14,.13,.26)*band*pow(filaments,4.)*2.;
     color*=.25+.75*smoothstep(.22,.52,filaments);
     if(generated&&dir.z>0.){
       // A tilted spiral with irregular arms and a dense, warm core.
       vec2 gal=(dir.xy-vec2(.24,.16));
       gal=mat2(.92,.39,-.39,.92)*gal;
       gal.y*=2.65;
       float r=length(gal);
       float a=atan(gal.y,gal.x);
       float arms=pow(.5+.5*cos(3.*a+12.*log(.09+r)+flow*4.),2.);
       float body=exp(-r*6.3)*(.19+arms)*(.35+2.6*filaments*gas);
       color+=mix(vec3(1.,.58,.31),vec3(.38,.56,1.),smoothstep(.04,.34,r))*body*1.8;
       color+=vec3(1.,.81,.54)*exp(-r*32.)*2.2;
     }
     float sun=length(dir-normalize(vec3(-.48,.22,1.)));
     color+=vec3(1.,.68,.36)*(.000032/(sun*sun+.000008)+.21*exp(-sun*11.));
     gl_FragColor=vec4(color*strength,1.);
     #include <colorspace_fragment>
   }`,
    }),
  );
  clouds.renderOrder = -5;
  sky.add(clouds);
  const geometry = new T.BufferGeometry(),
    points = [],
    colors = [];
  for (let i = 0; i < 4200; i++) {
    const r = 55 + Math.random() * 450;
    const v = new T.Vector3().randomDirection().multiplyScalar(r);
    points.push(...v.toArray());
    const b = 0.1 + Math.random() ** 6 * 0.89;
    colors.push(b * 0.8, b * 0.9, b);
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const stars = new T.Points(
    geometry,
    new T.PointsMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      size: 1.35,
      sizeAttenuation: false,
    }),
  );
  stars.renderOrder = -4;
  sky.add(stars);
  sky.visible = false;
  scene.add(sky);
  const anchor = new T.Vector3(),
    sector = new T.Vector3();
  function place(exit, rotation, quality) {
    sector.copy(exit.origin);
    anchor.copy(exit.position);
    sky.position.copy(anchor);
    sky.quaternion.copy(rotation);
    uniforms.seed.value = exit.seed;
    uniforms.generated.value = !exit.name;
    sky.visible = true;
    setQuality(quality);
  }
  function setQuality(quality) {
    uniforms.rich.value = quality === "High" || quality === "Ultra";
    geometry.setDrawRange(0, uniforms.rich.value ? 4200 : 1500);
  }
  function update(origin, position, quality) {
    if (!sky.visible) return;
    setQuality(quality);
    const range = position.distanceTo(anchor);
    if (!origin.equals(sector) || range > 900) {
      sky.visible = false;
      return;
    }
    const weight = 1 - T.MathUtils.smoothstep(range, 45, 900);
    uniforms.strength.value = weight;
    stars.material.opacity = weight * 0.82;
  }
  return {
    place,
    update,
    snapshot() {
      if (sky.visible)
        return {
          anchor: anchor.toArray(),
          rotation: sky.quaternion.toArray(),
          seed: uniforms.seed.value,
          generated: uniforms.generated.value,
        };
    },
    dispose() {
      noise.dispose();
    },
  };
}
