/* Home hero: a liquid reveal of my face over a white honeycomb, with a grid that leans away from the cursor. */

(function(){
const host=document.getElementById('face');if(!host)return;
host.innerHTML='<canvas id="bg" aria-hidden="true"></canvas><canvas id="reveal" aria-hidden="true"></canvas>';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH=matchMedia('(hover: none)').matches;

const bg=document.getElementById('bg'),bx=bg.getContext('2d');
const PAPER=document.createElement('canvas'),px=PAPER.getContext('2d');
const PIC=document.createElement('canvas'),picx=PIC.getContext('2d');
const FACE=new Image();FACE.src='face-white.webp';
let W=0,H=0,dpr=1;
const mouse={x:-1,y:-1,in:false,up:-1e9},last={x:-1,y:-1};

function rng(s){return()=>(s=(s*16807)%2147483647)/2147483647}
/* the background: a soft white honeycomb wall */
const BGIMG=new Image();BGIMG.onload=()=>{if(W)paper()};BGIMG.src='hex-bg.webp';
function paper(){const t=px;t.setTransform(dpr,0,0,dpr,0,0);t.fillStyle='#f3f3f3';t.fillRect(0,0,W,H);
  if(BGIMG.complete&&BGIMG.naturalWidth){const sc=Math.max(W/BGIMG.naturalWidth,H/BGIMG.naturalHeight),w=BGIMG.naturalWidth*sc,h=BGIMG.naturalHeight*sc;t.drawImage(BGIMG,(W-w)/2,(H-h)/2,w,h)}}
/* the portrait, placed in the middle of the screen on white */
function faceSpot(){const mob=W<=760;const s=mob?Math.min(W*1.55,H*.9):Math.min(H*1.45,W*.9);return{cx:W*.5,cy:mob?H*.38:H*.46,s}}
function picture(){const t=picx;t.setTransform(dpr,0,0,dpr,0,0);t.fillStyle='#fff';t.fillRect(0,0,W,H);
  if(FACE.complete&&FACE.naturalWidth){const f=faceSpot();t.drawImage(FACE,f.cx-f.s/2,f.cy-f.s/2,f.s,f.s)}
  if(fluid)fluid.setImage(PIC)}

/* ---------- grid: points spring away from the cursor, lines warm to red near it ---------- */
const G={size:100,points:[],cols:0,rows:0,radius:500,push:90,base:.16,hover:[214,40,58],line:[255,255,255]};
function buildGrid(){G.size=W<=760?70:100;G.radius=W<=760?300:460;G.points=[];const s=G.size;
  G.cols=Math.ceil((W+s*3)/s);G.rows=Math.ceil((H+s*3)/s);
  for(let i=0;i<G.cols;i++)for(let j=0;j<G.rows;j++){const x=-s+i*s,y=-s+j*s;G.points.push({ox:x,oy:y,x,y,vx:0,vy:0})}}
const near=(x,y)=>{if(!mouse.in&&!tour.on)return 0;const p=cur();const d=Math.hypot(x-p.x,y-p.y);return d>G.radius?0:Math.pow(1-d/G.radius,3.5)};
function stepGrid(){const p=cur(),on=mouse.in||tour.on;
  for(const q of G.points){let tx=q.ox,ty=q.oy;
    if(on&&!reduce){const dx=q.ox-p.x,dy=q.oy-p.y,d=Math.hypot(dx,dy)||1,f=Math.pow(1-Math.min(d/400,1),2)*G.push;tx+=dx/d*f;ty+=dy/d*f}
    q.vx=(q.vx+(tx-q.x)*.05)*.72;q.vy=(q.vy+(ty-q.y)*.05)*.72;q.x+=q.vx;q.y+=q.vy}}
function drawGrid(t){const R=G.rows;
  const line=(a,b)=>{const n=(near(a.x,a.y)+near(b.x,b.y))/2,c=G.line.map((v,k)=>Math.round(v+(G.hover[k]-v)*n));
    t.strokeStyle=`rgba(${c[0]},${c[1]},${c[2]},${(G.base+(.55-G.base)*n)})`;t.lineWidth=1+n*1.2;t.beginPath();t.moveTo(a.x,a.y);t.lineTo(b.x,b.y);t.stroke()};
  for(let i=0;i<G.cols;i++)for(let j=0;j<R;j++){const a=G.points[i*R+j];if(i+1<G.cols)line(a,G.points[(i+1)*R+j]);if(j+1<R)line(a,G.points[i*R+j+1])}
  for(const q of G.points){const n=near(q.x,q.y);if(n<.02)continue;t.fillStyle=`rgba(${G.hover},${.55*n})`;t.beginPath();t.arc(q.x,q.y,1.6+n*1.6,0,7);t.fill()}}

/* ---------- the liquid reveal: a small fluid simulation carries "ink" from the cursor ---------- */
function makeFluid(canvas){
  const gl=canvas.getContext('webgl2',{premultipliedAlpha:false,alpha:true,antialias:false});
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null;
  gl.getExtension('OES_texture_float_linear');
  const vs=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const head=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;`;
  const FS={
    splat:head+`uniform sampler2D T;uniform vec2 pt;uniform vec3 val;uniform float r,asp;
      void main(){vec2 d=uv-pt;d.x*=max(asp,1.);d.y*=max(1./asp,1.);float s=exp(-dot(d,d)/(r*r));o=texture(T,uv)+vec4(val*s,0.);}`,
    advect:head+`uniform sampler2D V,S;uniform vec2 tx;uniform float keep;
      void main(){vec2 back=uv-texture(V,uv).xy*tx;o=texture(S,back)*keep;}`,
    curl:head+`uniform sampler2D V;uniform vec2 tx;uniform float amt;
      void main(){float l=texture(V,uv-vec2(tx.x,0)).y,r=texture(V,uv+vec2(tx.x,0)).y,t=texture(V,uv+vec2(0,tx.y)).x,b=texture(V,uv-vec2(0,tx.y)).x;
        vec2 v=texture(V,uv).xy;v+=amt*.00015*vec2(t-b,l-r);o=vec4(v,0,1);}`,
    div:head+`uniform sampler2D V;uniform vec2 tx;
      void main(){float l=texture(V,uv-vec2(tx.x,0)).x,r=texture(V,uv+vec2(tx.x,0)).x,t=texture(V,uv+vec2(0,tx.y)).y,b=texture(V,uv-vec2(0,tx.y)).y;o=vec4(.5*((r-l)+(t-b)),0,0,1);}`,
    press:head+`uniform sampler2D P,D;uniform vec2 tx;
      void main(){float l=texture(P,uv-vec2(tx.x,0)).x,r=texture(P,uv+vec2(tx.x,0)).x,t=texture(P,uv+vec2(0,tx.y)).x,b=texture(P,uv-vec2(0,tx.y)).x;o=vec4((l+r+t+b-texture(D,uv).x)*.25,0,0,1);}`,
    grad:head+`uniform sampler2D V,P;uniform vec2 tx;
      void main(){float l=texture(P,uv-vec2(tx.x,0)).x,r=texture(P,uv+vec2(tx.x,0)).x,t=texture(P,uv+vec2(0,tx.y)).x,b=texture(P,uv-vec2(0,tx.y)).x;vec2 v=texture(V,uv).xy-.5*vec2(r-l,t-b);o=vec4(v,0,1);}`,
    show:head+`uniform sampler2D D,IMG;uniform float time,boost,shift;uniform vec2 par;
      vec3 m3(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m4(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 pm(vec4 x){return m4(((x*34.)+1.)*x);}
      float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 Dd=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
        vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-Dd.yyy;i=m3(i);vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
        float n_=.142857142857;vec3 ns=n_*Dd.wyz-Dd.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
        vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
        vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 nr=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
        p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
      void main(){float d=texture(D,uv).x*boost;
        // a grainy, liquid edge: slow-moving noise eats into the edge of the ink
        float ox=uv.x+time*.03+sin(uv.y+time*.03),oy=uv.y;float f=12.;
        float n=((sn(vec3(ox*f,oy*f,time*.3))-1.)+.5*(sn(vec3(ox*f*.5,oy*f*.5,time*.21))-1.))*.7;
        float mask=smoothstep(.35,.55,n*1.5+pow(max(d,0.),1.5));
        vec2 iuv=vec2(uv.x,1.-uv.y)*(1.-2.*shift)+shift+par;
        vec4 c=texture(IMG,iuv);float a=mask;if(a<.01)a=0.;o=vec4(c.rgb,a);}`
  };
  function prog(src){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,src]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(sh);gl.attachShader(p,sh)}gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw gl.getProgramInfoLog(p);const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}}
  const P={};for(const k in FS)P[k]=prog(FS[k]);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  let sw=1,sh=1,vel,vel2,den,den2,div,pr,pr2;
  function target(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,sw,sh,0,gl.RGBA,gl.HALF_FLOAT,null);
    for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);return{t,f}}
  function resize(w,h){sw=Math.max(2,Math.floor(w*.5));sh=Math.max(2,Math.floor(h*.5));[vel,vel2,den,den2,div,pr,pr2]=[0,0,0,0,0,0,0].map(target)}
  const img=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,img);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  function bind(unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex)}
  function run(pg,out,set){gl.useProgram(pg.p);set(pg.u);if(out){gl.bindFramebuffer(gl.FRAMEBUFFER,out.f);gl.viewport(0,0,sw,sh)}else{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height)}gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  const swap=(a,b)=>[b,a];
  return{resize,
    setImage(c){gl.bindTexture(gl.TEXTURE_2D,img);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)},
    step(o){const tx=[1/sw,1/sh],asp=canvas.width/canvas.height;gl.disable(gl.BLEND);
      if(o.active){ // push the liquid with the cursor's movement, and drop ink where it is
        run(P.splat,vel2,u=>{bind(0,vel.t);gl.uniform1i(u.T,0);gl.uniform2f(u.pt,o.x,o.y);gl.uniform3f(u.val,o.dx*30,o.dy*30,0);gl.uniform1f(u.r,o.r);gl.uniform1f(u.asp,asp)});[vel,vel2]=swap(vel,vel2);
        run(P.splat,den2,u=>{bind(0,den.t);gl.uniform1i(u.T,0);gl.uniform2f(u.pt,o.x,o.y);gl.uniform3f(u.val,o.ink,0,0);gl.uniform1f(u.r,o.r);gl.uniform1f(u.asp,asp)});[den,den2]=swap(den,den2)}
      run(P.advect,vel2,u=>{bind(0,vel.t);bind(1,vel.t);gl.uniform1i(u.V,0);gl.uniform1i(u.S,1);gl.uniform2f(u.tx,tx[0],tx[1]);gl.uniform1f(u.keep,.99)});[vel,vel2]=swap(vel,vel2);
      run(P.curl,vel2,u=>{bind(0,vel.t);gl.uniform1i(u.V,0);gl.uniform2f(u.tx,tx[0],tx[1]);gl.uniform1f(u.amt,o.curl)});[vel,vel2]=swap(vel,vel2);
      run(P.div,div,u=>{bind(0,vel.t);gl.uniform1i(u.V,0);gl.uniform2f(u.tx,tx[0],tx[1])});
      for(let i=0;i<20;i++){run(P.press,pr2,u=>{bind(0,pr.t);bind(1,div.t);gl.uniform1i(u.P,0);gl.uniform1i(u.D,1);gl.uniform2f(u.tx,tx[0],tx[1])});[pr,pr2]=swap(pr,pr2)}
      run(P.grad,vel2,u=>{bind(0,vel.t);bind(1,pr.t);gl.uniform1i(u.V,0);gl.uniform1i(u.P,1);gl.uniform2f(u.tx,tx[0],tx[1])});[vel,vel2]=swap(vel,vel2);
      run(P.advect,den2,u=>{bind(0,vel.t);bind(1,den.t);gl.uniform1i(u.V,0);gl.uniform1i(u.S,1);gl.uniform2f(u.tx,tx[0],tx[1]);gl.uniform1f(u.keep,o.keep)});[den,den2]=swap(den,den2);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clear(gl.COLOR_BUFFER_BIT);
      run(P.show,null,u=>{bind(0,den.t);bind(1,img);gl.uniform1i(u.D,0);gl.uniform1i(u.IMG,1);gl.uniform1f(u.time,o.time);gl.uniform1f(u.boost,o.boost);gl.uniform1f(u.shift,o.shift);gl.uniform2f(u.par,o.px,o.py)})}};
}
const rv=document.getElementById('reveal');let fluid=null;
try{fluid=makeFluid(rv)}catch(e){fluid=null}

/* phones have no hover, so when nobody touches, an invisible "finger" drifts around the face */
const tour={on:false,x:0,y:0};
function cur(){return mouse.in?mouse:tour}

/* fallback without WebGL2: a simple soft circle that follows the cursor */
function fallbackDraw(){const t=rv.getContext('2d');t.setTransform(1,0,0,1,0,0);t.clearRect(0,0,rv.width,rv.height);const p=cur();if(!(mouse.in||tour.on))return;
  t.save();t.beginPath();t.arc(p.x*dpr,p.y*dpr,Math.min(W,H)*.2*dpr,0,7);t.clip();t.drawImage(PIC,0,0);t.restore()}

function size(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;
  for(const c of[bg,PAPER,PIC,rv]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
  bx.setTransform(dpr,0,0,dpr,0,0);paper();buildGrid();if(fluid)fluid.resize(rv.width,rv.height);picture()}
FACE.onload=picture;

let t0=performance.now(),progress=0,par={x:0,y:0};
function frame(now){requestAnimationFrame(frame);if(!document.body.classList.contains('at-intro')){mouse.in=false;return}const time=(now-t0)/1000;
  // phone tour: when nobody is touching, drift slowly around the face
  tour.on=TOUCH&&!mouse.in&&now-mouse.up>1200&&!reduce;
  if(tour.on){const f=faceSpot();tour.x=f.cx+Math.cos(time*.6)*f.s*.14;tour.y=f.cy-f.s*.08+Math.sin(time*.8)*f.s*.12}
  const p=cur(),active=mouse.in||tour.on;
  progress+=((active?1:0)-progress)*.08;
  // the picture drifts a little opposite the cursor (parallax), smoothly
  const tpx=active?(p.x/W-.5)*-2*60/W:0,tpy=active?(p.y/H-.5)*2*60/H:0;par.x+=(tpx-par.x)*.08;par.y+=(tpy-par.y)*.08;
  stepGrid();bx.setTransform(1,0,0,1,0,0);bx.drawImage(PAPER,0,0);bx.setTransform(dpr,0,0,dpr,0,0);drawGrid(bx);
  if(!fluid){fallbackDraw();return}
  const ux=p.x/W,uy=1-p.y/H,dx=last.x<0?0:ux-last.x,dy=last.y<0?0:uy-last.y;last.x=ux;last.y=uy;
  fluid.step({active,x:ux,y:uy,dx,dy,r:(W<=760?.16:.12),ink:reduce?.4:1,curl:reduce?0:85,
    keep:Math.pow(.01,1/(60*3.7)),boost:(.5+.6*3.5)*progress,time,shift:60/Math.max(W,H),px:par.x,py:par.y})}

function point(e){if(!e.clientX&&!e.clientY)return;if(!mouse.in){last.x=e.clientX/W;last.y=1-e.clientY/H}mouse.x=e.clientX;mouse.y=e.clientY;mouse.in=true}
addEventListener('pointermove',e=>{if(TOUCH&&e.pointerType==='mouse')return;if(e.pointerType==='mouse'||e.buttons)point(e)},{passive:true});
addEventListener('pointerdown',point,{passive:true});
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse'){mouse.in=false;mouse.up=performance.now()}},{passive:true});
document.addEventListener('mouseleave',()=>{mouse.in=false});
size();addEventListener('resize',size);requestAnimationFrame(frame);
})();
