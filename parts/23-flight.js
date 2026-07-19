<script>
"use strict";
/* ============ W-ascent: flight profile ============ */
widget('w-ascent', api=>{
  // [t, downrange km, alt km, speed km/h]
  const B=[[0,0,0,0],[20,0.3,1.5,300],[62,4,11,1250],[100,13,28,3000],[130,32,45,4500],
    [159,65,63,5900],[172,74,74,5300],[200,84,86,3600],[230,88,93,2200],[270,80,95,1500],
    [310,62,86,1900],[350,38,65,2800],[385,14,35,3400],[405,4,15,2200],[420,0.8,4,800],[435,0,0.07,10]];
  const S=[[159,65,63,5900],[190,95,78,6600],[230,140,92,7900],[262,185,101,8900],
    [330,290,118,13500],[420,470,138,19800],[505,650,150,26500]];
  const EVENTS=[[0,'Liftoff — 33 engines, ~75 MN'],[62,'Max q — peak aerodynamic pressure'],
    [159,'Hot staging: Ship lights while still attached'],[172,'Booster flips end-over-end'],
    [185,'Boostback burn — reversing course'],[270,'Booster apogee, ~95 km — falling home'],
    [395,'Landing burn: 13 engines, then 3'],[435,'Booster caught by the tower'],
    [505,'Ship engine cutoff — orbital velocity']];
  const st={t:0};
  const interp=(K,t,ci)=>{
    if (t<=K[0][0]) return K[0][ci];
    for (let i=0;i<K.length-1;i++)
      if (t<=K[i+1][0]) return lerp(K[i][ci],K[i+1][ci],(t-K[i][0])/(K[i+1][0]-K[i][0]));
    return K[K.length-1][ci];
  };
  let playBtn;
  playBtn = uiBtn(api.ctl,'▶ Play',()=>{
    if (api.playing){ api.stopLoop(); playBtn.textContent='▶ Play'; }
    else { if (st.t>515) st.t=0; api.startLoop(); playBtn.textContent='❚❚ Pause'; }
  });
  const sT = uiSlider(api.ctl,{label:'Mission time',min:0,max:520,step:1,value:0,
    fmt:v=>`T+${Math.floor(v/60)}:${String(Math.floor(v%60)).padStart(2,'0')}`,
    onInput:v=>{st.t=v; api.invalidate();}});
  api.onTick(dt=>{
    st.t+=dt*14; sT.set(st.t);
    if (st.t>=520){ st.t=520; api.stopLoop(); playBtn.textContent='▶ Play'; }
  });
  api.onDraw(ctx=>{
    const W=api.W,H=api.H, L=52, Bm=H-46, Rm=W-16, Tm=16;
    const px=x=>L+x/135*(Rm-L), py=y=>Bm-y/112*(Bm-Tm);
    // grid
    ctx.strokeStyle=T.figline; ctx.lineWidth=1; ctx.font=FMONO(9.5); ctx.fillStyle=T.ink3;
    for (let a=0;a<=100;a+=25){ ctx.setLineDash(a?[3,5]:[]);
      ctx.beginPath(); ctx.moveTo(L,py(a)); ctx.lineTo(Rm,py(a)); ctx.stroke();
      ctx.textAlign='right'; if(a) ctx.fillText(a+' km',L-5,py(a)+3); }
    ctx.setLineDash([]); ctx.textAlign='center';
    for (let x=0;x<=125;x+=25) ctx.fillText(x?x+' km':'pad', px(x), Bm+16);
    ctx.fillStyle=T.ink3; ctx.font=FSANS(9.5);
    ctx.fillText('downrange →', (L+Rm)/2, Bm+30);
    // Karman-ish space line
    ctx.strokeStyle=T.figline; ctx.setLineDash([1,4]);
    ctx.beginPath(); ctx.moveTo(L,py(100)); ctx.lineTo(Rm,py(100)); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign='left'; ctx.fillText('space (100 km)', L+6, py(100)+13);
    // tower glyph
    ctx.strokeStyle=T.ink3; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(px(0),Bm); ctx.lineTo(px(0),Bm-13); ctx.stroke();
    // paths
    const path=(K,col,tMax)=>{
      ctx.strokeStyle=col; ctx.lineWidth=2; ctx.lineJoin='round';
      ctx.beginPath(); let started=false;
      for (let i=0;i<K.length;i++){
        if (K[i][0]>tMax) {
          const x=px(Math.min(interp(K,tMax,1),135)), y=py(interp(K,tMax,2));
          ctx.lineTo(x,y); break;
        }
        const x=px(Math.min(K[i][1],135)), y=py(K[i][2]);
        started?ctx.lineTo(x,y):ctx.moveTo(x,y); started=true;
        if (K[i][1]>135) break;
      }
      ctx.stroke();
    };
    ctx.globalAlpha=0.22; path(B,T.ink2,1e9); path(S,T.ink2,1e9); ctx.globalAlpha=1;
    path(B, T.steel==='#b8c2cc'?'#7d92a8':T.steel, st.t);
    path(S, T.accent, st.t);
    // markers
    const mark=(K,col,isShip)=>{
      if (st.t<K[0][0]) return null;
      const x=interp(K,st.t,1), a=interp(K,st.t,2), v=interp(K,st.t,3);
      const off = x>135;
      const sx=px(Math.min(x,135)), sy=py(a);
      ctx.fillStyle=col;
      if (off){
        ctx.beginPath(); ctx.moveTo(Rm-2,sy); ctx.lineTo(Rm-14,sy-6); ctx.lineTo(Rm-14,sy+6);
        ctx.closePath(); ctx.fill();
      } else {
        const t2=Math.min(st.t+4, K[K.length-1][0]);
        const ang=Math.atan2(py(interp(K,t2,2))-sy, px(Math.min(interp(K,t2,1),135))-sx);
        ctx.save(); ctx.translate(sx,sy); ctx.rotate(ang+Math.PI/2);
        rr(ctx,-3.2,-8,6.4,16,3); ctx.fill();
        ctx.restore();
      }
      return [a,v];
    };
    const bs=mark(B, T.dark?'#9db1c4':'#5d7590');
    const ss=mark(S, T.accent, true);
    // event caption
    let ev=EVENTS[0];
    for (const e of EVENTS) if (st.t>=e[0]) ev=e;
    ctx.textAlign='left';
    ctx.fillStyle=T.ink; ctx.font=FSANS(13,600);
    ctx.fillText(ev[1], L+8, Tm+14);
    // readouts (top right)
    ctx.font=FMONO(10.5); ctx.textAlign='right';
    let ry=Tm+14;
    if (bs && st.t<=437){ ctx.fillStyle=T.dark?'#9db1c4':'#5d7590';
      ctx.fillText(`booster  ${bs[0].toFixed(0).padStart(3)} km  ${Math.round(bs[1]).toLocaleString().padStart(6)} km/h`, Rm-6, ry); ry+=16; }
    if (ss){ ctx.fillStyle=T.accent;
      ctx.fillText(`ship     ${ss[0].toFixed(0).padStart(3)} km  ${Math.round(ss[1]).toLocaleString().padStart(6)} km/h`, Rm-6, ry); }
    ctx.textAlign='left';
  });
});

/* ============ W-catch: the tower catch ============ */
widget('w-catch', api=>{
  const st={u:0, yaw:0.35, pitch:0.08};
  orbit(api, st, {maxPitch:0.5, minPitch:-0.1});
  let playBtn;
  playBtn=uiBtn(api.ctl,'▶ Play',()=>{
    if (api.playing){ api.stopLoop(); playBtn.textContent='▶ Play'; }
    else { if (st.u>0.98) st.u=0; api.startLoop(); playBtn.textContent='❚❚ Pause'; }
  });
  const sU=uiSlider(api.ctl,{label:'Descent',min:0,max:1,step:0.002,value:0,
    fmt:v=>['free fall','free fall','landing burn','landing burn','final approach','caught'][Math.min(5,Math.floor(v*5.5))],
    onInput:v=>{st.u=v; api.invalidate();}});
  api.onTick(dt=>{
    st.u+=dt*0.09; sU.set(st.u);
    if (st.u>=1){ st.u=1; api.stopLoop(); playBtn.textContent='▶ Play'; }
  });
  const KF=[ // u, x, y(base), tilt, plume, nEng
    [0,-80,182,-0.32,0,0],[0.3,-55,132,-0.26,0,0],[0.38,-48,118,-0.22,1,13],
    [0.6,-20,52,-0.10,0.85,13],[0.75,-7,24,-0.03,0.55,3],[0.93,0.6,11.5,0.005,0.3,3],[1,0.6,10.5,0,0,0]];
  const CAP=[[0,'Falling home — grid fins steering, ~1,100 km/h'],
    [0.36,'Landing burn: 13 engines relight'],[0.68,'Ring shutdown — 3 center engines steer'],
    [0.88,'Sliding between the arms, engines still burning'],[0.985,'Caught — hanging by grid-fin hardpoints']];
  api.onDraw(ctx=>{
    const W=api.W,H=api.H;
    const zoom=Math.min((H-52)/228, W/150);
    const view={yaw:st.yaw, pitch:st.pitch, zoom, dist:800, ox:W*0.60, oy:H-24};
    // ground
    const gy=view.oy;
    ctx.strokeStyle=T.figline; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(10,gy); ctx.lineTo(W-10,gy); ctx.stroke();
    // interp
    let k=0; while (k<KF.length-2 && KF[k+1][0]<st.u) k++;
    const a=KF[k], b=KF[k+1], t0=clamp((st.u-a[0])/(b[0]-a[0]),0,1);
    const bx=lerp(a[1],b[1],t0), by=lerp(a[2],b[2],t0),
      tilt=lerp(a[3],b[3],t0), plume=lerp(a[4],b[4],t0);
    const nEng=b[5];
    // tower: procedural lattice truss
    const towC=mix(T.steel, T.fig, 0.2);
    const dkC=mix(towC,'#000000',0.18);
    const armAng = st.u<0.9 ? 0.34 : lerp(0.34, 0.10, (st.u-0.9)/0.1);
    const arm=s=>{
      const m=merge(
        tx(boxMesh(26,2.6,2.0,{c:mix(towC,'#000000',0.28)}), -13, 0, 0),
        tx(boxMesh(24,0.7,2.6,{c:mix(towC,'#000000',0.38)}), -13.5, 1.6, 0)); // top rail
      rotY(m, s*armAng);
      return tx(m, 12, 74, 0);
    };
    const P2=3.1, tp=[];
    for (const [lx,lz] of [[-P2,-P2],[P2,-P2],[P2,P2],[-P2,P2]])
      tp.push(tx(boxMesh(0.95,120,0.95,{c:towC}), lx, 60, lz));
    for (let lv=0; lv<10; lv++){
      const y1=2+lv*13, y2=y1+13;
      const C4=[[-P2,-P2],[P2,-P2],[P2,P2],[-P2,P2]];
      for (let e=0;e<4;e++){
        const [ax,az]=C4[e], [bx,bz]=C4[(e+1)%4];
        tp.push(strut([ax,y1,az],[bx,y1,bz],0.4,dkC));
        tp.push((lv+e)%2 ? strut([ax,y1,az],[bx,y2,bz],0.34,dkC)
                         : strut([bx,y1,bz],[ax,y2,az],0.34,dkC));
      }
    }
    tp.push(tx(boxMesh(7.4,2.2,7.4,{c:dkC}), 0, 121, 0));           // cap
    tp.push(tx(boxMesh(3.4,6,3.4,{c:mix(towC,'#000000',0.25)}), -3.4, 71.5, 0)); // arm carriage
    tp.push(rotY(tx(boxMesh(11,1.6,1.5,{c:dkC}), -5.5, 92, 0), 0.5));            // QD arm
    const towerBody = tx(merge(...tp), 15.5, 0, 0);
    // orbital launch mount: ring on legs
    const olm=[ tx(revolve([[5.4,4.2],[6.3,4.2],[6.3,6.4],[5.4,6.4]],{seg:22,c:dkC}),-32,0,0),
      tx(disc(6.3,6.4,{seg:22,c:mix(dkC,'#000000',0.12),up:true}),-32,0,0) ];
    for (let k=0;k<6;k++){ const a=TAU*k/6;
      olm.push(tx(boxMesh(1.5,4.4,1.5,{c:dkC}), -32+5.5*Math.cos(a), 2.2, 5.5*Math.sin(a))); }
    const tower = merge(towerBody, arm(1), arm(-1), ...olm);
    const boost = boosterMesh({engines:true, plume, plumeLen: nEng===3?14:30});
    rotZ(boost, tilt);
    tx(boost, bx, by, 0);
    glDraw(api, view, [tower, boost], {ground:0, groundR:70, aoR:8});
    // caption
    let cap=CAP[0]; for (const c of CAP) if (st.u>=c[0]) cap=c;
    ctx.textAlign='left'; ctx.fillStyle=T.ink; ctx.font=FSANS(12.5,600);
    ctx.fillText(cap[1], 14, 22);
    ctx.fillStyle=T.ink3; ctx.font=FMONO(10.5);
    ctx.fillText(`altitude ${Math.max(0,by-10).toFixed(0).padStart(3)} m`, 14, 40);
  });
});

/* ============ W-heat: reentry heating ============ */
widget('w-heat', api=>{
  const st={aoa:65, yaw:0.45, pitch:-0.55, time:0};
  orbit(api, st, {maxPitch:0.35, minPitch:-1.05});
  uiSlider(api.ctl,{label:'Angle of attack',min:0,max:90,step:1,value:65,
    fmt:v=>v+'°', onInput:v=>{st.aoa=v; api.invalidate();}});
  const peak = uiReadout(api.ctl,'Peak skin temp');
  const verdict = uiReadout(api.ctl,'Verdict');
  api.onTick(dt=>{ st.time+=dt; });
  const io=new IntersectionObserver(es=>{es.forEach(e=>{
    if (e.isIntersecting && !REDUCE) api.startLoop(); else api.stopLoop();});},{threshold:0.15});
  io.observe(api.canvas);
  api.onDraw(ctx=>{
    const W=api.W,H=api.H;
    const al=st.aoa*Math.PI/180;
    const wv=[0, Math.cos(al), Math.sin(al)]; // wind dir in body frame
    const I = lerp(2.6, 1.0, st.aoa/90);
    const tPeak = Math.round(lerp(2900, 1430, st.aoa/90));
    peak.set('~'+tPeak.toLocaleString()+' °C');
    verdict.set(st.aoa>55?'load spread across the tiles' : st.aoa>25?'tiles overheating':'melts any material');
    // flow streaks (screen space, from below)
    ctx.strokeStyle=mix(T.lox, T.fig, T.dark?0.3:0.35); ctx.lineWidth=2; ctx.lineCap='round';
    const ph=(REDUCE?0.3:st.time*0.8);
    for (let i=0;i<16;i++){
      const x= (i+0.5)/16*W;
      const off=((ph + i*0.37)%1);
      const y0=H+20 - off*(H+80);
      ctx.globalAlpha=0.65*Math.sin(off*Math.PI);
      ctx.beginPath(); ctx.moveTo(x,y0); ctx.lineTo(x,y0-44); ctx.stroke();
    }
    ctx.globalAlpha=1;
    const heatFn=(a,y,i)=>{
      // approximate radial normal + nose slope
      const slope = y>29 ? clamp((y-29)/23,0,1)*0.9 : 0;
      const cn=Math.cos(slope);
      const n=[Math.cos(a)*cn, Math.sin(slope), Math.sin(a)*cn];
      const dot=Math.max(0, n[0]*wv[0]+n[1]*wv[1]+n[2]*wv[2]);
      const h=clamp(dot*I*0.92, 0, 1.6);
      const base = hullBase(a, y, i, true);
      if (h<0.12) return base;
      const glow = clamp((h-0.2)*0.75, 0, 0.9);
      if (h<1) return [mix(base, '#e0622c', h*0.9), glow];
      return [mix('#e8763a', '#ffd98f', clamp(h-1,0,1)), glow];
    };
    const ship = shipMesh({heatFn, seg:64});
    rotZ(ship, -Math.PI/2);       // axis → +x
    rotXm(ship, Math.PI/2);       // belly → down
    tx(ship, -26, 0, 0);
    rotZ(ship, -(Math.PI/2 - al));// AoA in screen plane
    const zoom=Math.min(H,W)/72;
    const view={yaw:st.yaw, pitch:st.pitch, zoom, dist:600, ox:W/2, oy:H/2};
    glDraw(api, view, [ship], {shadow:false});
    // wind label
    ctx.fillStyle=T.ink3; ctx.font=FSANS(10.5); ctx.textAlign='center';
    ctx.fillText('relative wind — Mach 25 ↑', W/2, H-12);
    // temp scale
    const sx=W-26, sy0=H*0.2, sh=H*0.55;
    const g=ctx.createLinearGradient(0,sy0,0,sy0+sh);
    g.addColorStop(0,'#ffd98f'); g.addColorStop(0.4,'#e0622c'); g.addColorStop(1,T.tile);
    ctx.fillStyle=g; rr(ctx,sx,sy0,8,sh,4); ctx.fill();
    ctx.fillStyle=T.ink3; ctx.font=FSANS(9); ctx.textAlign='right';
    ctx.fillText('hot', sx-4, sy0+8); ctx.fillText('cool', sx-4, sy0+sh);
  });
});

/* ============ W-flop: belly-flop simulator ============ */
widget('w-flop', api=>{
  const st={};
  function reset(){
    Object.assign(st,{theta:0.06, omega:0, alt:1800, vy:-78, f:0.5, r:0.5,
      phase:'fall', flipT:0, held:0, time:0, msg:'', theta0:0});
  }
  reset();
  let mode='Autopilot';
  const seg=uiSeg(api.ctl,{options:['Autopilot','Manual flaps'],value:'Autopilot',
    onChange:v=>{mode=v; sF.input.disabled = sR.input.disabled = (v==='Autopilot');}});
  const sF=uiSlider(api.ctl,{label:'Front flaps',min:0,max:1,step:0.01,value:0.5,
    fmt:v=>Math.round(v*100)+'%', onInput:v=>{st.f=v;}});
  const sR=uiSlider(api.ctl,{label:'Rear flaps',min:0,max:1,step:0.01,value:0.5,
    fmt:v=>Math.round(v*100)+'%', onInput:v=>{st.r=v;}});
  sF.input.disabled=sR.input.disabled=true;
  const flipBtn=uiBtn(api.ctl,'Flip & land',()=>{
    if (st.phase==='fall' && st.alt<900){ st.phase='flip'; st.flipT=0; st.theta0=st.theta; }
  });
  uiBtn(api.ctl,'Reset',()=>{ reset(); sF.set(0.5); sR.set(0.5); api.invalidate(); },true);
  api.canvas.tabIndex=0;
  api.canvas.style.outline='none';
  const keys={};
  api.canvas.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;
    if(['a','z','k','m'].includes(e.key.toLowerCase())) e.preventDefault();});
  api.canvas.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
  const io=new IntersectionObserver(es=>{es.forEach(e=>{
    if (e.isIntersecting) api.startLoop(); else api.stopLoop();});},{threshold:0.1});
  io.observe(api.canvas);
  api.onTick(dt=>{
    st.time+=dt;
    if (st.phase==='fall'){
      if (mode==='Manual flaps'){
        if (keys['a']) st.f=clamp(st.f+dt*1.5,0,1);
        if (keys['z']) st.f=clamp(st.f-dt*1.5,0,1);
        if (keys['k']) st.r=clamp(st.r+dt*1.5,0,1);
        if (keys['m']) st.r=clamp(st.r-dt*1.5,0,1);
        sF.set(st.f); sR.set(st.r);
      } else {
        const u=clamp(-2.2*st.theta - 1.1*st.omega, -0.5, 0.5);
        st.f=clamp(0.5+u,0,1); st.r=clamp(0.5-u,0,1);
        sF.set(st.f); sR.set(st.r);
      }
      const v=Math.abs(st.vy);
      const q=(v/80)**2;
      const gust=(Math.random()-0.5)*(mode==='Manual flaps'?0.35:0.15);
      const alpha = q*Math.cos(st.theta)*( 1.35*(st.f-st.r) + gust ) + 0.55*Math.sin(2*st.theta)*q
        - 0.5*st.omega*q;
      st.omega += alpha*dt;
      st.theta += st.omega*dt;
      const areaF = 0.28+0.72*Math.cos(st.theta)**2;
      const vt = 80/Math.sqrt(areaF);
      st.vy += (-9.81 + 9.81*(v/vt)**2)*dt;
      st.alt += st.vy*dt;
      if (Math.abs(st.theta)<0.21) st.held+=dt; else st.held=0;
      if (Math.abs(st.theta)>1.5){ st.phase='crashed'; st.msg='Tumbling. The real ship’s flight computer never lets it get here.'; }
      if (st.alt<=0){ st.phase='crashed'; st.msg='Belly-flopped into the ground — you forgot to flip.'; }
      flipBtn.disabled = !(st.alt<900);
      if (mode==='Autopilot' && st.alt<420 && st.phase==='fall'){ st.phase='flip'; st.flipT=0; st.theta0=st.theta; }
    } else if (st.phase==='flip'){
      st.flipT+=dt;
      const k=clamp(st.flipT/2.1,0,1);
      const e=k*k*(3-2*k);
      st.theta = lerp(st.theta0, Math.PI/2, e);
      const brake = k>0.25 ? 16*(k-0.25)/0.75 : 0;
      st.vy += (-9.81 + brake)*dt;
      if (st.vy>-2) st.vy=-2;
      st.alt += st.vy*dt;
      if (st.alt<=1){ st.alt=1; st.phase='landed'; }
    }
  });
  api.onDraw(ctx=>{
    const W=api.W,H=api.H;
    // sky
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,T.sky0); g.addColorStop(1,T.sky1);
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    const PPM=3.1;
    // clouds (world-fixed, ship at center)
    ctx.fillStyle=T.dark?'rgba(255,255,255,.07)':'rgba(255,255,255,.8)';
    for (let i=0;i<16;i++){
      const wy=((i*311)%2200);
      const sy=H*0.45 + (st.alt-wy)*PPM*0.5;
      if (sy<-40||sy>H+40) continue;
      const wx=((i*257)%100)/100*W;
      ctx.beginPath();
      ctx.ellipse(wx, sy, 40+(i%5)*14, 11+(i%3)*5, 0, 0, TAU); ctx.fill();
      ctx.ellipse(wx+24, sy-8, 22+(i%4)*8, 9+(i%3)*3, 0, 0, TAU); ctx.fill();
    }
    // ground
    const gndY=H*0.45 + st.alt*PPM;
    if (gndY<H+50){
      ctx.fillStyle=T.dark?'#232a24':'#dde5d8';
      ctx.fillRect(0,gndY,W,H-gndY+2);
      ctx.strokeStyle=T.ink3; ctx.lineWidth=1.2;
      ctx.beginPath(); ctx.moveTo(0,gndY); ctx.lineTo(W,gndY); ctx.stroke();
      // pad
      ctx.fillStyle=T.ink3; ctx.fillRect(W/2-32,gndY-2,64,4);
    }
    // ship (side view, length along local x)
    const cxp=W/2, cyp=H*0.45;
    const Lp=52*PPM, Rp=4.5*PPM;
    ctx.save(); ctx.translate(cxp,cyp); ctx.rotate(-st.theta);
    // plume
    if (st.phase==='flip'||st.phase==='landed'){
      const pl = st.phase==='landed'?0.25:1;
      const grad=ctx.createLinearGradient(-Lp/2,0,-Lp/2-52*pl,0);
      grad.addColorStop(0,'rgba(255,190,90,.95)'); grad.addColorStop(1,'rgba(255,120,40,0)');
      ctx.fillStyle=grad;
      ctx.beginPath(); ctx.moveTo(-Lp/2,-5); ctx.lineTo(-Lp/2-52*pl,-14*pl);
      ctx.lineTo(-Lp/2-52*pl,14*pl); ctx.lineTo(-Lp/2,5); ctx.closePath(); ctx.fill();
    }
    // hull: nose at +x, belly at +y(down in screen when theta=0... belly faces down)
    ctx.fillStyle=T.steel;
    ctx.beginPath();
    ctx.moveTo(-Lp/2, -Rp);
    ctx.lineTo(Lp*0.06, -Rp);
    ctx.quadraticCurveTo(Lp*0.38,-Rp, Lp/2, -Rp*0.1);
    ctx.quadraticCurveTo(Lp*0.42, Rp*0.85, Lp*0.10, Rp);
    ctx.lineTo(-Lp/2, Rp);
    ctx.closePath(); ctx.fill();
    // tile belly
    ctx.fillStyle=T.tile;
    ctx.beginPath();
    ctx.moveTo(-Lp/2, Rp);
    ctx.lineTo(Lp*0.10, Rp);
    ctx.quadraticCurveTo(Lp*0.42, Rp*0.85, Lp/2, -Rp*0.1);
    ctx.quadraticCurveTo(Lp*0.40, Rp*0.5, Lp*0.08, Rp*0.62);
    ctx.lineTo(-Lp/2, Rp*0.62);
    ctx.closePath(); ctx.fill();
    // flaps: rear at -x end, front near nose
    const flap=(x0,len,ext,front)=>{
      const ang = lerp(0.95, 0.15, ext); // extension = into airflow
      ctx.save(); ctx.translate(x0, Rp*0.9);
      ctx.rotate(front? ang*0.9 : -ang*0.9 + Math.PI);
      ctx.fillStyle=mix(T.tile,T.steel,0.35);
      rr(ctx, 0, -3, len, 6, 2.5); ctx.fill();
      ctx.restore();
    };
    flap(-Lp/2+5, 30, st.r, false);
    flap(Lp*0.33, 21, st.f, true);
    ctx.restore();
    // airflow streaks
    if (st.phase==='fall'){
      ctx.strokeStyle=mix(T.lox,T.fig,T.dark?0.5:0.6); ctx.lineWidth=1.4; ctx.lineCap='round';
      for (let i=0;i<12;i++){
        const x=(i+0.5)/12*W;
        const off=((st.time*1.1 + i*0.31)%1);
        const y0=H+10-off*(H+60);
        ctx.globalAlpha=0.45*Math.sin(off*Math.PI);
        ctx.beginPath(); ctx.moveTo(x,y0); ctx.lineTo(x,y0-26); ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    // HUD
    ctx.textAlign='left'; ctx.font=FMONO(11);
    ctx.fillStyle=T.ink;
    ctx.fillText(`alt ${Math.max(0,st.alt).toFixed(0).padStart(4)} m`, 14, 22);
    ctx.fillText(`sink ${Math.abs(st.vy).toFixed(0).padStart(3)} m/s`, 14, 38);
    ctx.fillText(`tilt ${(st.theta*57.3).toFixed(0).padStart(4)}°`, 14, 54);
    if (st.phase==='fall' && mode==='Manual flaps'){
      ctx.fillStyle=st.held>3?T.good:T.ink2; ctx.font=FSANS(11);
      ctx.fillText(`held level ${st.held.toFixed(1)} s${st.held>5?' — you could work at SpaceX':''}`, 14, 74);
      ctx.fillStyle=T.ink3; ctx.font=FSANS(10);
      ctx.fillText('keys: A/Z front · K/M rear (click canvas first)', 14, H-14);
    }
    if (st.phase==='landed'){
      ctx.fillStyle=T.good; ctx.font=FSANS(15,600); ctx.textAlign='center';
      ctx.fillText('Touchdown. The atmosphere did 99.9% of the work.', W/2, 30);
    }
    if (st.phase==='crashed'){
      ctx.fillStyle=T.bad; ctx.font=FSANS(14,600); ctx.textAlign='center';
      ctx.fillText(st.msg, W/2, 30);
      ctx.font=FSANS(11); ctx.fillStyle=T.ink2;
      ctx.fillText('press Reset to try again', W/2, 50);
    }
  });
});

/* ============ W-refill: tanker calculator ============ */
widget('w-refill', api=>{
  const st={dest:'Lunar surface', n:6};
  const DESTS={
    'Geostationary transfer':{dv:2.45},
    'Trans-lunar injection':{dv:3.2},
    'Lunar surface':{dv:5.93},
    'Mars surface':{dv:4.1, note:'aerobraking does most of the landing'},
  };
  uiSeg(api.ctl,{options:Object.keys(DESTS),value:st.dest,
    onChange:v=>{st.dest=v; api.invalidate();}});
  uiSlider(api.ctl,{label:'Tanker flights',min:0,max:14,step:1,value:6,
    fmt:v=>v+'', onInput:v=>{st.n=v; api.invalidate();}});
  const VE=3.727, DRY=120, CAP=1500, RES=30, PER=150, PMAX=100;
  const payload=(dv,n)=>{
    const prop=Math.min(CAP, RES+n*PER);
    return clamp(prop/(Math.exp(dv/VE)-1)-DRY, 0, PMAX);
  };
  api.onDraw(ctx=>{
    const W=api.W,H=api.H, L=52, Bm=H-42, Rm=W>640?W-250:W-20, Tm=24;
    const px=n=>L+n/14*(Rm-L), py=p=>Bm-p/115*(Bm-Tm);
    ctx.strokeStyle=T.figline; ctx.lineWidth=1; ctx.font=FMONO(9.5); ctx.fillStyle=T.ink3;
    for (let p=0;p<=100;p+=25){ ctx.setLineDash(p?[3,5]:[]);
      ctx.beginPath(); ctx.moveTo(L,py(p)); ctx.lineTo(Rm,py(p)); ctx.stroke();
      ctx.textAlign='right'; ctx.fillText(p+' t',L-5,py(p)+3); }
    ctx.setLineDash([]); ctx.textAlign='center';
    for (let n=0;n<=14;n+=2) ctx.fillText(n,px(n),Bm+15);
    ctx.font=FSANS(9.5); ctx.fillText('tanker flights →',(L+Rm)/2,Bm+29);
    const hues={'Geostationary transfer':T.steel,'Trans-lunar injection':T.lox,
      'Lunar surface':T.ch4,'Mars surface':T.hot};
    let di=0;
    for (const [name,d] of Object.entries(DESTS)){
      const hot=name===st.dest;
      ctx.strokeStyle=hues[name];
      ctx.globalAlpha=hot?1:0.38;
      ctx.lineWidth=hot?2.8:1.6;
      ctx.beginPath();
      for (let n=0;n<=14;n+=0.25){
        const y=py(payload(d.dv,n));
        n===0?ctx.moveTo(px(n),y):ctx.lineTo(px(n),y);
      }
      ctx.stroke();
      // label where the curve crosses a staggered payload level
      const lev = 64 - di*13; di++;
      let kn=14;
      for (let n=0;n<=14;n+=0.05){ if (payload(d.dv,n)>=lev){ kn=n; break; } }
      ctx.textAlign='left'; ctx.font=FSANS(9.5, hot?600:500);
      ctx.fillStyle=hues[name];
      ctx.fillText(name.replace('Geostationary transfer','GTO').replace('Trans-lunar injection','TLI'),
        px(kn)+8, py(lev)+3);
      ctx.globalAlpha=1;
      if (hot){
        const p=payload(d.dv,st.n);
        ctx.fillStyle=T.accent;
        ctx.beginPath(); ctx.arc(px(st.n),py(p),5,0,TAU); ctx.fill();
        ctx.strokeStyle=T.fig; ctx.lineWidth=1.5; ctx.stroke();
      }
    }
    // readout
    const p=payload(DESTS[st.dest].dv, st.n);
    const tx0=W>640?Rm+20:L+10, ty0=W>640?Tm+18:Tm+6;
    ctx.textAlign='left';
    ctx.font=FMONO(26); ctx.fillStyle=p>0?T.good:T.bad;
    ctx.fillText(p.toFixed(0)+' t', tx0, ty0+18);
    ctx.font=FSANS(11); ctx.fillStyle=T.ink2;
    const lines = p<=0 ? ['cannot make the trip —','not enough propellant'] :
      p>=PMAX ? ['full payload delivered','(limited by what one','launch can carry up)'] :
      ['delivered to '+st.dest.toLowerCase()];
    lines.forEach((s,i)=>ctx.fillText(s,tx0,ty0+40+i*15));
    if (W>640){
      ctx.fillStyle=T.ink3; ctx.font=FSANS(10);
      ['Assumes: 120 t dry, 1,500 t tanks,','150 t/tanker, Isp 380 s, and the','requirement Δv shown per curve.',
       'SpaceX plans ~10 for margin &','boiloff.'].forEach((s,i)=>ctx.fillText(s,tx0,ty0+105+i*14));
    }
  });
});

/* ============ W-cost: $/kg chart ============ */
widget('w-cost', api=>{
  const st={cost:30, pay:100};
  uiSlider(api.ctl,{label:'Starship launch cost',min:2,max:120,step:1,value:30,
    fmt:v=>'$'+v+'M', onInput:v=>{st.cost=v; api.invalidate();}});
  uiSlider(api.ctl,{label:'Starship payload',min:40,max:200,step:5,value:100,
    fmt:v=>v+' t', onInput:v=>{st.pay=v; api.invalidate();}});
  const ROWS=[
    ['Space Shuttle', 54000, 'partly reusable, heavy refurb'],
    ['SLS', 23000, 'expendable, 2020s'],
    ['Saturn V', 8800, 'expendable, 1960s (2024 $)'],
    ['Falcon 9 (reused)', 2700, 'booster + fairing reused'],
    ['Falcon Heavy', 1500, 'expendable config'],
  ];
  api.onDraw(ctx=>{
    const W=api.W,H=api.H, L=150, Rm=W-70, Tm=26, rowH=(H-95)/6;
    const lx=v=>L+(Math.log10(v)-1)/(Math.log10(100000)-1)*(Rm-L);
    // grid
    ctx.font=FMONO(9.5); ctx.fillStyle=T.ink3; ctx.textAlign='center';
    for (const v of [10,100,1000,10000,100000]){
      ctx.strokeStyle=T.figline; ctx.setLineDash([3,4]); ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(lx(v),Tm-6); ctx.lineTo(lx(v),H-58); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText('$'+(v>=1000?(v/1000)+'k':v), lx(v), H-44);
    }
    ctx.font=FSANS(9.5); ctx.fillText('cost per kg to orbit (log scale)',(L+Rm)/2,H-28);
    // propellant floor
    const fx=lx(15);
    ctx.strokeStyle=T.good; ctx.setLineDash([2,3]);
    ctx.beginPath(); ctx.moveTo(fx,Tm-6); ctx.lineTo(fx,H-58); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle=T.good; ctx.font=FSANS(9); ctx.textAlign='left';
    ctx.fillText('↑ propellant-only floor (~$15/kg)', fx+6, H-62);
    let y=Tm;
    ctx.textAlign='left';
    for (const [name,v,note] of ROWS){
      ctx.fillStyle=T.ink; ctx.font=FSANS(11.5,500);
      ctx.textAlign='right'; ctx.fillText(name, L-10, y+rowH*0.42);
      ctx.textAlign='left';
      ctx.fillStyle=mix(T.steel, T.ink2, 0.25);
      rr(ctx, lx(10), y+rowH*0.18, lx(v)-lx(10), 14, 4); ctx.fill();
      ctx.fillStyle=T.ink; ctx.font=FMONO(10.5);
      ctx.fillText('$'+v.toLocaleString(), lx(v)+8, y+rowH*0.42);
      ctx.fillStyle=T.ink3; ctx.font=FSANS(9);
      ctx.fillText(note, lx(10)+3, y+rowH*0.18+26);
      y+=rowH;
    }
    // starship
    const sv=Math.max(15, st.cost*1e6/(st.pay*1000));
    ctx.fillStyle=T.ink; ctx.font=FSANS(11.5,600); ctx.textAlign='right';
    ctx.fillText('Starship (yours)', L-10, y+rowH*0.42);
    ctx.textAlign='left';
    ctx.fillStyle=T.accent;
    rr(ctx, lx(10), y+rowH*0.18, Math.max(lx(sv)-lx(10),4), 14, 4); ctx.fill();
    ctx.fillStyle=T.accent; ctx.font=FMONO(11.5);
    ctx.fillText('$'+Math.round(sv).toLocaleString()+'/kg', lx(sv)+8, y+rowH*0.42);
    ctx.fillStyle=T.ink3; ctx.font=FSANS(9);
    ctx.fillText(`$${st.cost}M ÷ ${st.pay} t`, lx(10)+3, y+rowH*0.18+26);
  });
});
</script>
