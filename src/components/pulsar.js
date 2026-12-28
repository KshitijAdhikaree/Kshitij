import * as T from "three";

// Illustrative composite of a neutron star, its oblique magnetic beams and
// the much larger wind nebula. Compress the scales for the flight camera.
export function pulsar(group, light, glow) {
  const spin = new T.Group();
  group.add(spin);
  group.rotation.set(0.36, 0, -0.48);
  const poles = new T.Group();
  poles.rotation.z = -0.4;
  spin.add(poles);
  const emission = new T.ShaderMaterial({
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 local;
      varying float facing;
      void main(){
        local = normal;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(-mv.xyz);
        facing = dot(normalize(normalMatrix * normal), eye);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 local;
      varying float facing;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 p = normalize(local);
        float cap = pow(abs(p.y), 14.);
        float limb = pow(1.-clamp(facing,0.,1.), 2.);
        float bands = .5 + .5*sin(38.*p.y + 2.*sin(p.x*6.) + sin(13.*p.z));
        vec3 energy = vec3(.15,.42,1.)*(.65 + .18*bands + facing*.7);
        energy += vec3(.27,.68,1.)*limb + vec3(2.,2.3,2.7)*cap;
        gl_FragColor = vec4(1.-exp(-energy),1.);
        #include <colorspace_fragment>
      }`,
  });
  poles.add(new T.Mesh(new T.SphereGeometry(0.29, 64, 40), emission));
  glow(poles, light, 0x73beff, 2.6).material.opacity = 0.62;
  glow(poles, light, 0xccfaff, 1.15).material.opacity = 0.98;
  for (const sign of [-1, 1]) {
    const hot = glow(poles, light, 0x9decff, 0.54);
    hot.position.y = sign * 0.29;
  }

  // Keep the beam's transverse gradient facing the viewer as the pole sweeps.
  const beam = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 offset;
      void main(){
        vec3 axis = modelViewMatrix[1].xyz;
        vec3 center = modelViewMatrix[3].xyz;
        vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(-center);
        vec3 side = cross(axis,eye);
        side /= max(length(side),.00001);
        offset = position.xy;
        gl_Position = projectionMatrix * vec4(center + axis*position.y + side*length(axis)*position.x,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 offset;
      void main(){
        #include <logdepthbuf_fragment>
        float h = abs(offset.y);
        float x = offset.x/(.018 + h*.085);
        float ray = exp(-x*x*2.);
        float halo = exp(-x*x*.27);
        float fade = smoothstep(.22,.31,h)*(1.-smoothstep(.32,2.55,h));
        gl_FragColor = vec4(mix(vec3(.09,.26,1.),vec3(.72,.94,1.),ray),
          fade*(.76*ray+.28*halo)*(1.-smoothstep(.32,.5,abs(offset.x))));
        #include <colorspace_fragment>
      }`,
  });
  beam.forceSinglePass = true;
  poles.add(new T.Mesh(new T.PlaneGeometry(1,5.2), beam));

  // Two broken equatorial arcs trace the wind shock around the spin axis.
  const arcs = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 p;
      void main(){
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 p;
      void main(){
        #include <logdepthbuf_fragment>
        float a = atan(p.y,p.x);
        float r = length(p) + .018*sin(5.*a) + .009*sin(11.*a);
        float inner = (r-.79)/.053;
        float outer = (r-1.23)/.088;
        float wisps = .77+.15*sin(65.*r+7.*a)+.08*sin(133.*r-17.*a);
        float flux = .64*exp(-inner*inner)*(.55+.45*cos(a-1.))
                   + .43*exp(-outer*outer)*(.55+.45*cos(a+2.));
        gl_FragColor = vec4(.24,.49,1.,wisps*(flux+.11*exp(-outer*outer*.075)));
        #include <colorspace_fragment>
      }`,
  });
  arcs.forceSinglePass = true;
  const wind = new T.Mesh(new T.RingGeometry(.42,1.92,112), arcs);
  wind.rotation.x = Math.PI/2;
  group.add(wind);
}
