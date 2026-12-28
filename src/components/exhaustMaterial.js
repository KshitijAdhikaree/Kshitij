import * as T from "three";

// Integrate the glowing gas through a small local volume. This keeps the jet
// round when viewed down the nozzle and tapered when viewed from the side.
export function exhaustMaterial(side, tint = [0.08, 0.48, 1]) {
  return new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      tint: { value: new T.Vector3(...tint) },
      power: { value: 0 },
      phase: { value: 0 },
      side: { value: side },
      stretch: { value: 1 },
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 entry;
      varying vec3 eye;
      void main() {
        entry = position;
        eye = inverse(modelViewMatrix)[3].xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 entry;
      varying vec3 eye;
      uniform float power, phase, side, stretch;
      uniform vec3 tint;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 ray = normalize(entry - eye);
        vec3 corner = mix(vec3(-.5,-.5,0.), vec3(.5,.5,1.), step(vec3(0.),ray));
        vec3 span = abs(corner-entry) / max(abs(ray),vec3(.00001));
        float stride = min(span.x,min(span.y,span.z)) / 32.;
        vec3 sum = vec3(0.);
        for(int i=0;i<32;i++){
          vec3 p = entry + ray * ((float(i)+.5)*stride);
          float z = p.z * stretch;
          float wave = 31.*z - phase*18. + side*2.;
          vec2 drift = vec2(sin(wave),cos(wave*.73))*min(z,1.)*.033;
          float r = length(p.xy + drift);
          float width = .083 + .075*z + .009*sin(wave);
          float core = exp(-r*r*2.8/(width*width)-5.*z);
          float vapor = exp(-r*r/(width*width*2.6)-2.6*z);
          float halo = exp(-r*r*18.-z*11.);
          float stream = .84 + .16*cos(28.*p.z - phase*12. + side);
          float tailRadius = mix(.12,.035,p.z);
          float tail = exp(-r*r/(tailRadius*tailRadius)) * stream
                     * smoothstep(.1,.48,z) * (1.-smoothstep(.2,1.,p.z))
                     * smoothstep(1.,1.5,stretch);
          sum += (vec3(.83,.97,1.)*core*2.6 + tint*vapor
                 + tint*halo*.42) * (1.-smoothstep(.55,1.,z))
                 + tint*tail*.78;
        }
        gl_FragColor = vec4(sum * stride * power * 5., 1.);
      }`,
  });
}
