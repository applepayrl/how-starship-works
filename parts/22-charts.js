<script>
"use strict";
/* ============ W4: rocket equation ============ */
widget('w-eq', api=>{
  const st = {isp:365, prop:1440, dry:70, pay:30, reuse:false};
  const sIsp = uiSlider(api.ctl,{label:'Engine Isp', min:300, max:450, step:1, value:st.isp,
    fmt:v=>v+' s', onInput:v=>{st.isp=v; api.invalidate();}});
  const sProp = uiSlider(api.ctl,{label:'Propellant', min:200, max:1600, step:10, value:st.prop,
    fmt:v=>v+' t', onInput:v=>{st.prop=v; api.invalidate();}});
  const sDry = uiSlider(api.ctl,{label:'Structure', min:40, max:250, step:1, value:st.dry,
    fmt:v=>v+' t', onInput:v=>{st.dry=v; api.invalidate();}});
  const sPay = uiSlider(api.ctl,{label:'Payload', min:0, max:200, step:1, value:st.pay,
    fmt:v=>v+' t', onInput:v=>{st.pay=v; api.invalidate();}});
  let reuseBtn;
  reuseBtn = uiBtn(api.ctl, 'Add reuse hardware (+45 t)', ()=>{
    st.reuse=!st.reuse;
    reuseBtn.textContent = st.reuse ? 'Remove reuse hardware (−45 t)' : 'Add reuse hardware (+45 t)';
    api.invalidate();
  }, true);
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const dry = st.dry + (st.reuse?45:0);
    const m0 = dry + st.pay + st.prop, mf = dry + st.pay;
    const dv = 9.81*st.isp*Math.log(m0/mf)/1000;
    const NEED = 9.4;
    // rocket column
    const colX = Math.max(52, W*0.11), colW = 64;
    const y0 = H-42, maxH = H-95;
    const hOf = m=>m/1700*maxH;
    const segs = [
      ['Propellant', st.prop, mix(T.lox, T.card, 0.35)],
      ['Structure', dry, T.steel],
      ['Payload', st.pay, T.accent],
    ];
    let y=y0, prevLab=1e9;
    ctx.font=FSANS(11); ctx.textAlign='left';
    for (const [name, m, c] of segs){
      const h = Math.max(hOf(m), m>0?3:0);
      y -= h;
      ctx.fillStyle=c; rr(ctx, colX, y, colW, h-1.5, 3); ctx.fill();
      if (m>0){
        const labY = Math.max(14, Math.min(y+h/2+4, prevLab-32));
        prevLab = labY;
        ctx.fillStyle=T.ink2;
        ctx.fillText(name, colX+colW+10, labY);
        ctx.fillStyle=T.ink; ctx.font=FMONO(11);
        ctx.fillText(m+' t', colX+colW+10, labY+13);
        ctx.font=FSANS(11);
      }
    }
    // nose
    ctx.fillStyle=segs[2][2];
    ctx.beginPath(); ctx.moveTo(colX,y); ctx.lineTo(colX+colW,y);
    ctx.lineTo(colX+colW/2,y-16); ctx.closePath(); ctx.fill();
    ctx.fillStyle=T.ink3; ctx.textAlign='center';
    ctx.fillText('your rocket', colX+colW/2, H-24);
    // dv gauge
    const gx = Math.max(colX+colW+130, W*0.42), gw = W-gx-40, gy = H*0.34;
    const scaleX = v=>gx + v/11*gw;
    ctx.fillStyle=T.figline; rr(ctx, gx, gy, gw, 18, 9); ctx.fill();
    const ok = dv>=NEED;
    ctx.fillStyle = ok?T.good:T.accent;
    rr(ctx, gx, gy, clamp(scaleX(dv)-gx, 6, gw), 18, 9); ctx.fill();
    // target
    const tx0 = scaleX(NEED);
    ctx.strokeStyle=T.ink; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(tx0, gy-12); ctx.lineTo(tx0, gy+30); ctx.stroke();
    ctx.font=FSANS(11,600); ctx.fillStyle=T.ink; ctx.textAlign='center';
    ctx.fillText('orbit: 9.4 km/s', tx0, gy-18);
    ctx.font=FMONO(10); ctx.fillStyle=T.ink3;
    for (let v=0;v<=10;v+=2){ ctx.fillText(v, scaleX(v), gy+42); }
    ctx.fillText('km/s', scaleX(11), gy+42);
    // big readout
    ctx.textAlign='left';
    ctx.font=FMONO(30); ctx.fillStyle= ok?T.good:T.accent;
    ctx.fillText(dv.toFixed(2)+' km/s', gx, gy+86);
    ctx.font=FSANS(12.5); ctx.fillStyle=T.ink2;
    ctx.fillText(ok ? `orbit, with ${((dv-NEED)*1000).toFixed(0)} m/s to spare` :
      `${((NEED-dv)*1000).toFixed(0)} m/s short of orbit`, gx, gy+108);
    const pf = st.pay/m0*100;
    ctx.fillText(`payload fraction: ${pf.toFixed(1)}%  ·  propellant fraction: ${(st.prop/m0*100).toFixed(0)}%`, gx, gy+128);
    ctx.font=FSANS(11); ctx.fillStyle=T.ink3;
    ctx.fillText('(one idealized stage — staging softens, but never beats, the logarithm)', gx, gy+148);
  });
});

/* ============ W-steel: materials vs temperature ============ */
widget('w-steel', api=>{
  const st = {temp:20};
  uiSlider(api.ctl,{label:'Temperature', min:-200, max:1000, step:5, value:20,
    fmt:v=>v+' °C', onInput:v=>{st.temp=v; api.invalidate();}});
  const curves = [
    {n:'301 stainless steel', col:()=>T.dark?'#9fb2c4':'#5b6b7a',
     pts:[[-200,1.0],[-150,0.88],[-100,0.72],[0,0.57],[20,0.55],[200,0.52],[400,0.47],[600,0.37],[800,0.20],[1000,0.07]],
     v:t=> t<-150?'stronger when cold — free margin':t<400?'comfortable':t<820?'holding on':'soft, but still standing'},
    {n:'Al-Li 2195 (Falcon 9, SLS)', col:()=>T.dark?'#7fd0c8':'#2f9e93',
     pts:[[-200,0.93],[-100,0.9],[20,0.85],[100,0.78],[150,0.62],[200,0.36],[280,0.12],[350,0.03],[1000,0.0]],
     v:t=> t<120?'excellent':t<200?'losing temper (literally)':'structurally gone'},
    {n:'Carbon fiber composite', col:()=>T.ch4,
     pts:[[-200,0.62],[-60,0.8],[20,1.0],[100,0.92],[150,0.55],[200,0.18],[260,0.04],[1000,0.0]],
     v:t=> t<-60?'resin microcracks at cryo':t<130?'unbeatable on paper':t<220?'resin softening':'charred'},
  ];
  function evalCurve(pts, x){
    if (x<=pts[0][0]) return pts[0][1];
    for (let i=0;i<pts.length-1;i++)
      if (x<=pts[i+1][0]) return lerp(pts[i][1], pts[i+1][1], (x-pts[i][0])/(pts[i+1][0]-pts[i][0]));
    return pts[pts.length-1][1];
  }
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const L=58, Rm=W>700?270:20, Tm=30, B=H-46;
    const px = t=>L + (t+200)/1200*(W-L-Rm);
    const py = v=>B - v*(B-Tm);
    // zones
    const zone=(t0,t1,label)=>{
      ctx.fillStyle = T.dark?'rgba(120,150,190,.08)':'rgba(90,120,160,.07)';
      ctx.fillRect(px(t0), Tm, px(t1)-px(t0), B-Tm);
      ctx.fillStyle=T.ink3; ctx.font=FSANS(10); ctx.textAlign='center';
      ctx.fillText(label, (px(t0)+px(t1))/2, B+16);
    };
    zone(-200,-150,'cryo tanks');
    zone(550,900,'leeward reentry skin');
    // axes
    ctx.strokeStyle=T.figline; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(L,Tm); ctx.lineTo(L,B); ctx.lineTo(W-Rm,B); ctx.stroke();
    ctx.fillStyle=T.ink3; ctx.font=FMONO(10); ctx.textAlign='center';
    for (let t=-200;t<=1000;t+=200) ctx.fillText(t+'°', px(t), B+30);
    ctx.save(); ctx.translate(16, (Tm+B)/2); ctx.rotate(-Math.PI/2);
    ctx.font=FSANS(10.5); ctx.textAlign='center';
    ctx.fillText('usable strength ÷ weight →', 0, 0); ctx.restore();
    // curves
    for (const cv of curves){
      ctx.strokeStyle=cv.col(); ctx.lineWidth=2.2; ctx.lineJoin='round';
      ctx.beginPath();
      for (let t=-200;t<=1000;t+=10){
        const y=py(evalCurve(cv.pts,t));
        t===-200 ? ctx.moveTo(px(t),y) : ctx.lineTo(px(t),y);
      }
      ctx.stroke();
    }
    // cursor
    const cx0=px(st.temp);
    ctx.strokeStyle=T.accent; ctx.lineWidth=1.4; ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(cx0,Tm); ctx.lineTo(cx0,B); ctx.stroke(); ctx.setLineDash([]);
    // readout panel
    ctx.textAlign='left';
    let yy = Tm+8;
    const panelX = W>700 ? W-Rm+18 : L+10;
    if (W<=700) yy=Tm+2;
    for (const cv of curves){
      const val=evalCurve(cv.pts, st.temp);
      ctx.beginPath(); ctx.arc(cx0, py(val), 4, 0, TAU);
      ctx.fillStyle=cv.col(); ctx.fill();
      ctx.strokeStyle=T.fig; ctx.lineWidth=1.5; ctx.stroke();
      if (W>700){
        ctx.fillStyle=cv.col(); ctx.font=FSANS(11.5,600);
        ctx.fillText(cv.n, panelX, yy+12);
        ctx.fillStyle=T.ink2; ctx.font=FSANS(10.5);
        ctx.fillText(cv.v(st.temp), panelX, yy+27);
        yy+=46;
      }
    }
    if (W>700){
      ctx.fillStyle=T.ink3; ctx.font=FSANS(10.5);
      ctx.fillText('raw material cost:', panelX, yy+18);
      ctx.fillText('steel ~$4/kg · Al-Li ~$40/kg', panelX, yy+33);
      ctx.fillText('· CFRP ~$150/kg fabricated', panelX, yy+48);
    } else {
      // legend inline
      let lx=L+8;
      for (const cv of curves){
        ctx.fillStyle=cv.col(); ctx.fillRect(lx, Tm+2, 10, 3);
        ctx.fillStyle=T.ink2; ctx.font=FSANS(10);
        ctx.fillText(cv.n.split(' (')[0], lx+14, Tm+7);
        lx += 14+ctx.measureText(cv.n.split(' (')[0]).width+12;
      }
    }
    // windward arrow
    ctx.fillStyle=T.ink3; ctx.font=FSANS(10); ctx.textAlign='right';
    ctx.fillText('windward belly peaks ~1,400° — tiles required, for any hull →', W-Rm-6, Tm+10);
  });
});

/* ============ W-prop: propellant comparison ============ */
widget('w-prop', api=>{
  const st = {lens:'Performance'};
  uiSeg(api.ctl, {options:['Performance','Reusability','Mars'], value:'Performance',
    onChange:v=>{st.lens=v; api.invalidate();}});
  const fuels = [
    {n:'Kerosene (RP-1)', sub:'Falcon 9 · Soyuz · Saturn V S-IC', col:()=>T.dark?'#b09a7c':'#8a6d4d'},
    {n:'Methane (CH₄)', sub:'Starship · Vulcan · New Glenn', col:()=>T.accent},
    {n:'Hydrogen (LH₂)', sub:'Shuttle · SLS · Delta IV', col:()=>T.lox},
  ];
  const rows = [
    {n:'Efficiency (vacuum Isp)', unit:'s', vals:[353,380,451], max:470, lens:['Performance'],
     note:['good','better','best']},
    {n:'Density of fuel+LOX mix', unit:'kg/m³', vals:[1030,830,360], max:1100, lens:['Performance'],
     note:['compact tanks','modest tanks','enormous tanks']},
    {n:'Storage temperature', unit:'°C', vals:[15,-162,-253], max:null, lens:['Reusability','Mars'],
     note:['room temp','near LOX — shared tooling','20° above absolute zero']},
    {n:'Engine soot & coking', unit:'', vals:['heavy','none','none'], max:null, lens:['Reusability'],
     note:['clogs reusable engines','burns clean','burns clean']},
    {n:'Make it on Mars?', unit:'', vals:['no — no oil on Mars','yes — CO₂ + ice (Sabatier)','partly — ice only'], max:null, lens:['Mars'],
     note:['','','']},
  ];
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const L=Math.min(230, W*0.32);
    const colW=(W-L-20)/3;
    // headers
    ctx.textAlign='left';
    fuels.forEach((f,i)=>{
      const x=L+i*colW;
      ctx.fillStyle=f.col(); ctx.font=FSANS(12.5,600);
      ctx.fillText(f.n, x, 24);
      ctx.fillStyle=T.ink3; ctx.font=FSANS(9.5);
      ctx.fillText(f.sub, x, 38);
    });
    let y=64;
    const rowH=(H-70)/rows.length;
    for (const r of rows){
      const hot = r.lens.includes(st.lens);
      ctx.globalAlpha = hot?1:0.35;
      ctx.fillStyle=T.ink2; ctx.font=FSANS(11, hot?600:500);
      const words=r.n.split(' ');
      ctx.fillText(r.n, 8, y+8);
      r.vals.forEach((v,i)=>{
        const x=L+i*colW;
        if (typeof v==='number' && r.max){
          const bw=(colW-26)*Math.abs(v)/r.max;
          ctx.fillStyle=fuels[i].col();
          rr(ctx, x, y, Math.max(bw,3), 10, 3); ctx.fill();
          ctx.fillStyle=T.ink; ctx.font=FMONO(10.5);
          ctx.fillText(v+(r.unit?' '+r.unit:''), x, y+24);
        } else {
          ctx.fillStyle=T.ink; ctx.font= typeof v==='string'&&v.length>14?FSANS(10.5):FSANS(11.5,500);
          ctx.fillText(String(v)+(typeof v==='number'&&r.unit?' '+r.unit:''), x, y+9);
        }
        if (r.note[i]){
          ctx.fillStyle=T.ink3; ctx.font=FSANS(9.5);
          ctx.fillText(r.note[i], x, y+(typeof v==='number'&&r.max?37:24));
        }
      });
      ctx.globalAlpha=1;
      y+=rowH;
    }
  });
});

/* ============ W-cycles: engine cycle explorer ============ */
widget('w-cycles', api=>{
  const st = {mode:'Full-flow (Raptor)', t:0};
  uiSeg(api.ctl, {options:['Gas generator','Staged (ox-rich)','Full-flow (Raptor)'],
    value:st.mode, onChange:v=>{st.mode=v; api.invalidate();}});
  // layout in u-space 0..100 x, 0..100 y (y down)
  function machine(u){ // returns scaled coords
    return [u[0]/100*api.W*0.62 + 10, u[1]/100*(api.H-20)+10];
  }
  const HOTF=()=>T.dark?'#e2703a':'#d95f2b';
  const HOTO=()=>T.dark?'#d789a0':'#b95f7d';
  const GRAY=()=>T.dark?'#7a828c':'#9aa2ab';
  function defs(){
    const F=T.ch4, O=T.lox;
    const common = {
      tanks:[['CH₄ tank',18,6],[ 'LOX tank',62,6]],
      chamber:[40,74],
    };
    if (st.mode==='Gas generator') return {...common,
      pumps:[['fuel pump',18,21],['LOX pump',62,21]],
      turbs:[['turbine',40,47]],
      shafts:[[18,21,40,47],[62,21,40,47]],
      burners:[['gas generator',40,33]],
      flows:[
        {p:[[18,11],[18,17]], c:F, r:1.4},
        {p:[[62,11],[62,17]], c:O, r:1.4},
        {p:[[18,25],[18,60],[35,69]], c:F, r:1.2},
        {p:[[62,25],[62,60],[45,69]], c:O, r:1.2},
        {p:[[18,24],[33,31]], c:F, r:0.4},
        {p:[[62,24],[47,31]], c:O, r:0.4},
        {p:[[40,37],[40,43]], c:GRAY(), r:0.9},
        {p:[[40,51],[68,55],[82,50]], c:GRAY(), r:0.7, fade:true, label:'thrown overboard'},
      ],
      notes:['A small side-burner spins the turbine; its exhaust is dumped overboard, unburned.',
        '✓ simple, cheap, proven (Merlin, F-1, most rockets in history)',
        '✗ ~3% of propellant does no pushing',
        '✗ modest chamber pressure: ~100 bar',
        'The dashed lines are the shaft: one turbine drives both pumps.'],
    };
    if (st.mode==='Staged (ox-rich)') return {...common,
      pumps:[['fuel pump',18,21],['LOX pump',62,21]],
      turbs:[['turbine',62,47]],
      shafts:[[62,21,62,47],[18,21,62,47]],
      burners:[['ox-rich preburner',62,33]],
      flows:[
        {p:[[62,11],[62,17]], c:O, r:1.4},
        {p:[[62,25],[62,29]], c:O, r:1.4},
        {p:[[62,37],[62,43]], c:HOTO(), r:1.5},
        {p:[[62,51],[62,60],[45,69]], c:HOTO(), r:1.5, label:'hot ox-rich gas'},
        {p:[[18,11],[18,17]], c:F, r:1.4},
        {p:[[18,25],[18,60],[35,69]], c:F, r:1.35},
        {p:[[18,23],[48,31]], c:F, r:0.25},
      ],
      notes:['ALL the oxygen burns a pinch of fuel in one preburner, spins the turbine, then enters the chamber. Nothing wasted.',
        '✓ high pressure & efficiency (Soviet RD-180: ~260 bar)',
        '✗ one turbine absorbs all pump power — runs scorching hot',
        '✗ hot, high-pressure oxygen ignites metal — heroic metallurgy required',
        'Chamber pressure: ~260 bar'],
    };
    return {...common,
      pumps:[['fuel pump',18,21],['LOX pump',62,21]],
      turbs:[['turbine',18,47],['turbine',62,47]],
      shafts:[[18,21,18,47],[62,21,62,47]],
      burners:[['fuel-rich preburner',18,33],['ox-rich preburner',62,33]],
      flows:[
        {p:[[18,11],[18,17]], c:F, r:1.4},
        {p:[[62,11],[62,17]], c:O, r:1.4},
        {p:[[18,25],[18,29]], c:F, r:1.3},
        {p:[[62,25],[62,29]], c:O, r:1.3},
        {p:[[18,37],[18,43]], c:HOTF(), r:1.5},
        {p:[[62,37],[62,43]], c:HOTO(), r:1.5},
        {p:[[18,51],[18,60],[35,69]], c:HOTF(), r:1.5, label:'hot fuel-rich gas'},
        {p:[[62,51],[62,60],[45,69]], c:HOTO(), r:1.5, label:'hot ox-rich gas'},
        {p:[[18,23],[52,31]], c:F, r:0.25},
        {p:[[62,23],[28,31]], c:O, r:0.25},
      ],
      notes:['EVERY gram of propellant passes through a preburner. Two turbines split the work.',
        '✓ nothing wasted, and each turbine runs hundreds of degrees cooler → the engine lives longer',
        '✓ propellant arrives in the chamber as hot gas — mixes and burns near-perfectly',
        '✓ highest chamber pressure ever flown: ~300 bar (Raptor 3 targets ~350)',
        '✗ two of everything; abandoned by two superpowers; never flown before Raptor'],
    };
  }
  let time=0;
  api.onTick(dt=>{ time+=dt; });
  const io = new IntersectionObserver(es=>{
    es.forEach(e=>{ if (e.isIntersecting && !REDUCE) api.startLoop(); else api.stopLoop(); });
  }, {threshold:0.15});
  io.observe(api.canvas);
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const d = defs();
    ctx.lineCap='round';
    // flows: base lines
    for (const fl of d.flows){
      const pts = fl.p.map(machine);
      ctx.strokeStyle=fl.c; ctx.globalAlpha=0.28;
      ctx.lineWidth=4 + fl.r*3;
      ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
      ctx.stroke(); ctx.globalAlpha=1;
    }
    // particles
    for (const fl of d.flows){
      const pts=fl.p.map(machine);
      const lens=[0]; let total=0;
      for (let i=1;i<pts.length;i++){ total+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]); lens.push(total); }
      const n = Math.max(2, Math.round(total/26*(0.5+fl.r)));
      for (let k=0;k<n;k++){
        const ph = ((REDUCE?0.35:time*0.35) + k/n) % 1;
        const s = ph*total;
        let i=1; while (i<lens.length-1 && lens[i]<s) i++;
        const t0=(s-lens[i-1])/(lens[i]-lens[i-1]||1);
        const x=lerp(pts[i-1][0],pts[i][0],t0), y=lerp(pts[i-1][1],pts[i][1],t0);
        ctx.fillStyle=fl.c;
        ctx.globalAlpha = fl.fade ? 0.9*(1-ph) : 0.9;
        ctx.beginPath(); ctx.arc(x,y, 1.6+fl.r*1.5, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha=1;
      if (fl.label){
        const p=machine(fl.p[fl.p.length-2]);
        ctx.fillStyle=T.ink3; ctx.font=FSANS(9.5); ctx.textAlign='left';
        ctx.fillText(fl.label, p[0]+10, p[1]+2);
      }
    }
    // tanks
    ctx.textAlign='center';
    for (const [name,ux,uy] of d.tanks){
      const [x,y]=machine([ux,uy]);
      ctx.fillStyle = name.includes('LOX')?mix(T.lox,T.card,0.35):mix(T.ch4,T.card,0.35);
      rr(ctx, x-34, y-14, 68, 26, 8); ctx.fill();
      ctx.fillStyle=T.ink; ctx.font=FSANS(10.5,600); ctx.fillText(name, x, y+3);
    }
    // shafts (dashed)
    ctx.strokeStyle=T.ink3; ctx.setLineDash([3,4]); ctx.lineWidth=1.3;
    for (const [x1,y1,x2,y2] of d.shafts){
      const a=machine([x1,y1]), b=machine([x2,y2]);
      ctx.beginPath(); ctx.moveTo(a[0]+14,a[1]); ctx.lineTo(b[0]+14,b[1]); ctx.stroke();
    }
    ctx.setLineDash([]);
    // burners
    for (const [name,ux,uy] of d.burners){
      const [x,y]=machine([ux,uy]);
      ctx.fillStyle = mix(T.hot, T.card, 0.12);
      rr(ctx, x-46, y-11, 92, 22, 6); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font=FSANS(9.5,600); ctx.fillText(name, x, y+3);
    }
    // pumps and turbines
    const disc2=(x,y,r,letter,name)=>{
      ctx.fillStyle=T.card; ctx.strokeStyle=T.ink3; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle=T.ink; ctx.font=FSANS(9,600); ctx.fillText(letter, x, y+3);
      if (name){ ctx.fillStyle=T.ink3; ctx.font=FSANS(9); ctx.fillText(name, x+26, y+3); ctx.textAlign='center'; }
    };
    ctx.textAlign='center';
    for (const [name,ux,uy] of d.pumps){
      const [x,y]=machine([ux,uy]);
      ctx.textAlign='left'; disc2(x,y,10,'P',name); ctx.textAlign='center';
    }
    for (const [name,ux,uy] of d.turbs){
      const [x,y]=machine([ux,uy]);
      ctx.textAlign='left'; disc2(x,y,10,'T',name); ctx.textAlign='center';
    }
    // chamber + nozzle
    {
      const [x,y]=machine(d.chamber);
      ctx.fillStyle=mix(T.hot,'#000000',0.1);
      ctx.beginPath();
      ctx.moveTo(x-9,y-8); ctx.lineTo(x+9,y-8); ctx.lineTo(x+7,y+8);
      ctx.lineTo(x+22,y+30); ctx.lineTo(x-22,y+30); ctx.lineTo(x-7,y+8);
      ctx.closePath(); ctx.fill();
      // exhaust
      const g=ctx.createLinearGradient(0,y+30,0,y+62);
      g.addColorStop(0, T.dark?'rgba(255,190,110,.85)':'rgba(255,170,80,.9)');
      g.addColorStop(1,'rgba(255,170,80,0)');
      ctx.fillStyle=g;
      ctx.beginPath(); ctx.moveTo(x-20,y+30); ctx.lineTo(x+20,y+30);
      ctx.lineTo(x+13,y+62); ctx.lineTo(x-13,y+62); ctx.closePath(); ctx.fill();
      ctx.fillStyle=T.ink3; ctx.font=FSANS(9.5);
      ctx.fillText('combustion chamber', x, y+48);
    }
    // notes
    const nx = W*0.66;
    ctx.textAlign='left';
    ctx.fillStyle=T.ink; ctx.font=FSANS(12,600);
    let ny=30;
    const wrap=(txt, x, y, mw, lh, font, col)=>{
      ctx.font=font; ctx.fillStyle=col;
      const words=txt.split(' '); let line='', yy=y;
      for (const w0 of words){
        if (ctx.measureText(line+w0).width > mw){ ctx.fillText(line, x, yy); line=w0+' '; yy+=lh; }
        else line+=w0+' ';
      }
      ctx.fillText(line, x, yy); return yy+lh;
    };
    const d2=defs();
    ny = wrap(d2.notes[0], nx, ny, W-nx-14, 15, FSANS(11.5,600), T.ink)+6;
    for (let i=1;i<d2.notes.length;i++){
      const s=d2.notes[i];
      const col = s.startsWith('✓')?T.good : s.startsWith('✗')?T.bad : T.ink2;
      ny = wrap(s, nx, ny, W-nx-14, 14, FSANS(10.5), col)+5;
    }
  });
});

/* ============ W-engines: 33-engine gimbal toy ============ */
widget('w-engines', api=>{
  const st = {cmd:[0,0], dead:new Set(), drag:false};
  uiBtn(api.ctl, 'Center gimbal', ()=>{ st.cmd=[0,0]; api.invalidate(); }, true);
  uiBtn(api.ctl, 'Revive all engines', ()=>{ st.dead.clear(); api.invalidate(); }, true);
  const thr = uiReadout(api.ctl, 'Thrust');
  const twr = uiReadout(api.ctl, 'Liftoff T/W');
  const engines = [];
  const ring=(r,n,a0,gim)=>{ for(let k=0;k<n;k++){ const a=a0+TAU*k/n;
    engines.push({x:r*Math.cos(a), y:r*Math.sin(a), gim}); } };
  ring(0.85,3,Math.PI/2,true); ring(2.35,10,0.31,true); ring(3.82,20,0.157,false);
  function upd(){
    const alive = engines.filter((e,i)=>!st.dead.has(i)).length;
    thr.set(`${Math.round(alive/33*7600)} tf (${alive}/33)`);
    const t = alive/33*7600/5000;
    twr.set(t.toFixed(2) + (t<1.0 ? '  — cannot lift off!' : t<1.2?'  — sluggish':''));
  }
  upd();
  function pos(e){
    const zoom=Math.min(api.H,api.W)/11.4;
    return [api.W/2 + e.x*zoom, api.H/2 + e.y*zoom, zoom];
  }
  api.canvas.style.cursor='pointer';
  api.canvas.addEventListener('pointerdown', e=>{
    const r=api.canvas.getBoundingClientRect();
    const mx=e.clientX-r.left, my=e.clientY-r.top;
    // engine hit?
    for (let i=0;i<engines.length;i++){
      const [x,y,z]=pos(engines[i]);
      if (Math.hypot(mx-x,my-y) < 0.44*z+3){
        st.dead.has(i)?st.dead.delete(i):st.dead.add(i);
        upd(); api.invalidate(); return;
      }
    }
    st.drag=true; api.canvas.setPointerCapture(e.pointerId);
    moveCmd(mx,my);
  });
  function moveCmd(mx,my){
    const zoom=Math.min(api.H,api.W)/11.4;
    let vx=(mx-api.W/2)/(4.6*zoom), vy=(my-api.H/2)/(4.6*zoom);
    const m=Math.hypot(vx,vy); if (m>1){ vx/=m; vy/=m; }
    st.cmd=[vx,vy]; api.invalidate();
  }
  api.canvas.addEventListener('pointermove', e=>{
    if (!st.drag) return;
    const r=api.canvas.getBoundingClientRect();
    moveCmd(e.clientX-r.left, e.clientY-r.top);
    e.preventDefault();
  });
  const up=()=>{ st.drag=false; };
  api.canvas.addEventListener('pointerup', up);
  api.onDraw(ctx=>{
    const W=api.W, H=api.H;
    const zoom=Math.min(H,W)/11.4;
    const cx=W/2, cy=H/2;
    // skirt
    ctx.strokeStyle=T.figline; ctx.lineWidth=2;
    ctx.fillStyle = T.dark ? mix(T.card,'#000000',0.2) : mix(T.fig,'#ffffff',0.4);
    ctx.beginPath(); ctx.arc(cx,cy,4.5*zoom,0,TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle=T.figline; ctx.setLineDash([3,4]); ctx.lineWidth=1;
    ctx.beginPath(); ctx.arc(cx,cy,3.1*zoom,0,TAU); ctx.stroke(); ctx.setLineDash([]);
    const gimA = Math.hypot(...st.cmd)*8;
    engines.forEach((e,i)=>{
      const dead=st.dead.has(i);
      const off = e.gim ? 0.3 : 0;
      const x=cx+(e.x+st.cmd[0]*off)*zoom, y=cy+(e.y+st.cmd[1]*off)*zoom;
      ctx.beginPath(); ctx.arc(x,y,0.42*zoom,0,TAU);
      ctx.fillStyle = dead ? T.figline : (e.gim ? mix(T.accent,T.card,0.25) : T.steel);
      ctx.fill();
      ctx.strokeStyle = dead ? T.ink3 : mix(e.gim?T.accent:T.steel,'#000000',0.35);
      ctx.lineWidth=1.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x,y,0.17*zoom,0,TAU);
      ctx.fillStyle = dead ? 'transparent' : mix(e.gim?T.accent:T.steel,'#000000',0.5);
      ctx.fill();
      if (dead){
        ctx.strokeStyle=T.bad; ctx.lineWidth=2;
        const s=0.2*zoom;
        ctx.beginPath(); ctx.moveTo(x-s,y-s); ctx.lineTo(x+s,y+s);
        ctx.moveTo(x+s,y-s); ctx.lineTo(x-s,y+s); ctx.stroke();
      }
    });
    // command arrow
    if (gimA>0.15){
      const ax=st.cmd[0], ay=st.cmd[1];
      ctx.strokeStyle=T.accent; ctx.lineWidth=2.5; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(cx-ax*1.4*zoom, cy-ay*1.4*zoom);
      ctx.lineTo(cx+ax*1.4*zoom, cy+ay*1.4*zoom); ctx.stroke();
      const aa=Math.atan2(ay,ax);
      ctx.beginPath();
      ctx.moveTo(cx+ax*1.4*zoom, cy+ay*1.4*zoom);
      ctx.lineTo(cx+ax*1.4*zoom-12*Math.cos(aa-0.4), cy+ay*1.4*zoom-12*Math.sin(aa-0.4));
      ctx.moveTo(cx+ax*1.4*zoom, cy+ay*1.4*zoom);
      ctx.lineTo(cx+ax*1.4*zoom-12*Math.cos(aa+0.4), cy+ay*1.4*zoom-12*Math.sin(aa+0.4));
      ctx.stroke();
    }
    // legend
    ctx.textAlign='left'; ctx.font=FSANS(10.5);
    const ly=H-40;
    ctx.fillStyle=mix(T.accent,T.card,0.25);
    ctx.beginPath(); ctx.arc(18,ly,6,0,TAU); ctx.fill();
    ctx.fillStyle=T.ink2; ctx.fillText('inner 13: gimbal (steer)', 30, ly+4);
    ctx.fillStyle=T.steel;
    ctx.beginPath(); ctx.arc(18,ly+20,6,0,TAU); ctx.fill();
    ctx.fillStyle=T.ink2; ctx.fillText('outer 20: fixed, higher thrust', 30, ly+24);
    ctx.fillStyle=T.ink3; ctx.font=FSANS(10);
    ctx.textAlign='right';
    ctx.fillText(`gimbal command: ${gimA.toFixed(1)}°`, W-14, H-16);
  });
});
</script>
