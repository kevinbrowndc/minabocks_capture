'use strict';
const C=document.querySelector('canvas'), form=document.querySelector('form'), status=document.querySelector('#status');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const vertex='attribute vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}';
const fragment=`
precision highp float;
uniform sampler2D art;
uniform sampler2D originalFace;
uniform vec2 resolution;
uniform vec4 camera;
uniform vec2 anim;
vec3 pixel(vec2 xy){return texture2D(art,clamp(xy/vec2(1774.,887.),0.,1.)).rgb;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 room(vec3 d){
  // A neutral shell for the unphotographed directions, not new furnishings.
  vec3 wall=vec3(d.x>0.?1.85:-3.1,d.y>0.?1.28:-1.17,d.z>0.?1.50:-2.8);
  vec3 t=wall/(d+vec3(.00001)), p=d*min(min(t.x,t.y),t.z);
  float amber=max(0.,1.-length((p-vec3(1.68,.03,1.45))*vec3(.54,.68,.72)));
  float blue=max(0.,1.-length((p-vec3(-2.7,.02,1.34))*vec3(.35,.65,.55)));
  vec3 neutral=vec3(.395,.361,.356);
  float grain=(hash(gl_FragCoord.xy)-.5)*.022;
  if(t.y<min(t.x,t.z)&&d.y<0.){
    vec2 uv=vec2(p.x*1.3,p.z*1.8);
    float row=floor(uv.y), seam=1.-smoothstep(.006,.036,fract(uv.y));
    float glint=sin(uv.x*22.+sin(uv.y*27.))*.013;
    neutral=vec3(.109,.076,.065)+float(seam)*-.023+hash(vec2(row,0.))*.033+glint;
    neutral+=amber*.13*vec3(.93,.63,.33)+blue*.085*vec3(.40,.47,1.);
    return neutral+grain;
  }
  neutral+=amber*vec3(.29,.207,.12)+blue*vec3(.08,.075,.223);
  if(t.y<min(t.x,t.z))neutral*=.76;
  if(p.y< -1.095 && d.y<0.)neutral*=1.21;
  return neutral+grain;
}
float mask(vec2 p,vec2 center,vec2 radius){vec2 a=(p-center)/radius;return 1.-smoothstep(.34,1.,dot(a,a));}
void main(){
  vec2 q=(2.*gl_FragCoord.xy-resolution)/resolution.y;
  vec3 ray=normalize(vec3(q*camera.z,1.));
  float cp=cos(camera.y),sp=sin(camera.y),cy=cos(camera.x),sy=sin(camera.x);
  ray=vec3(ray.x,ray.y*cp+ray.z*sp,ray.z*cp-ray.y*sp);
  ray=vec3(ray.x*cy+ray.z*sy,ray.y,ray.z*cy-ray.x*sy);
  vec3 col=room(ray);
  float az=atan(ray.x,ray.z), el=asin(clamp(ray.y,-1.,1.));
  if(az>-2.05&&az<1.40){
    // Couch wall wraps at a fixed angular scale. The left end of the sofa
    // no longer collapses when the camera pans toward it.
    vec2 p=vec2(1172.+345.*az+195.*az*abs(az),328.-340.*el-145.*el*abs(el));
    float margin=min(min(p.x,1773.-p.x),min(p.y,886.-p.y));
    if(margin>0.){
      float head=mask(p,vec2(1172.,326.),vec2(52.,74.));
      float chest=mask(p,vec2(1171.,473.),vec2(105.,100.));
      float leftF=mask(p,vec2(1097.,575.),vec2(38.,64.));
      float rightF=mask(p,vec2(1248.,577.),vec2(38.,64.));
      vec2 delta=vec2(head*(anim.y*1.45)+chest*(anim.y*.5)+(rightF-leftF)*.52*anim.x,
        -(head*.88+chest*1.40+(leftF+rightF)*.22)*anim.x);
      vec2 painted=p+delta;
      vec3 wallArt=pixel(painted);
      // Original neutral face from the standing sprite, kept as a separate texture.
      // Match the eyes to the eye-line in the seated pose and feather at the hair,
      // outer cheeks and neck so the room's lighting and collar are retained.
      vec2 fp=(painted-vec2(1173.,325.))/vec2(1.57,1.59)+vec2(33.,44.);
      if(fp.x>0.&&fp.x<66.&&fp.y>0.&&fp.y<94.){
        vec3 original=texture2D(originalFace,fp/vec2(66.,94.)).rgb;
        float faceZone=mask(fp,vec2(33.,47.),vec2(30.,44.));
        float core=1.-smoothstep(.63,1.,length((fp-vec2(33.,48.))/vec2(29.,42.)));
        float notMatte=1.-smoothstep(.15,.33,min(min(original.r-.68,original.g-.57),original.b-.43)+.08);
        float alpha=max(faceZone*.83,core)*notMatte;
        wallArt=mix(wallArt,original*vec3(.81,.72,.67),alpha);
      }
      col=mix(col,wallArt,smoothstep(0.,53.,margin));
    }
  }
  gl_FragColor=vec4(col,1.);
}`;
function start(bmp,face){
  const gl=C.getContext('webgl',{alpha:false,antialias:false,premultipliedAlpha:false});
  if(!gl)throw Error('3D rendering isn’t available in this browser.');
  const compile=(type,source)=>{
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p=gl.createProgram();
  gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const xy=gl.getAttribLocation(p,'xy');gl.enableVertexAttribArray(xy);gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);
  function texture(bmp,unit,name){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,bmp);gl.uniform1i(gl.getUniformLocation(p,name),unit);}
  texture(bmp,0,'art');texture(face,1,'originalFace');
  const camera=gl.getUniformLocation(p,'camera'), resolution=gl.getUniformLocation(p,'resolution'), anim=gl.getUniformLocation(p,'anim');
  let yaw=0,pitch=0,zoom=1,tid=0;
  const fingers=new Map(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function turn(dx,dy){yaw=(yaw-dx)%(Math.PI*2);pitch=clamp(pitch+dy,-1.54,1.54);}
  function scale(k){zoom=clamp(zoom*k,.72,2.6);}
  const separation=()=>{const [a,b]=fingers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
  C.addEventListener('pointerdown',e=>{if(e.button!==0)return;C.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});});
  C.addEventListener('pointermove',e=>{
    const a=fingers.get(e.pointerId);if(!a)return;
    const pinching=fingers.size===2,old=pinching?separation():0;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinching)scale(separation()/old);
    else if(fingers.size===1){const sens=1.38/Math.max(300,C.clientHeight)/zoom;turn((e.clientX-a.x)*sens,(e.clientY-a.y)*sens);}
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])C.addEventListener(name,e=>fingers.delete(e.pointerId));
  C.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(-clamp(e.deltaY,-120,120)*.003));},{passive:false});
  C.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft':turn(.12,0);break;case 'ArrowRight':turn(-.12,0);break;
      case 'ArrowUp':turn(0,.10);break;case 'ArrowDown':turn(0,-.10);break;
      case '+':case '=':scale(1.1);break;case '-':scale(1/1.1);break;
      case 'Home':case '0':yaw=pitch=0;zoom=1;break;default:return;
    }e.preventDefault();
  });
  function frame(ms){
    const r=Math.min(1.65,devicePixelRatio,1700/Math.max(1,C.clientWidth,C.clientHeight));
    const w=Math.max(1,Math.round(C.clientWidth*r)),h=Math.max(1,Math.round(C.clientHeight*r));
    if(C.width!==w||C.height!==h){C.width=w;C.height=h;}
    gl.viewport(0,0,w,h);
    gl.uniform2f(resolution,w,h);
    const tangent=(w<h?.85:Math.min(.73,1.27*h/w))/zoom;
    gl.uniform4f(camera,yaw,pitch,tangent,0);
    const sec=ms*.001;
    gl.uniform2f(anim,reduced.matches?0:Math.sin(sec*1.38),reduced.matches?0:Math.sin(sec*.59+.7)*.7+Math.sin(sec*.91)*.3);
    gl.drawArrays(gl.TRIANGLES,0,3);
    tid=requestAnimationFrame(frame);
  }
  C.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(tid);},{once:true});
  C.addEventListener('webglcontextrestored',()=>start(bmp,face),{once:true});
  tid=requestAnimationFrame(frame);
}
let loading=false;
async function open(raw){
  const code=raw.trim();if(loading||!code)return;
  loading=true;
  try{
    if(!/^[A-Za-z0-9_-]{43}$/.test(code))throw Error('Invalid access code.');
    const bytes=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
    async function asset(path){
      const res=await fetch(path);if(!res.ok)throw Error('The room art couldn’t load.');
      const enc=new Uint8Array(await res.arrayBuffer()), clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:enc.slice(0,12)},key,enc.slice(12));
      return createImageBitmap(new Blob([clear],{type:'image/webp'}));
    }
    const [bitmap,face]=await Promise.all([asset('./art.enc'),asset('./face.enc')]);
    start(bitmap,face);C.hidden=false;form.hidden=true;
  }catch(e){form.hidden=false;status.textContent=e.name==='OperationError'?'That access code didn’t open the room.':e.message;}
  finally{loading=false;}
}
let activeCode=location.hash.slice(1);
if(activeCode)open(activeCode);else form.hidden=false;
form.addEventListener('submit',e=>{e.preventDefault();const code=document.querySelector('#key').value.trim();if(code)open(code);});
