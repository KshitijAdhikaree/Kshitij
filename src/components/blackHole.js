import * as T from "three";

// Trace a light path in its orbital plane. u is the Schwarzschild radius
// divided by radius. The disk is an artistic thin plasma layer.
export function singularity() {
  const mat = new T.ShaderMaterial({
    uniforms: { phase: { value: 0 }, skyMap: { value: null }, preview: { value: false } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec2 offset;
 varying vec3 sight;
 varying vec3 normalView;
 varying vec3 viewPos;
 void main(){
  vec4 center=modelViewMatrix[3];
  float scale=length(modelViewMatrix[0].xyz);
  offset=position.xy;
  normalView=normalize(mat3(modelViewMatrix)*normalize(vec3(.18,1.,-.12)));
  sight=normalize(-center.xyz);
  viewPos=center.xyz+vec3(offset*scale,0.);
  gl_Position=projectionMatrix*vec4(viewPos,1.);
  #include <logdepthbuf_vertex>
 }`,
    fragmentShader: `
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec2 offset;
 varying vec3 sight;
 varying vec3 normalView;
 varying vec3 viewPos;
 uniform float phase;
 uniform bool preview;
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
 vec4 plasma(float r,vec3 radial,vec3 n,vec3 eye){
   float speed=1./sqrt(max(r,3.));
   float theta=phase*3.8*speed*speed*speed+log(r)*3.;
   vec3 tangent=normalize(cross(n,radial));
   vec3 pattern=radial*cos(theta)+tangent*sin(theta);
   pattern=(vec4(pattern,0.)*viewMatrix).xyz;
   float swirl=noise(vec2(r*1.5,dot(pattern,vec3(2.,3.,1.))));
   vec2 uv=vec2(r*4.+swirl*.8,dot(pattern,vec3(4.2,2.1,3.6)));
   float grain=noise(uv)*.53+noise(uv*2.9)*.28+noise(uv*7.4)*.19;
   float ripple=.8+.2*sin(r*26.+grain*4.+swirl*6.);
   float fade=smoothstep(2.95,4.,r)*(1.-smoothstep(7.,15.,r));
   float doppler=clamp(1.+dot(tangent,eye)*speed*1.13,.45,1.64);
   float heat=pow(3.7/max(3.7,r),1.65)*doppler;
   float flux=fade*(.12+grain*grain*3.6)*ripple*heat*doppler;
   vec3 fire=mix(vec3(1.,.095,.012),vec3(1.,.51,.18),smoothstep(.08,.78,heat));
   fire=mix(fire,vec3(1.,.92,.72),smoothstep(.8,1.55,heat));
   return vec4(fire*flux*2.25,fade*.96);
 }
 void main(){
  #include <logdepthbuf_fragment>
  float d=length(offset);
  if(d>3.5)discard;
  float b=max(d/.19,.001);
  vec3 eye=sight;
  vec3 lateral=vec3(offset,0.);
  vec3 side=normalize(lateral-eye*dot(lateral,eye)+vec3(.000001));
  vec3 n=normalView;
  if(dot(n,eye)<0.)n=-n;
  float tilt=dot(n,eye);
  // Maintain a readable near edge at grazing inclinations.
  n=normalize(n+eye*max(0.,.095-tilt));
  float a=dot(n,eye),c=dot(n,side);
  float crossAngle=atan(a,-c);
  float u=0.,v=1./b,angle=0.,transmission=1.;
  vec3 light=vec3(0.);
  bool captured=true;
  const float stepSize=.145;
  for(int i=0;i<54;i++){
   float old=u;
   v+=.5*stepSize*u*(1.5*u-1.);
   u+=stepSize*v;
   v+=.5*stepSize*u*(1.5*u-1.);
   if(angle+stepSize>=crossAngle){
     float f=(crossAngle-angle)/stepSize;
     float base=mix(old,u,f);
     float invR=base-.5*f*(1.-f)*stepSize*stepSize*base*(1.5*base-1.);
     if(invR>.06666&&invR<.34){
       vec4 gas=plasma(1./invR,eye*cos(crossAngle)+side*sin(crossAngle),n,eye);
       light+=transmission*gas.rgb;
       transmission*=1.-gas.a;
     }
     crossAngle+=PI;
   }
   if(u<=0.){angle+=stepSize*old/max(old-u,1e-6);captured=false;break;}
   if(u>=1.)break;
   angle+=stepSize;
  }
  float edge=abs(b-2.597);
  float aa=max(fwidth(b),.014);
  float ring=.034/max(.018,aa)*exp(-edge/max(.018,aa));
  float haze=exp(-edge*3.)*.29+exp(-edge*.76)*.055;
  light+=transmission*vec3(1.,.52,.19)*(ring+haze)*smoothstep(2.31,2.61,b);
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
  light+=vec3(1.,.32,.075)*scatter*.38;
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
