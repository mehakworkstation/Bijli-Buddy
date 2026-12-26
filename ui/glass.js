const PERIOD = 16.3636;
/** Radius of the bend around the cursor, in CSS px. */
const RADIUS = 240;

// Rib colour stops (position, then RGBA), five per pattern, the same as `--hero-flute` and
// `--section-flute` in globals.css. Both patterns share the light theme's stops.
const LIGHT = [
  [0, 1, 1, 1, 0.7],
  [0.35, 1, 1, 1, 0],
  [0.75, 1, 0.675, 0.36, 0.08],
  [1, 0.93, 0.51, 0.19, 0.3],
  [1, 0.93, 0.51, 0.19, 0.3],
];
const STOPS = {
  hero: {
    dark: [
      [0, 1, 1, 1, 0.18],
      [0.18, 1, 1, 1, 0.04],
      [0.5, 0, 0, 0, 0],
      [0.88, 0, 0, 0, 0.35],
      [1, 0, 0, 0, 0.7],
    ],
    light: LIGHT,
  },
};
const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

// Each pixel reads the rib pattern at a displaced x: a lens that spreads the ribs around the
// cursor (so they bow outward) plus a drag along the cursor's horizontal speed.
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uDpr;
uniform vec2 uMouse;
uniform float uVel;
uniform float uAmp;
uniform vec4 uC[5];
uniform float uS[5];
out vec4 o;

vec4 rib(float t) {
  vec4 c = uC[0];
  for (int i = 1; i < 5; i++) {
    float k = clamp((t - uS[i - 1]) / max(uS[i] - uS[i - 1], 1e-4), 0.0, 1.0);
    c = t >= uS[i - 1] ? mix(uC[i - 1], uC[i], k) : c;
  }
  return c;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 d = p - uMouse;
  float g = exp(-dot(d, d) / (${RADIUS.toFixed(1)} * ${RADIUS.toFixed(1)})) * uAmp;
  float x = uMouse.x + d.x * (1.0 - 0.55 * g) - uVel * 9.0 * g;
  float u = x / ${PERIOD};
  float t = fract(u);
  // Soften the hard edge between two ribs so the bent edge does not alias.
  float e = fwidth(u) * 1.5;
  vec4 c = mix(rib(t), uC[0], smoothstep(1.0 - e, 1.0, t));
  o = c;
}`;

/** Stops converted to premultiplied colour, which is how CSS interpolates gradients. */
function upload(gl, prog, stops) {
  const colours = stops.flatMap(([, r, g, b, a]) => [r * a, g * a, b * a, a]);
  gl.uniform4fv(gl.getUniformLocation(prog, "uC"), colours);
  gl.uniform1fv(
    gl.getUniformLocation(prog, "uS"),
    stops.map(([s]) => s),
  );
}

// One viewport covers the page and the local reviewer. Scroll never changes the lens coordinates.
(function setupSurface(){
  const host=document.querySelector('#siteGlass .ribs');
  const release=matchMedia('(prefers-reduced-motion: reduce)');
  let cv=host.firstElementChild, painter=null;
  let width=0,height=0,raf=0,previous=0,sizing=false;
  const target={x:0,y:0,amp:0}, now={x:0,y:0,amp:0,vel:0};
  function stops(){return STOPS.hero[document.documentElement.dataset.theme==='dark'?'dark':'light'];}
  function gpu(canvas){
    const gl=canvas.getContext('webgl2',{premultipliedAlpha:true,antialias:false,alpha:true,depth:false,stencil:false,preserveDrawingBuffer:true});
    if(!gl)return null;
    const prog=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,VERT],[gl.FRAGMENT_SHADER,FRAG]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(prog,shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(prog,0,'a');
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const [sz,scale,mouse,speed,amp]=['uSize','uDpr','uMouse','uVel','uAmp'].map(k=>gl.getUniformLocation(prog,k));
    canvas.addEventListener('webglcontextlost',()=>{
      if(cv===canvas)install(false);
    });
    return {
      frameTime:0,
      theme(){upload(gl,prog,stops())},
      resize(w,h){
        const dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3000000/(w*h)));
        canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.uniform2f(sz,w,h);gl.uniform1f(scale,dpr);
      },
      draw(){
        gl.uniform2f(mouse,now.x,now.y);
        gl.uniform1f(speed,now.vel);gl.uniform1f(amp,now.amp);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
    };
  }
  // Software fallback for devices with graphics acceleration turned off.
  // One colour lookup per pixel, with a separable falloff and a precomputed resting row.
  function software(canvas){
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)return null;
    const palette=new Uint32Array(1024), bytes=new Uint8ClampedArray(palette.buffer);
    let img,pixels,xFall,rest,sx,sy,w,h;
    function paletteForTheme(){
      const stopsNow=stops(), span=Math.min(.15,1.5/(PERIOD*sx));
      for(let i=0;i<1024;i++){
        const t=i/1024;
        let j=1;
        while(j<4 && stopsNow[j][0]<t)j++;
        const a=stopsNow[j-1],b=stopsNow[j],f=(t-a[0])/Math.max(.0001,b[0]-a[0]);
        let k=Math.max(0,(t-1+span)/span);k=k*k*(3-2*k);
        const qa=(1-f)*a[4]*(1-k),qb=f*b[4]*(1-k),qc=stopsNow[0][4]*k;
        const alpha=qa+qb+qc;
        for(let c=1;c<=3;c++)bytes[4*i+c-1]=255*(qa*a[c]+qb*b[c]+qc*stopsNow[0][c])/Math.max(.000001,alpha);
        bytes[4*i+3]=255*alpha;
      }
      for(let x=0;x<w;x++)rest[x]=palette[Math.floor((x+.5)*1024/(sx*PERIOD))&1023];
    }
    return {
      frameTime:29,
      theme:paletteForTheme,
      resize(W,H){
        const d=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(1300000/(W*H)));
        w=canvas.width=Math.max(1,Math.round(W*d));h=canvas.height=Math.max(1,Math.round(H*d));sx=w/W;sy=h/H;
        img=ctx.createImageData(w,h);pixels=new Uint32Array(img.data.buffer);
        xFall=new Float32Array(w);rest=new Uint32Array(w);paletteForTheme();
      },
      draw(){
        const x0=now.x,y0=now.y, inv=1/(RADIUS*RADIUS), step=1024/(sx*PERIOD);
        const left=Math.max(0,Math.floor((x0-RADIUS*3)*sx)),right=Math.min(w,Math.ceil((x0+RADIUS*3)*sx));
        for(let x=left;x<right;x++){
          const dx=(x+.5)/sx-x0;
          xFall[x]=Math.exp(-dx*dx*inv)*(.55*dx+now.vel*9)*1024/PERIOD;
        }
        for(let y=0;y<h;y++){
          const dy=(y+.5)/sy-y0, strength=now.amp*Math.exp(-dy*dy*inv);
          const offset=y*w;
          pixels.set(rest,offset);
          if(strength<.0001)continue;
          for(let x=left;x<right;x++){
            pixels[offset+x]=palette[Math.floor((x+.5)*step-strength*xFall[x])&1023];
          }
        }
        ctx.putImageData(img,0,0);
      }
    };
  }
  function resize(){
    sizing=false;
    if(!painter || release.matches)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    width=w;height=h;
    painter.resize(w,h);painter.theme();painter.draw();host.dataset.live='';
  }
  function install(tryGPU){
    if(release.matches)return;
    delete host.dataset.live;
    if(tryGPU){try{painter=gpu(cv)}catch(_){painter=null}}
    if(!tryGPU||!painter){
      const alt=document.createElement('canvas');
      host.replaceChild(alt,cv);cv=alt;painter=software(cv);
    }
    if(painter)resize();
  }
  function tick(t){
    raf=0;
    if(release.matches||document.hidden||!painter)return;
    if(t-previous<painter.frameTime){wake();return}
    const dt=Math.min(3,Math.max(.25,(t-previous)/16.667));previous=t;
    const ease=1-Math.pow(.86,dt),oldX=now.x;
    now.x+=(target.x-now.x)*ease;now.y+=(target.y-now.y)*ease;
    now.vel+=((now.x-oldX)/dt-now.vel)*(1-Math.pow(.8,dt));
    target.amp*=Math.pow(.9,dt);
    now.amp+=(target.amp-now.amp)*(1-Math.pow(.88,dt));
    const idle=now.amp<.002&&target.amp<.002;
    if(idle){now.amp=0;now.vel=0;target.amp=0}
    painter.draw();
    if(!idle)wake();
  }
  function wake(){if(!raf&&painter&&!release.matches)raf=requestAnimationFrame(tick)}
  function move(e){
    if(release.matches||!painter)return;
    target.x=e.clientX; target.y=e.clientY;
    if(now.amp<.01){now.x=target.x;now.y=target.y;now.vel=0}
    target.amp=1;
    wake();
  }
  function rest(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;previous=0;target.amp=now.amp=now.vel=0;
    if(painter&&!release.matches)painter.draw();
  }
  function motionPreference(){
    rest();cv.hidden=release.matches;
    if(release.matches)delete host.dataset.live;
    else if(!painter)install(true);
    else resize();
  }
  function schedule(){if(!sizing){sizing=true;requestAnimationFrame(resize)}}
  // Both views are local and share viewport coordinates. Listen passively so links, scrolling
  // and dragging controls keep their normal behavior.
  window.addEventListener('pointermove',move,{passive:true,capture:true});
  const frame=document.getElementById('review');
  frame.addEventListener('load',()=>{
    if(frame.hidden||!frame.contentWindow)return;
    frame.contentWindow.addEventListener('pointermove',move,{passive:true,capture:true});
  });
  document.addEventListener('visibilitychange',rest);
  window.addEventListener('resize',schedule,{passive:true});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(schedule).observe(host);
  new MutationObserver(()=>{if(painter&&!release.matches){painter.theme();painter.draw();}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(release.addEventListener)release.addEventListener('change',motionPreference);
  else release.addListener(motionPreference);
  motionPreference();
})();
