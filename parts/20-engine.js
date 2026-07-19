<script>
"use strict";
/* ============ core: theme, color, math ============ */
const TAU = Math.PI*2;
const clamp = (x,a,b)=>Math.min(b,Math.max(a,x));
const lerp = (a,b,t)=>a+(b-a)*t;
const T = {}; // theme vars
const themeListeners = [];
function readTheme(){
  const cs = getComputedStyle(document.documentElement);
  for (const k of ['bg','fig','figline','card','ink','ink2','ink3','rule','accent',
                   'accent-soft','lox','ch4','hot','steel','tile','good','bad','sky0','sky1'])
    T[k.replace('-','')] = cs.getPropertyValue('--'+k).trim();
  T.dark = (()=>{ const m = T.bg.match(/^#(..)(..)(..)/);
    return m ? parseInt(m[1],16)+parseInt(m[2],16)+parseInt(m[3],16) < 380 : false; })();
}
readTheme();
function onThemeChange(){ readTheme(); themeListeners.forEach(f=>f()); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onThemeChange);
new MutationObserver(onThemeChange).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

const _rgbCache = {};
function rgbOf(col){
  if (_rgbCache[col]) return _rgbCache[col];
  let r=128,g=128,b=128;
  let m = col.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
  if (m){ r=parseInt(m[1],16); g=parseInt(m[2],16); b=parseInt(m[3],16); }
  else if ((m = col.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/))){
    r=+m[1]; g=+m[2]; b=+m[3];
  }
  return _rgbCache[col] = [r,g,b];
}
// t in [0,1]: 0 = deep shade, 1 = highlight
function shade(hex, t){
  const [r,g,b] = rgbOf(hex);
  let R,G,B;
  if (t < 0.72){ const k = 0.35 + 0.65*(t/0.72); R=r*k; G=g*k; B=b*k; }
  else { const k = (t-0.72)/0.28*0.35; R=r+(255-r)*k; G=g+(255-g)*k; B=b+(255-b)*k; }
  return `rgb(${R|0},${G|0},${B|0})`;
}
function mix(hexA, hexB, t){
  const a=rgbOf(hexA), b=rgbOf(hexB);
  return `rgb(${lerp(a[0],b[0],t)|0},${lerp(a[1],b[1],t)|0},${lerp(a[2],b[2],t)|0})`;
}
const FSANS = (s,w)=>`${w||500} ${s}px "Avenir Next","Segoe UI",system-ui,sans-serif`;
const FMONO = s=>`${s}px "SF Mono",ui-monospace,Menlo,monospace`;

/* ============ 3D: meshes ============ */
// mesh = { v:[[x,y,z],...], f:[{i:[...], c:'#hex', two?, alpha?, unlit?, id?}] }
function revolve(profile, opt={}){
  const seg = opt.seg||26, a0 = opt.a0??0, a1 = opt.a1??TAU;
  const closed = Math.abs((a1-a0)-TAU) < 1e-6;
  const C = closed ? seg : seg+1;
  const v = [], f = [];
  for (let i=0;i<profile.length;i++){
    const [r,y] = profile[i];
    for (let j=0;j<C;j++){
      const a = a0 + (a1-a0)*j/seg;
      v.push([r*Math.cos(a), y, r*Math.sin(a)]);
    }
  }
  for (let i=0;i<profile.length-1;i++){
    if (profile[i][0]<1e-6 && profile[i+1][0]<1e-6) continue;
    for (let j=0;j<seg;j++){
      const j2 = closed ? (j+1)%seg : j+1;
      const aMid = a0 + (a1-a0)*(j+0.5)/seg;
      let c = opt.colorFn ? opt.colorFn(aMid, i) : opt.c, un = opt.unlit;
      if (Array.isArray(c)){ un = c[1]; c = c[0]; }
      f.push({ i:[i*C+j, i*C+j2, (i+1)*C+j2, (i+1)*C+j], c, two:opt.two||!closed,
               alpha:opt.alpha, unlit:un, id:opt.id });
    }
  }
  return {v,f};
}
function disc(r, y, opt={}){
  const seg = opt.seg||26, v=[[0,y,0]], f=[];
  for (let j=0;j<seg;j++){ const a=TAU*j/seg; v.push([r*Math.cos(a), y, r*Math.sin(a)]); }
  for (let j=0;j<seg;j++)
    f.push({i: opt.up ? [0, 1+(j+1)%seg, 1+j] : [0, 1+j, 1+(j+1)%seg],
            c:opt.c, two:opt.two, alpha:opt.alpha, unlit:opt.unlit, id:opt.id});
  return {v,f};
}
function boxMesh(sx, sy, sz, opt={}){
  const x=sx/2, y=sy/2, z=sz/2;
  const v=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
  const idx=[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]];
  return {v, f: idx.map(i=>({i, c:opt.c, alpha:opt.alpha, unlit:opt.unlit, id:opt.id}))};
}
function merge(...meshes){
  const v=[], f=[];
  for (const m of meshes){
    const off = v.length;
    for (const p of m.v) v.push(p);
    for (const fa of m.f) f.push({...fa, i: fa.i.map(k=>k+off)});
  }
  return {v,f};
}
function tx(m, dx, dy, dz){ for (const p of m.v){ p[0]+=dx; p[1]+=dy; p[2]+=dz; } return m; }
function rotY(m, a){ const c=Math.cos(a), s=Math.sin(a);
  for (const p of m.v){ const x=p[0]*c+p[2]*s, z=-p[0]*s+p[2]*c; p[0]=x; p[2]=z; } return m; }
function rotZ(m, a){ const c=Math.cos(a), s=Math.sin(a);
  for (const p of m.v){ const x=p[0]*c-p[1]*s, y=p[0]*s+p[1]*c; p[0]=x; p[1]=y; } return m; }
function rotXm(m, a){ const c=Math.cos(a), s=Math.sin(a);
  for (const p of m.v){ const y=p[1]*c-p[2]*s, z=p[1]*s+p[2]*c; p[1]=y; p[2]=z; } return m; }
function scaleM(m, k){ for (const p of m.v){ p[0]*=k; p[1]*=k; p[2]*=k; } return m; }

/* ============ 3D: render ============ */
const LIGHT = (()=>{ const l=[-0.42,0.62,0.66], n=Math.hypot(...l); return l.map(x=>x/n); })();
// view: {yaw, pitch, zoom(px/unit), dist(units), ox, oy}
let _rx=new Float64Array(1), _ry=new Float64Array(1), _rz=new Float64Array(1);
function drawMeshes(ctx, view, meshes, opts={}){
  // gather
  let nv=0; for (const m of meshes) nv+=m.v.length;
  if (_rx.length < nv){ _rx=new Float64Array(nv); _ry=new Float64Array(nv); _rz=new Float64Array(nv); }
  const P = new Float64Array(nv*4);
  const faces = [];
  let off=0;
  const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw);
  const cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
  const D=view.dist, Z=view.zoom, OX=view.ox, OY=view.oy;
  for (const m of meshes){
    for (let k=0;k<m.v.length;k++){
      const p=m.v[k];
      const x1=p[0]*cy+p[2]*sy, z1=-p[0]*sy+p[2]*cy;
      const y2=p[1]*cp - z1*sp, z2=p[1]*sp + z1*cp;
      const kk=off+k;
      _rx[kk]=x1; _ry[kk]=y2; _rz[kk]=z2;
      const s = Z*D/(D - z2);
      P[kk*2]=OX + x1*s; P[kk*2+1]=OY - y2*s;
    }
    for (const fa of m.f){
      const i0=fa.i[0]+off, i1=fa.i[1]+off, i2=fa.i[2]+off;
      const ax=_rx[i1]-_rx[i0], ay=_ry[i1]-_ry[i0], az=_rz[i1]-_rz[i0];
      const bx=_rx[i2]-_rx[i0], by=_ry[i2]-_ry[i0], bz=_rz[i2]-_rz[i0];
      let nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx;
      if (!fa.two && nz<=0) continue;
      if (nz<0){ nx=-nx; ny=-ny; nz=-nz; }
      const nl=Math.hypot(nx,ny,nz)||1;
      const lam = clamp((nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2])/nl, -1, 1);
      let zsum=0; for (const ii of fa.i) zsum+=_rz[ii+off];
      faces.push({fa, off, z:zsum/fa.i.length, lam});
    }
    off += m.v.length;
  }
  faces.sort((a,b)=>a.z-b.z);
  for (const {fa, off:o, lam} of faces){
    const col = fa.unlit ? fa.c : shade(fa.c, clamp(0.18+0.68*Math.max(lam,0)+0.14*Math.max(-lam,0)*0.3,0,1));
    ctx.beginPath();
    ctx.moveTo(P[(fa.i[0]+o)*2], P[(fa.i[0]+o)*2+1]);
    for (let k=1;k<fa.i.length;k++) ctx.lineTo(P[(fa.i[k]+o)*2], P[(fa.i[k]+o)*2+1]);
    ctx.closePath();
    ctx.globalAlpha = fa.alpha ?? 1;
    ctx.fillStyle = col;
    ctx.fill();
    if ((fa.alpha??1) > 0.9){ ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
}
function projectPoint(view, p){
  const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw);
  const cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
  const x1=p[0]*cy+p[2]*sy, z1=-p[0]*sy+p[2]*cy;
  const y2=p[1]*cp - z1*sp, z2=p[1]*sp + z1*cp;
  const s = view.zoom*view.dist/(view.dist - z2);
  return [view.ox + x1*s, view.oy - y2*s];
}

/* ============ widget harness ============ */
const widgets = [];
function widget(id, setup){
  const fig = document.getElementById(id);
  if (!fig) return;
  const canvas = fig.querySelector('canvas');
  const panel = fig.querySelector('.panel');
  const ctl = fig.querySelector('.ctl');
  const hint = fig.querySelector('.hint');
  const cssH = +canvas.getAttribute('height') || 400;
  const ctx = canvas.getContext('2d');
  let W=0, H=cssH, raf=0, playing=false, lastT=0;
  const api = {
    canvas, ctx, ctl, fig, panel,
    get W(){return W}, get H(){return H},
    invalidate(){ if (!raf) raf = requestAnimationFrame(frame); },
    startLoop(){ if (!playing){ playing=true; lastT=0; api.invalidate(); } },
    stopLoop(){ playing=false; },
    get playing(){ return playing; },
    dismissHint(){ if (hint) hint.classList.add('off'); },
  };
  let drawFn = null, tickFn = null;
  api.onDraw = f=>drawFn=f;
  api.onTick = f=>tickFn=f;
  function resize(){
    const dpr = Math.min(devicePixelRatio||1, 2);
    W = canvas.clientWidth || panel.clientWidth-30;
    H = cssH;
    canvas.style.height = cssH+'px';
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    api.invalidate();
  }
  function frame(ts){
    raf=0;
    api._frameN=(api._frameN||0)+1;
    if (playing && tickFn){
      const dt = lastT ? Math.min((ts-lastT)/1000, 0.05) : 0.016;
      lastT = ts;
      tickFn(dt);
    }
    ctx.clearRect(0,0,W,H);
    if (drawFn) drawFn(ctx);
    if (playing) raf = requestAnimationFrame(frame);
  }
  new ResizeObserver(resize).observe(canvas);
  themeListeners.push(()=>api.invalidate());
  widgets.push(api);
  setup(api);
  resize();
  return api;
}
// drag-to-orbit helper
function orbit(api, st, opt={}){
  const c = api.canvas;
  let dragging=false, px=0, py=0, moved=false;
  c.addEventListener('pointerdown', e=>{
    dragging=true; moved=false; px=e.clientX; py=e.clientY;
    c.setPointerCapture(e.pointerId);
    api.dismissHint();
  });
  c.addEventListener('pointermove', e=>{
    if (!dragging) return;
    const dx=e.clientX-px, dy=e.clientY-py;
    if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
    moved=true;
    px=e.clientX; py=e.clientY;
    st.yaw += dx*0.008;
    st.pitch = clamp(st.pitch + dy*0.006, opt.minPitch??-0.35, opt.maxPitch??1.1);
    if (opt.onDrag) opt.onDrag();
    api.invalidate();
    e.preventDefault();
  });
  const up = e=>{ dragging=false; if (opt.onUp) opt.onUp(moved); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
}

/* ============ UI controls ============ */
function uiSlider(parent, o){
  const g = document.createElement('div'); g.className='group';
  const lab = document.createElement('label'); lab.textContent = o.label;
  const inp = document.createElement('input'); inp.type='range';
  inp.min=o.min; inp.max=o.max; inp.step=o.step??1; inp.value=o.value;
  const out = document.createElement('output');
  const upd = ()=>{
    const p = (inp.value-o.min)/(o.max-o.min)*100;
    inp.style.setProperty('--p', p+'%');
    out.textContent = o.fmt ? o.fmt(+inp.value) : inp.value;
  };
  inp.addEventListener('input', ()=>{ upd(); o.onInput && o.onInput(+inp.value); });
  g.append(lab, inp, out); parent.appendChild(g); upd();
  return { get value(){ return +inp.value; },
           set(v){ inp.value=v; upd(); }, el:g, input:inp };
}
function uiSeg(parent, o){
  const s = document.createElement('div'); s.className='seg';
  if (o.label){ const lab=document.createElement('label'); lab.textContent=o.label;
    const g=document.createElement('div'); g.className='group'; g.style.flex='0 1 auto';
    g.append(lab, s); parent.appendChild(g);
  } else parent.appendChild(s);
  let val = o.value ?? o.options[0];
  const btns = o.options.map(op=>{
    const b=document.createElement('button');
    b.textContent=op; b.setAttribute('aria-pressed', op===val);
    b.addEventListener('click', ()=>{
      val=op;
      btns.forEach(x=>x.setAttribute('aria-pressed', x===b));
      o.onChange && o.onChange(op);
    });
    s.appendChild(b); return b;
  });
  return { get value(){return val},
    set(v){ val=v; btns.forEach((x,i)=>x.setAttribute('aria-pressed', o.options[i]===v)); } };
}
function uiBtn(parent, label, onClick, ghost){
  const b=document.createElement('button');
  b.className = ghost?'ghost':'act'; b.textContent=label;
  b.addEventListener('click', onClick); parent.appendChild(b);
  return b;
}
function uiReadout(parent, label){
  const g=document.createElement('div'); g.className='group'; g.style.flex='0 1 auto'; g.style.minWidth='0';
  const lab=document.createElement('label'); lab.textContent=label;
  const out=document.createElement('output'); out.style.textAlign='left'; out.style.minWidth='7em';
  g.append(lab,out); parent.appendChild(g);
  return { set(v){ out.textContent=v; } };
}
/* small 2d helpers */
function rr(ctx,x,y,w,h,r){
  ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}
</script>
