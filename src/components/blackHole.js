import * as T from "three";

// Trace a light path in its orbital plane. u is the Schwarzschild radius
// divided by radius. The disk is an artistic thin plasma layer.
export function singularity(name) {
  const galactic = name === "Sagittarius A*";
  const mat = new T.ShaderMaterial({
    uniforms: {
      galactic: { value: galactic },
      diskAxis: { value: galactic ? new T.Vector3(-0.32, 0.64, 0.71) : new T.Vector3(0.18, 1, -0.12) },
      phase: { value: 0 },
      skyMap: { value: null },
      preview: { value: false },
      steps: { value: 54 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec3 lateral;
 varying vec3 sight;
 varying vec3 normalView;
 varying vec3 viewPos;
 uniform vec3 diskAxis;
 void main(){
  vec4 center=modelViewMatrix[3];
  float scale=length(modelViewMatrix[0].xyz);
  normalView=normalize(mat3(modelViewMatrix)*diskAxis);
  sight=isOrthographic ? vec3(0.,0.,1.) : normalize(-center.xyz);
  // Keep the lens plane perpendicular to the line of sight when panning.
  vec3 right=normalize(cross(abs(sight.y)<.999 ? vec3(0.,1.,0.) : vec3(1.,0.,0.),sight));
  lateral=right*position.x+cross(sight,right)*position.y;
  viewPos=center.xyz+lateral*scale;
  gl_Position=projectionMatrix*vec4(viewPos,1.);
  #include <logdepthbuf_vertex>
 }`,
    fragmentShader: `
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec3 lateral;
 varying vec3 sight;
 varying vec3 normalView;
 varying vec3 viewPos;
 uniform float phase;
 uniform int steps;
 uniform bool preview;
 uniform bool galactic;
 uniform sampler2D skyMap;
 float hash(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
   vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
 }
 float filteredNoise(vec2 uv,float footprint){
   return mix(noise(uv),.5,smoothstep(.28,1.25,footprint));
 }
 vec4 plasma(float r,vec3 radial,vec3 n,vec3 eye,float dr){
   float speed=inversesqrt(2.*max(r-1.,2.));
   // Bounded shear: never wind the texture into subpixel threads over time.
   float t=phase*(galactic ? .35 : 1.);
   float theta=t*.34+log(r)*2.6+.42*sin(t*.37-log(r)*3.);
   vec3 tangent=normalize(cross(n,radial));
   vec3 pattern=radial*cos(theta)+tangent*sin(theta);
   pattern=(vec4(pattern,0.)*viewMatrix).xyz;
   // Warp the streamlines in two directions to break up concentric bands.
   vec2 flow=pattern.xz+pattern.y*vec2(.53,-.37);
   float swirl=filteredNoise(flow*4.+r*.64,dr*1.8);
   float eddy=filteredNoise(flow*12.+swirl*2.-t*.09,dr*3.);
   float warped=r+(swirl-.5)*.78+(eddy-.5)*.26;
   vec2 uv=vec2(warped*3.8, dot(pattern,vec3(8.,1.,7.))+swirl*2.);
   float grain=filteredNoise(uv,dr*4.)*.50+filteredNoise(uv*2.7,dr*10.)*.32
              +filteredNoise(uv*6.5,dr*25.)*.18;
   float fade=smoothstep(2.96,4.45,warped)*(1.-smoothstep(6.,14.5,warped));
   // Approximate gravitational redshift and relativistic beaming.
   float shift=sqrt(1.-1.5/r)/(1.-dot(tangent,eye)*speed);
   float heat=pow(3.7/max(3.7,r),.95)*shift;
   float filaments=(.18+grain*grain*2.9)*(.23+swirl*.96+eddy*.58);
   float flux=fade*filaments*pow(3.8/r,1.8)*pow(shift,3.);
   vec3 fire=mix(vec3(1.,.075,.012),vec3(1.,.49,.15),smoothstep(.1,.78,heat));
   fire=mix(fire,vec3(1.,.94,.82),smoothstep(.79,1.5,heat));
   if(galactic){
     fire*=vec3(1.,.47,.22);
     flux*=.48+1.6*swirl;
     fade*=.72;
   }
   return vec4(fire*flux*2.6,fade*.94);
 }
 void main(){
  #include <logdepthbuf_fragment>
  float d=length(lateral);
  if(d>3.5)discard;
  float b=max(d/.19,.001);
  vec3 eye=sight;
  vec3 side=lateral/max(d,1e-6);
  vec3 n=normalView;
  if(dot(n,eye)<0.)n=-n;
  float tilt=dot(n,eye);
  // Maintain a readable near edge at grazing inclinations.
  n=normalize(n+eye*max(0.,.095-tilt));
  float a=dot(n,eye),c=dot(n,side);
  float crossAngle=atan(a,-c);
  float db=max(fwidth(b),.001),da=fwidth(crossAngle);
  // Trace du/db alongside u to estimate how much disk a pixel spans,
  // including the highly compressed secondary image near the photon ring.
  vec2 u=vec2(0.),v=vec2(1./b,-1./(b*b));
  float angle=0.,transmission=1.;
  vec3 light=vec3(0.);
  bool captured=true;
  float stepSize=7.83/float(steps);
  for(int i=0;i<steps;i++){
   vec2 old=u;
   v+=.5*stepSize*u*(vec2(1.5,3.)*u.x-1.);
   u+=stepSize*v;
   v+=.5*stepSize*u*(vec2(1.5,3.)*u.x-1.);
   if(angle+stepSize>=crossAngle){
     float f=(crossAngle-angle)/stepSize;
     vec2 base=mix(old,u,f);
     float invR=base.x-.5*f*(1.-f)*stepSize*stepSize*base.x*(1.5*base.x-1.);
     if(invR>.06666&&invR<.34){
       float dr=(abs(base.y)*db+abs(v.x)*da)/(invR*invR);
       vec4 gas=plasma(1./invR,eye*cos(crossAngle)+side*sin(crossAngle),normalView,eye,dr);
       // Unresolved higher-order images blend into the analytic ring below.
       gas*=1.-smoothstep(3.,10.,dr);
       light+=transmission*gas.rgb;
       transmission*=1.-gas.a;
     }
     crossAngle+=PI;
   }
   if(u.x<=0.){angle+=stepSize*old.x/max(old.x-u.x,1e-6);captured=false;break;}
   if(u.x>=1.)break;
   angle+=stepSize;
  }
  float edge=abs(b-2.598);
  float aa=max(db,.028);
  float ring=.058/aa*exp(-edge/aa);
  float haze=exp(-edge*3.)*.19+exp(-edge*.76)*.042;
  float approach=dot(cross(normalView,side),eye);
  light+=transmission*vec3(1.,.52,.21)*(ring+haze)*(1.+.49*approach)*smoothstep(2.42,2.58,b);
  if(!captured&&!preview){
   vec3 ray=normalize(viewPos);
   vec3 bent=normalize(ray+eye*(1.+cos(angle))+side*sin(angle));
   vec3 dir=inverseTransformDirection(bent,viewMatrix);
   vec2 st=vec2(atan(dir.z,dir.x)/(2.*PI)+.5,asin(clamp(dir.y,-1.,1.))/PI+.5);
   light+=transmission*texture2D(skyMap,st).rgb;
  }
  // Optically thin scattering above the disk follows its projected axis.
  float height=abs(dot(lateral,n));
  float scatter=exp(-height*3.6-d*1.18)*smoothstep(.45,.69,d);
  light+=vec3(1.,.32,.075)*scatter*.34;
  if(galactic){
    float gas=filteredNoise(lateral.xy*5.+phase*.016,db)*.65+.35;
    light+=vec3(1.,.19,.033)*gas*exp(-edge*1.35)*smoothstep(2.52,2.8,b)*.7;
  }
  float alpha=1.-smoothstep(2.7,3.5,d);
  if(preview&&!captured)alpha*=clamp(length(light)*12.+1.-transmission,0.,1.);
  gl_FragColor=vec4(1.-exp(-light),alpha);
  #include <colorspace_fragment>
 }`,
  });
  const disk = new T.Mesh(new T.PlaneGeometry(7, 7), mat);
  disk.renderOrder = -2;
  const group = new T.Group();
  group.add(disk);
  return group;
}
