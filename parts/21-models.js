<script>
"use strict";
/* ============ vehicle geometry ============ */
function prism(poly, th, c, opt={}){
  const n = poly.length, v=[], f=[];
  for (const p of poly) v.push([p[0], p[1],  th/2]);
  for (const p of poly) v.push([p[0], p[1], -th/2]);
  f.push({i: poly.map((_,k)=>k), c, two:true, id:opt.id});
  f.push({i: poly.map((_,k)=>n + (n-1-k)), c, two:true, id:opt.id});
  for (let k=0;k<n;k++){
    const k2=(k+1)%n;
    f.push({i:[k,k2,n+k2,n+k], c, two:true, id:opt.id});
  }
  return {v,f};
}
/* ---- procedural detail helpers ---- */
const hashI=(a,b)=>{ const x=Math.sin(a*127.1+b*311.7)*43758.5453; return x-Math.floor(x); };
// quantized per-panel albedo jitter (stable across frames, bounded color cache)
const jq=(base,i,j,amp)=>mix(base,'#000000', amp*Math.floor(hashI(i,j)*5)/5);
function bandProf(r,y0,y1,step){
  const p=[[r,y0]];
  for (let y=y0+step; y<y1-0.01; y+=step) p.push([r,y]);
  p.push([r,y1]); return p;
}
function subdiv(prof){ // insert midpoints so weld banding continues up the nose
  const out=[prof[0]];
  for (let i=1;i<prof.length;i++){
    const [r0,y0]=prof[i-1],[r1,y1]=prof[i];
    out.push([(r0+r1)/2,(y0+y1)/2], prof[i]);
  }
  return out;
}
function strut(a,b,th,c){ // box beam between two 3D points
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], L=Math.hypot(...d)||1;
  const u=d.map(x=>x/L), m=boxMesh(th,L,th,{c});
  tx(m,0,L/2,0);
  const s=Math.hypot(u[0],u[2]);
  if (s>1e-6){ rotZ(m, Math.acos(clamp(u[1],-1,1))); rotY(m, Math.atan2(u[2],-u[0])); }
  else if (u[1]<0) rotZ(m, Math.PI);
  return tx(m, a[0],a[1],a[2]);
}
function bellMesh(rS, c){ // curved Raptor bell + powerhead
  const prof=[[0.17,0.85],[0.24,0.55],[0.27,0.28],[0.33,0.0],[0.42,-0.42],[0.51,-0.9],[0.575,-1.3],[0.60,-1.5]]
    .map(([r,y])=>[r*rS,y*rS]);
  return merge(
    revolve(prof,{seg:14,c}),
    tx(revolve([[0.14,0],[0.15,0.55],[0.10,0.8]].map(([r,y])=>[r*rS*1.4,y*rS*1.5]),
      {seg:8,c:mix(c,'#000000',0.25)}),0,0.7*rS,0));
}
function gridFinMesh(c){ // lattice waffle, x outward 0..2.6, y 0..3.8
  const p=[], dk=mix(c,'#000000',0.18);
  const fr=(x,y,w,h)=>p.push(tx(boxMesh(w,h,0.44,{c}),x,y,0));
  fr(1.3,0.07,2.6,0.14); fr(1.3,3.73,2.6,0.14); fr(0.07,1.9,0.14,3.8); fr(2.53,1.9,0.14,3.8);
  for (let k=1;k<5;k++) p.push(tx(boxMesh(0.075,3.55,0.36,{c:dk}), k*0.52, 1.9, 0));
  for (let k=1;k<6;k++) p.push(tx(boxMesh(2.4,0.075,0.36,{c:dk}), 1.3, k*0.633, 0));
  return merge(...p);
}
const SHIP_PROF = subdiv([[4.5,29],[4.42,33],[4.15,37],[3.6,41],[2.85,44.5],[2.0,47.5],[1.15,50],[0.45,51.4],[0,52.2]]);
const SHIP_FULL = bandProf(4.5,0,29,1.81).concat(SHIP_PROF.slice(1));
// shared hull base color (also used by the reentry heat figure)
function hullBase(a,y,i,tiles){
  a=((a%TAU)+TAU)%TAU;
  const j=Math.floor(a*10.2);
  const tile = tiles && a>0.10 && a<Math.PI-0.10 && y<50.5;
  return tile ? jq(T.tile,i,j,0.16) : jq(T.steel,i,j,0.06);
}
// Ship: origin at its base, +y up. Tiles centered on +z side.
function shipMesh(o={}){
  const seg=o.seg||40;
  const steel=o.steel||T.steel, tileC=o.tileC||T.tile;
  const parts=[];
  const prof=SHIP_FULL;
  const hull = revolve(prof, {seg, colorFn:(a,i)=>{
    const y=prof[i][1];
    if (o.heatFn){ const h=o.heatFn(a, y, i); if (h) return h; }
    return hullBase(a, y, i, o.tiles??true);
  }, id:o.id});
  parts.push(hull);
  // flap-root hinge fairings
  const fairC = mix(tileC, steel, 0.35);
  for (const s of [1,-1]){
    parts.push(tx(prism([[0,0],[s*0.55,0.9],[s*0.55,9.6],[0,10.8]].map(p=>[p[0],p[1]]),1.05,fairC),
      s*4.42, 1.4, 0.55));
    parts.push(tx(prism([[0,0],[s*0.4,0.6],[s*0.4,4.2],[0,5.0]],0.8,fairC), s*2.7, 43.3, 0.30));
  }
  if (o.flaps??true){
    const dark = mix(tileC, steel, 0.25);
    const aft = [[0,0],[3.4,0.9],[3.0,7.2],[0,10.6]];
    const fore = [[0,0],[2.2,0.7],[1.9,4.3],[0,5.4]];
    const mirror = p=>p.map(q=>[-q[0],q[1]]).reverse();
    parts.push(tx(prism(aft, 0.55, dark, {id:'aflap'}), 4.35, 1.6, 0.55));
    parts.push(tx(prism(mirror(aft), 0.55, dark, {id:'aflap'}), -4.35, 1.6, 0.55));
    parts.push(tx(prism(fore, 0.45, dark, {id:'fflap'}), 2.62, 43.6, 0.30));
    parts.push(tx(prism(mirror(fore), 0.45, dark, {id:'fflap'}), -2.62, 43.6, 0.30));
  }
  if (o.engines){
    const bc = mix(steel, '#000000', 0.42);
    for (let k=0;k<3;k++){
      const a=TAU*k/3 + Math.PI/6;
      parts.push(tx(bellMesh(1.0, bc), 1.3*Math.cos(a), 0.4, 1.3*Math.sin(a)));
    }
    for (let k=0;k<3;k++){
      const a=TAU*k/3 - Math.PI/6;
      parts.push(tx(bellMesh(1.75, mix(bc,'#000000',0.15)), 2.9*Math.cos(a), 0.9, 2.9*Math.sin(a)));
    }
  }
  if (o.plume){
    const L = 10*o.plume;
    parts.push(tx(revolve([[0.9,-1],[2.4,-1-L]],{seg:12,c:T.hot,alpha:0.4,unlit:true}),0,0,0));
    parts.push(tx(revolve([[0.45,-1],[1.1,-1-L*0.7]],{seg:10,c:'#ffdf9e',alpha:0.75,unlit:true}),0,0,0));
  }
  return merge(...parts);
}
// Booster: origin at base, 71 m tall incl hot-stage ring.
function boosterMesh(o={}){
  const seg=o.seg||40;
  const steel=o.steel||T.steel;
  const dark = mix(T.tile, steel, 0.3);
  const parts=[];
  const prof=bandProf(4.5,2,66.5,1.83);
  parts.push(revolve(prof,{seg, colorFn:(a,i)=>{
    const j=Math.floor(((a%TAU)+TAU)%TAU*10.2);
    return jq(steel,i+40,j,0.06);
  }, id:o.id}));
  parts.push(revolve([[4.5,0],[4.5,2]],{seg,c:dark,id:o.id}));
  // hot-stage ring with flange lips + vents
  parts.push(revolve([[4.5,66.5],[4.62,66.75],[4.54,67.0],[4.54,69.0],[4.62,69.25],[4.5,69.5]],
    {seg, colorFn:(a,i)=>{
      if (i===1||i===2){ const k=Math.floor(((a%TAU)+TAU)%TAU/(TAU/seg));
        return k%2 ? mix(dark,'#000000',0.45) : dark; }
      return mix(dark, steel, 0.4);
    }, id:'ring'}));
  parts.push(disc(4.5, 69.5, {seg, c:dark, up:true, id:'ring'}));
  // raceway conduit + chine fairings
  parts.push(rotY(tx(boxMesh(0.32,60,0.55,{c:mix(steel,'#000000',0.12)}), 4.6, 33, 0), 2.6));
  for (const ang of [2.2, 3.6])
    parts.push(rotY(tx(prism([[0,1.5],[0.6,3.5],[0.6,13],[0,15]],1.5,mix(steel,'#000000',0.08)), 4.28, 0, 0), ang));
  if (o.fins??true){
    const finC = mix(steel,'#000000',0.22);
    for (let k=0;k<4;k++){
      const fin = tx(gridFinMesh(finC), 4.4, 61.8, 0);
      parts.push(rotY(fin, Math.PI/4 + k*Math.PI/2));
      // catch hardpoint pins under the fins
      parts.push(rotY(tx(boxMesh(0.9,0.6,0.6,{c:mix(steel,'#000000',0.3)}), 4.75, 60.6, 0), Math.PI/4 + k*Math.PI/2));
    }
  }
  if (o.engines){
    const bc = mix(steel,'#000000',0.42);
    const eng = (r,n,a0,s)=>{ for (let k=0;k<n;k++){ const a=a0+TAU*k/n;
      parts.push(tx(bellMesh(s, bc), r*Math.cos(a), 0.35, r*Math.sin(a))); } };
    eng(0.8,3,0,0.95); eng(2.3,10,0.2,0.95); eng(3.75,20,0.15,0.95);
  }
  if (o.plume){
    const L = o.plumeLen ?? 26;
    parts.push(revolve([[2.6,-1],[4.3,-1-L*o.plume]],{seg:14,c:T.hot,alpha:0.35,unlit:true}));
    parts.push(revolve([[1.4,-1],[2.2,-1-L*0.75*o.plume]],{seg:12,c:'#ffdf9e',alpha:0.7,unlit:true}));
  }
  return merge(...parts);
}

/* ============ W1: hero stack ============ */
widget('w-hero', api=>{
  const st = {yaw:Math.PI+0.55, pitch:0.10, sep:0};
  orbit(api, st);
  uiSlider(api.ctl, {label:'Hot-stage separation', min:0, max:1, step:0.01, value:0,
    fmt:v=>v<0.03?'mated':`+${(v*3).toFixed(1)} s`,
    onInput:v=>{ st.sep=v; api.invalidate(); }});
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const zoom = Math.min((H-70)/158, W/85);
    const view = {yaw:st.yaw, pitch:st.pitch, zoom, dist:420, ox:W/2, oy:H-28};
    // ruler
    ctx.strokeStyle = T.figline; ctx.fillStyle = T.ink3;
    ctx.font = FSANS(10.5); ctx.textAlign='left'; ctx.lineWidth=1;
    for (let m=0;m<=150;m+=25){
      const sy = view.oy - m*zoom;
      if (sy < 14) continue;
      ctx.setLineDash(m?[3,5]:[]);
      ctx.beginPath(); ctx.moveTo(14, sy); ctx.lineTo(W-14, sy); ctx.stroke();
      if (m) ctx.fillText(m+' m', 16, sy-4);
    }
    ctx.setLineDash([]);
    const sep = st.sep;
    const shipY = 71 + sep*sep*38;
    const meshes = [ boosterMesh({}),
      tx(shipMesh({engines: sep>0.02, plume: sep>0.02 ? Math.min(1, sep*3) : 0}), 0, shipY, 0) ];
    glDraw(api, view, meshes, {ground:0, groundR:34, aoR:5.5});
    // annotations
    ctx.font = FSANS(11.5,600); ctx.fillStyle = T.ink2; ctx.textAlign='left';
    const lab = (p, txt, sub)=>{
      const s = projectPoint(view, p);
      const lx = W - 188;
      ctx.strokeStyle=T.ink3; ctx.lineWidth=1; ctx.setLineDash([2,3]);
      ctx.beginPath(); ctx.moveTo(s[0]+8, s[1]); ctx.lineTo(lx-8, s[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle=T.ink; ctx.fillText(txt, lx, s[1]-2);
      ctx.fillStyle=T.ink3; ctx.font=FSANS(10.5); ctx.fillText(sub, lx, s[1]+11);
      ctx.font = FSANS(11.5,600);
    };
    if (W > 620){
      lab([4.5, shipY+40, 0], 'Starship ("the Ship")', '52 m · 6 Raptors · comes home');
      lab([4.6, 68, 0], 'Hot-stage ring', 'vented · takes the blast');
      lab([4.5, 30, 0], 'Super Heavy booster', '71 m · 33 Raptors · tower-caught');
    }
  });
});

/* ============ W2: lineup ============ */
function bandRocket(bands, opt={}){
  // bands: [{h, r0, r1?, c}]  stacked from y=0
  const parts=[]; let y=0;
  const seg = opt.seg||18;
  for (const b of bands){
    const r1 = b.r1 ?? b.r0;
    parts.push(revolve([[b.r0,y],[r1,y+b.h]],{seg,c:b.c}));
    y += b.h;
  }
  return {mesh:merge(...parts), h:y};
}
widget('w-lineup', api=>{
  const st = {yaw:0.35, pitch:0.06};
  const card = api.fig.querySelector('.infocard');
  let hover = 6;
  const wh = T.dark?'#c9d2da':'#e8ecef', wh2=T.dark?'#aab4be':'#d5dade';
  const R = [
    {name:'Saturn V', h:110.6, x:0, info:['USA · 1967–1973','140 t to LEO','13 flights, 12 successes','$1.5B/launch (2024$)'],
     d:'The Apollo Moon rocket. Still the record-holder for payload actually flown. Every gram expended.',
     build:()=>{
       const m=bandRocket([
         {h:42,r0:5.05,c:wh},{h:1.2,r0:5.05,c:'#3a3f45'},{h:24.9,r0:5.05,c:wh},
         {h:1,r0:5.05,c:'#3a3f45'},{h:4,r0:5.05,r1:3.3,c:wh2},{h:17.8,r0:3.3,c:wh},
         {h:3.2,r0:3.3,r1:1.95,c:wh2},{h:8.5,r0:1.95,r1:1.6,c:'#9aa3ab'},{h:9,r0:0.3,c:'#6a7278'}]).mesh;
       const f=[];
       for (let k=0;k<4;k++)
         f.push(rotY(tx(prism([[0,0],[2.3,0.3],[0,4.2]],0.4,'#3a3f45'),4.85,0.2,0), 0.5+k*Math.PI/2));
       return merge(m,...f);
     }},
    {name:'N1', h:105, x:1, info:['USSR · 1969–1972','95 t to LEO (design)','4 flights, 4 failures','30 engines on stage 1'],
     d:'The Soviet Moon rocket. Its 30-engine first stage was never ground-tested as a unit — a cautionary tale Starship answers with cheap, testable vehicles.',
     build:()=>bandRocket([
       {h:30,r0:8.4,r1:5.1,c:'#9aa39b'},{h:20,r0:5.1,r1:3.75,c:wh2},
       {h:12,r0:3.75,r1:3.0,c:'#9aa39b'},{h:33,r0:3.0,c:wh},{h:10,r0:3.0,r1:0.4,c:wh2}]).mesh},
    {name:'Space Shuttle', h:56.1, x:2, info:['USA · 1981–2011','27.5 t + crewed orbiter','135 flights, 2 lost','~$1.6B/launch (2024$)'],
     d:'The first partial-reuse attempt: orbiter and boosters were recovered but needed months of refurbishment. Starship is largely a response to why the Shuttle stayed expensive.',
     build:()=>{
       const tank = bandRocket([{h:2,r0:3.0,r1:4.2,c:'#c26d3a'},{h:40,r0:4.2,c:'#c26d3a'},{h:5,r0:4.2,r1:0.5,c:'#b0622f'}]).mesh;
       const srb = ()=>bandRocket([{h:38.5,r0:1.85,c:wh},{h:4,r0:1.85,r1:0.4,c:wh2}]).mesh;
       const orb = merge(
         tx(bandRocket([{h:28,r0:2.4,r1:2.2,c:wh}]).mesh, 0,3,0),
         tx(prism([[0,0],[9,0],[8,3],[1.5,13],[0,13]],1.2,wh2),0,3,7.2),
         tx(boxMesh(3.5,7,1.4,{c:wh2}),0,29,7.4));
       return merge(tank, tx(srb(),-6.2,0,0), tx(srb(),6.2,0,0), tx(rotY(orb,Math.PI/2),0,0,6.8));
     }},
    {name:'SLS Block 1', h:98, x:3, info:['USA · 2022–','95 t to LEO','Artemis lunar launcher','~$2–4B/launch'],
     d:'NASA\'s expendable heavy-lifter, built largely from Shuttle-derived parts. Flies the Orion capsule that Starship HLS will meet at the Moon.',
     build:()=>{
       const core = bandRocket([{h:2,r0:3.2,r1:4.2,c:'#c26d3a'},{h:62,r0:4.2,c:'#c26d3a'},
         {h:4,r0:4.2,r1:2.55,c:wh},{h:13,r0:2.55,c:wh},{h:4,r0:2.55,r1:1.6,c:wh2},{h:9,r0:0.35,c:'#6a7278'}]).mesh;
       const srb = ()=>bandRocket([{h:47,r0:1.85,c:wh},{h:5,r0:1.85,r1:0.4,c:wh2}]).mesh;
       return merge(core, tx(srb(),-6.1,0,0), tx(srb(),6.1,0,0));
     }},
    {name:'Falcon Heavy', h:70, x:4, info:['USA · 2018–','63.8 t expendable','Side boosters land back','$97M–150M/launch'],
     d:'Three Falcon 9 cores strapped together. Proved booster reuse pays — and that strapping cores together is harder than it looks.',
     build:()=>{
       const core = ()=>bandRocket([{h:44,r0:1.83,c:wh},{h:2,r0:1.83,c:'#3a3f45'}]).mesh;
       const side = ()=>bandRocket([{h:44,r0:1.83,c:wh},{h:3.5,r0:1.83,r1:0.5,c:wh2}]).mesh;
       return merge(core(),
         tx(side(),-3.7,0,0), tx(side(),3.7,0,0),
         tx(bandRocket([{h:11,r0:1.83,c:wh},{h:2,r0:1.83,r1:2.6,c:wh},{h:7,r0:2.6,c:wh},{h:4,r0:2.6,r1:0.5,c:wh2}]).mesh,0,46,0));
     }},
    {name:'New Glenn', h:98, x:5, info:['USA · 2025–','~45 t to LEO','First stage lands on ship','7 m fairing'],
     d:'Blue Origin\'s reusable-first-stage heavy. The closest philosophical cousin to Starship flying today — but its second stage is still expended.',
     build:()=>bandRocket([
       {h:57,r0:3.5,c:wh},{h:1.5,r0:3.5,c:'#3d6a9e'},{h:22,r0:3.5,c:wh},{h:12,r0:3.5,r1:1.4,c:wh2},{h:5,r0:1.4,r1:0.2,c:wh2}]).mesh},
    {name:'Starship V2', h:123.1, x:6, info:['USA · 2023–','~100 t to LEO, fully reusable','Both stages return','goal: <$10M/launch'],
     d:'The subject of this essay. Taller than Saturn V, twice the thrust, designed to fly again the same day.',
     build:()=>merge(boosterMesh({seg:18}), tx(shipMesh({seg:18}),0,71,0))},
  ];
  R.forEach(r=>{ r.cache=null; });
  const SLOT = 24;
  const cx = i=>(i-3)*SLOT;
  function setCard(i){
    const r=R[i];
    card.innerHTML = `<span class="n">${r.name}</span><span class="stat"><b>${r.h} m</b></span>`+
      r.info.map(s=>`<span class="stat">${s}</span>`).join('')+
      `<span class="d" style="flex-basis:100%">${r.d}</span>`;
  }
  setCard(6);
  orbit(api, st, {maxPitch:0.5, minPitch:-0.15});
  api.canvas.addEventListener('pointermove', e=>{
    const rect=api.canvas.getBoundingClientRect();
    const mx = e.clientX-rect.left;
    const zoom = Math.min((api.H-84)/125, api.W/175);
    const i = clamp(Math.round((mx-api.W/2)/(SLOT*zoom))+3, 0, 6);
    if (i!==hover){ hover=i; setCard(i); api.invalidate(); }
  });
  let themeKey = '';
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    if (themeKey !== T.bg){ themeKey=T.bg; R.forEach(r=>r.cache=null); }
    const zoom = Math.min((H-84)/125, W/175);
    const oy = H-(W<640?72:46);
    // height grid
    ctx.font=FSANS(10.5); ctx.fillStyle=T.ink3; ctx.textAlign='left'; ctx.lineWidth=1;
    for (let m=0;m<=125;m+=25){
      const sy = oy - m*zoom;
      ctx.strokeStyle=T.figline; ctx.setLineDash(m?[3,5]:[]);
      ctx.beginPath(); ctx.moveTo(12,sy); ctx.lineTo(W-12,sy); ctx.stroke();
      if (m) ctx.fillText(m+' m', 13, sy-3);
    }
    ctx.setLineDash([]);
    for (let i=0;i<R.length;i++){
      const r=R[i];
      if (!r.cache) r.cache = r.build();
      const m = r.cache;
      const view = {yaw:st.yaw, pitch:st.pitch, zoom, dist:900, ox:W/2 + cx(i)*zoom, oy};
      if (i===hover){
        ctx.strokeStyle = T.dark?'rgba(226,128,63,.5)':'rgba(200,95,36,.4)';
        ctx.lineWidth=1.6;
        ctx.beginPath(); ctx.ellipse(view.ox, oy+5, 9*zoom, 2.3*zoom, 0,0,TAU); ctx.stroke();
      }
      glDraw(api, view, [m], {ground:0, groundR:13, aoR:r.name==='Starship V2'?5.5:6.5});
      ctx.textAlign='center';
      const stag = W<640 ? (i%2)*24 : 0;
      ctx.font = FSANS(10.5, i===hover?600:500);
      ctx.fillStyle = i===hover?T.accent:T.ink2;
      ctx.fillText(r.name, view.ox, oy+16+stag);
      ctx.fillStyle = T.ink3; ctx.font=FSANS(10);
      ctx.fillText(r.h+' m', view.ox, oy+29+stag);
    }
    // human inset
    if (W<640) return;
    const hx = W-40, hy = oy-2;
    const hh = 42;
    ctx.strokeStyle=T.ink3; ctx.setLineDash([3,3]);
    ctx.beginPath(); ctx.arc(hx, hy-hh*0.45, hh*0.62, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    const py = hy-4;
    ctx.strokeStyle=T.ink2; ctx.lineWidth=1.6; ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(hx, py); ctx.lineTo(hx-hh*0.14, py-hh*0.35); ctx.moveTo(hx, py);
    ctx.lineTo(hx+hh*0.14, py-hh*0.35);
    ctx.moveTo(hx, py-hh*0.35); ctx.lineTo(hx, py-hh*0.72);
    ctx.moveTo(hx-hh*0.2, py-hh*0.5); ctx.lineTo(hx+hh*0.2, py-hh*0.58);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, py-hh*0.82, hh*0.1, 0, TAU); ctx.stroke();
    ctx.lineWidth=1; ctx.textAlign='center'; ctx.font=FSANS(9.5); ctx.fillStyle=T.ink3;
    ctx.fillText('you, magnified', hx, hy+16);
  });
});

/* ============ W3: cutaway ============ */
widget('w-cutaway', api=>{
  const st = {yaw:-0.12, pitch:0.05, peel:0.62, sel:null};
  orbit(api, st, {maxPitch:0.5, minPitch:-0.2});
  uiSlider(api.ctl, {label:'Peel the hull', min:0, max:1, step:0.01, value:0.62,
    fmt:v=>v<0.02?'sealed':Math.round(v*235)+'°',
    onInput:v=>{ st.peel=v; api.invalidate(); }});
  const LBL = [
    ['engines','Raptor engines ×33', [3.2,-0.8,0], 'L', 0.955],
    ['blox','LOX tank (~2,600 t)', [0,22,-3.0], 'L', 0.70],
    ['down','CH₄ downcomer', [0,30,0], 'L', 0.58],
    ['bch4','CH₄ tank (~800 t)', [0,55,-2.6], 'L', 0.40],
    ['fin','Grid fin ×4', [-5.6,63.5,0], 'L', 0.245],
    ['ring','Hot-stage ring', [-4.6,68,0], 'L', 0.16],
    ['ship-eng','Ship engines: 3 sea-level + 3 vacuum', [2.5,70,0], 'R', 0.90],
    ['slox','Ship LOX tank', [0,71+12,-2.6], 'R', 0.66],
    ['dome','Common dome', [0,71+21,-2.0], 'R', 0.545],
    ['sch4','Ship CH₄ tank', [0,71+28,-2.4], 'R', 0.44],
    ['bay','Payload bay', [0,71+38,-1.5], 'R', 0.30],
    ['hdr','Header tanks (landing propellant)', [0,71+45.5,0], 'R', 0.145],
    ['aflap','Aft flap ×2', [6.3,71+5,0.6], 'R', 0.78],
    ['tiles','~18,000 heat-shield tiles', [0,71+16,4.4], 'R', 0.575],
  ];
  const box = api.fig.querySelector('.lblbox');
  const els = LBL.map(([id,txt,, side, fy])=>{
    const el = document.createElement('div');
    el.className='lbl'; el.textContent=txt;
    el.style[side==='L'?'left':'right'] = '0.9rem';
    el.dataset.id=id;
    el.addEventListener('click', ()=>{
      st.sel = st.sel===id ? null : id;
      els.forEach(e2=>e2.classList.toggle('onn', e2.dataset.id===st.sel));
      api.invalidate();
    });
    box.appendChild(el);
    return el;
  });
  function layoutLabels(view){
    const ch = api.canvas.getBoundingClientRect();
    const bh = box.getBoundingClientRect();
    const off = ch.top - bh.top;
    for (const side of ['L','R']){
      const grp = LBL.map((l,k)=>({k, side:l[3], p:projectPoint(view, l[2])}))
        .filter(g=>g.side===side)
        .sort((a,b)=>a.p[1]-b.p[1]);
      let prev = -1e9;
      for (const g of grp){
        let y = clamp(g.p[1]-11, 8, api.H-30);
        y = Math.max(y, prev + 27);
        prev = y;
        els[g.k].style.top = (off + y) + 'px';
        els[g.k].dataset.ay = g.p[0]; els[g.k].dataset.by = g.p[1];
      }
    }
  }
  const hl = (id, base)=> st.sel===null ? base : (st.sel===id ? mix(base, T.accent, 0.5) : mix(base, T.fig, 0.55));
  function domeMesh(r, yc, h, c, id, up){
    const prof=[]; const N=5;
    for (let k=0;k<=N;k++){
      const t=k/N;
      prof.push([r*Math.cos(t*Math.PI/2), yc + (up?1:-1)*h*Math.sin(t*Math.PI/2)]);
    }
    if (!up) prof.reverse();
    return revolve(prof,{seg:22,c,two:true,id});
  }
  function build(){
    const gap = st.peel*4.1;
    const a0 = Math.PI/2 + gap/2, a1 = Math.PI/2 + TAU - gap/2;
    const seg=36;
    const steel=T.steel, tileC=T.tile;
    const shellOpt = {seg, a0, a1, two:true};
    const parts=[];
    const liq = (r,y0,y1,c,id)=>{ parts.push(revolve([[r,y0],[r,y1]],{seg:20,c,id}));
      parts.push(disc(r,y1,{seg:20,c:mix(c,'#ffffff',T.dark?0.12:0.3),up:true,id})); };
    const loxC = hl('blox', T.lox);
    const ch4C = hl('bch4', T.ch4);
    // booster hull
    parts.push(revolve([[4.5,0],[4.5,66.5]], {...shellOpt, colorFn:()=>hl('bhull', steel), id:'bhull'}));
    parts.push(revolve([[4.54,66.5],[4.54,69.5]],{...shellOpt, colorFn:a=>{
      const k=Math.floor(((a%TAU)+TAU)%TAU/(TAU/seg));
      return hl('ring', k%2 ? mix(T.tile,'#000000',0.35) : mix(T.tile, steel, 0.3));
    }, id:'ring'}));
    // booster interior
    liq(4.05, 4.5, 38, loxC, 'blox');
    liq(4.05, 46, 62, ch4C, 'bch4');
    parts.push(domeMesh(4.1, 44.5, 2.2, hl('dome', mix(steel, T.card, 0.45)), 'bdome', false));
    parts.push(domeMesh(4.1, 64.5, 2.0, mix(steel, T.card, 0.45), 'bdome2', true));
    parts.push(revolve([[0.55,3],[0.55,45]],{seg:10,c:hl('down', mix(T.ch4, T.ink, 0.15)),id:'down'}));
    // interior stringers + slosh baffles (booster)
    const ribC = mix(steel,'#000000',0.15);
    const ribs=(arr,r,y0,y1,n)=>{ for(let k=0;k<n;k++)
      arr.push(rotY(tx(boxMesh(0.10,y1-y0,0.30,{c:ribC}), r, (y0+y1)/2, 0), TAU*(k+0.5)/n)); };
    ribs(parts,4.34,4.5,43,20); ribs(parts,4.34,46.5,63.5,20);
    for (const by of [15,28,40]) parts.push(revolve([[4.3,by],[3.9,by-0.15]],{seg:24,c:ribC}));
    // engine feed manifold
    parts.push(revolve([[2.2,2.0],[2.75,2.35],[2.2,2.7]],{seg:20,c:hl('engines',mix(steel,'#000000',0.3)),id:'engines'}));
    // booster engines
    const bell=mix(steel,'#000000',0.42);
    const eng=(r,n,a0e)=>{ for(let k=0;k<n;k++){ const a=a0e+TAU*k/n;
      parts.push(tx(revolve([[0.3,1.4],[0.65,-1.2]],{seg:8,c:hl('engines',bell),id:'engines'}), r*Math.cos(a),0,r*Math.sin(a))); } };
    eng(0.9,3,0); eng(2.35,10,0.3); eng(3.75,14,0.15);
    // fins
    const finC = hl('fin', mix(steel,'#000000',0.22));
    for (let k=0;k<4;k++)
      parts.push(rotY(tx(prism([[0,0],[2.5,0],[2.5,3.8],[0,3.8]],0.45,finC,{id:'fin'}),4.4,61.8,0), Math.PI/4+k*Math.PI/2));
    // ship
    const shipParts=[];
    shipParts.push(revolve(SHIP_FULL, {...shellOpt, colorFn:(a,i)=>{
      a=((a%TAU)+TAU)%TAU;
      const t = a>0.10 && a<Math.PI-0.10 && SHIP_FULL[i][1]<50.5;
      const j=Math.floor(a*10.2);
      return t ? hl('tiles', jq(tileC,i,j,0.16)) : hl('shull', jq(steel,i,j,0.06));
    }, id:'shull'}));
    ribs(shipParts,4.34,4.5,16,20); ribs(shipParts,4.32,23,30.5,20);
    for (const by of [10,27]) shipParts.push(revolve([[4.28,by],[3.9,by-0.15]],{seg:24,c:ribC}));
    // header-tank feed line down the axis
    shipParts.push(tx(revolve([[0.14,2],[0.14,44]],{seg:8,c:mix(T.lox,T.ink,0.25)}),0.85,0,0));
    const sloxC = hl('slox', T.lox);
    const sch4C = hl('sch4', T.ch4);
    shipParts.push(revolve([[4.05,4.5],[4.05,17]],{seg:20,c:sloxC,id:'slox'}));
    shipParts.push(disc(4.05,17,{seg:20,c:mix(sloxC,'#ffffff',T.dark?0.12:0.3),up:true,id:'slox'}));
    shipParts.push(revolve([[4.0,23],[4.0,31]],{seg:20,c:sch4C,id:'sch4'}));
    shipParts.push(disc(4.0,31,{seg:20,c:mix(sch4C,'#ffffff',T.dark?0.12:0.3),up:true,id:'sch4'}));
    shipParts.push(domeMesh(4.05, 21.5, 2.0, hl('dome', mix(steel, T.card, 0.45)), 'dome', false));
    shipParts.push(domeMesh(3.9, 33.5, 1.8, mix(steel, T.card, 0.45), 'dome2', true));
    // headers
    shipParts.push(tx(revolve([[0.01,-1.2],[0.9,-0.7],[1.2,0],[0.9,0.7],[0.01,1.2]],{seg:14,c:hl('hdr',mix(T.lox,T.card,0.1)),id:'hdr'}),0,45.5,0));
    shipParts.push(tx(revolve([[0.01,-1.0],[0.75,-0.55],[1.0,0],[0.75,0.55],[0.01,1.0]],{seg:14,c:hl('hdr',mix(T.ch4,T.card,0.1)),id:'hdr'}),0,20.5,0));
    // payload: flat-packed starlinks
    for (let k=0;k<4;k++)
      shipParts.push(tx(boxMesh(4.4,0.55,2.6,{c:hl('bay', mix(T.ink2, T.card, 0.4)),id:'bay'}),0,36.5+k*0.85,0));
    // ship engines (tucked above booster top)
    for (let k=0;k<3;k++){ const a=TAU*k/3;
      shipParts.push(tx(revolve([[0.28,1.3],[0.6,-0.9]],{seg:8,c:hl('ship-eng',bell),id:'ship-eng'}),1.2*Math.cos(a),0,1.2*Math.sin(a))); }
    for (let k=0;k<3;k++){ const a=TAU*k/3+Math.PI/3;
      shipParts.push(tx(revolve([[0.45,1.3],[1.05,-1.4]],{seg:10,c:hl('ship-eng',bell),id:'ship-eng'}),2.85*Math.cos(a),0,2.85*Math.sin(a))); }
    // flaps
    const darkF = hl('aflap', mix(tileC, steel, 0.25));
    const aft=[[0,0],[3.4,0.9],[3.0,7.2],[0,10.6]], fore=[[0,0],[2.2,0.7],[1.9,4.3],[0,5.4]];
    const mirror=p=>p.map(q=>[-q[0],q[1]]).reverse();
    shipParts.push(tx(prism(aft,0.55,darkF,{id:'aflap'}),4.35,1.6,0.55));
    shipParts.push(tx(prism(mirror(aft),0.55,darkF,{id:'aflap'}),-4.35,1.6,0.55));
    const foreC = hl('fflap', mix(tileC, steel, 0.25));
    shipParts.push(tx(prism(fore,0.45,foreC,{id:'fflap'}),2.62,43.6,0.30));
    shipParts.push(tx(prism(mirror(fore),0.45,foreC,{id:'fflap'}),-2.62,43.6,0.30));
    parts.push(tx(merge(...shipParts), 0, 71.2, 0));
    return parts;
  }
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const zoom = Math.min((H-34)/127, W/58);
    const view = {yaw:st.yaw, pitch:st.pitch, zoom, dist:520, ox:W/2, oy:H-14};
    layoutLabels(view);
    glDraw(api, view, build(), {shadow:false});
    // leader lines
    ctx.lineWidth=1;
    for (let k=0;k<LBL.length;k++){
      const [id,,anchor,side] = LBL[k];
      const active = st.sel===id;
      if (st.sel && !active) continue;
      const p = projectPoint(view, anchor);
      const el = els[k];
      const er = el.getBoundingClientRect(), cr = api.canvas.getBoundingClientRect();
      const lx = side==='L' ? er.right-cr.left+4 : er.left-cr.left-4;
      const ly = er.top-cr.top + er.height/2;
      ctx.strokeStyle = active?T.accent:T.ink3;
      ctx.globalAlpha = active?1:0.45;
      ctx.beginPath(); ctx.moveTo(lx,ly);
      ctx.lineTo(lx + (side==='L'?12:-12), ly);
      ctx.lineTo(p[0],p[1]); ctx.stroke();
      ctx.fillStyle = active?T.accent:T.ink3;
      ctx.beginPath(); ctx.arc(p[0],p[1],2.4,0,TAU); ctx.fill();
      ctx.globalAlpha=1;
    }
  });
});
</script>
