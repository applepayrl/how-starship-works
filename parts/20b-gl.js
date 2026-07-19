<script>
"use strict";
/* ============ WebGL2 renderer: smooth per-pixel shading + soft shadows ============
   Same mesh format and view math as the 2D painter (which remains the fallback).   */
const GL_VS = `#version 300 es
precision highp float;
uniform mat3 uR; uniform mat4 uP, uLVP;
in vec3 aPos; in vec3 aNrm; in vec4 aCol; in float aFlag;
out vec3 vP; out vec3 vN; out vec4 vC; out float vF; out vec4 vSC;
void main(){
  vP = uR*aPos; vN = uR*aNrm; vC = aCol; vF = aFlag;
  vSC = uLVP*vec4(vP,1.0);
  gl_Position = uP*vec4(vP,1.0);
}`;
const GL_FS = `#version 300 es
precision highp float;
uniform highp sampler2DShadow uSh;
uniform float uShOn;
uniform vec3 uL;
uniform vec4 uGround;   // cx, cz, radius, strength
uniform vec2 uAO;       // contact-blob radius, strength
in vec3 vP; in vec3 vN; in vec4 vC; in float vF; in vec4 vSC;
out vec4 o;
float shadow(){
  if (uShOn < 0.5) return 1.0;
  vec3 p = vSC.xyz/vSC.w*0.5+0.5;
  if (p.x<0.02||p.x>0.98||p.y<0.02||p.y>0.98||p.z>0.98) return 1.0;
  float b = 0.0035;
  vec2 t = vec2(1.4/1024.0);
  float s = 0.0;
  s += texture(uSh, vec3(p.xy+vec2( 0.8, 0.2)*t, p.z-b));
  s += texture(uSh, vec3(p.xy+vec2(-0.3, 0.7)*t, p.z-b));
  s += texture(uSh, vec3(p.xy+vec2(-0.7,-0.4)*t, p.z-b));
  s += texture(uSh, vec3(p.xy+vec2( 0.3,-0.8)*t, p.z-b));
  return s*0.25;
}
void main(){
  float sh = shadow();
  if (vF > 1.5){ // ground shadow-catcher
    float dist = length(vP.xz-uGround.xy);
    float fade = 1.0 - smoothstep(0.25, 1.0, dist/uGround.z);
    float a = (1.0-sh)*uGround.w*fade;
    a += uAO.y * pow(max(0.0, 1.0-dist/(uAO.x*2.1)), 2.2);
    o = vec4(vec3(0.05,0.07,0.10)*a, a); return;
  }
  float e = clamp(vF, 0.0, 1.0); // emissive blend (plumes, hot glow)
  vec3 alb = pow(vC.rgb, vec3(2.2));
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = vec3(0.0,0.0,1.0);
  float wr = 0.42;
  float d1 = clamp((dot(N,uL)+wr)/(1.0+wr), 0.0, 1.0);
  float hemi = 0.5+0.5*N.y;
  float vis = mix(0.35, 1.0, sh);
  vec3 H = normalize(uL+V);
  float sp = pow(max(dot(N,H),0.0), 46.0);
  vec3 c = alb*(0.30*mix(0.72,1.18,hemi) + 0.86*d1*vis) + sp*0.15*vis;
  c += pow(1.0-max(dot(N,V),0.0), 3.0)*0.055;
  c = pow(max(c,0.0), vec3(1.0/2.2));
  c = mix(c, vC.rgb, e);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-0.5)/255.0;
  o = vec4(clamp(c,0.0,1.0)*vC.a, vC.a);
}`;
const GL_SVS = `#version 300 es
precision highp float;
uniform mat3 uR; uniform mat4 uLVP;
in vec3 aPos;
void main(){ gl_Position = uLVP*vec4(uR*aPos,1.0); }`;
const GL_SFS = `#version 300 es
precision highp float;
void main(){}`;

function glCompile(gl, vsSrc, fsSrc, attrs){
  const mk=(t,s)=>{ const sh=gl.createShader(t); gl.shaderSource(sh,s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh; };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
  attrs.forEach((a,i)=>gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u={}; const n=gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i=0;i<n;i++){ const inf=gl.getActiveUniform(p,i); u[inf.name]=gl.getUniformLocation(p,inf.name); }
  return {p,u};
}
function glFor(api){
  if (api._glr !== undefined) return api._glr;
  try{
    const cv = document.createElement('canvas');
    cv.style.cssText='position:absolute;pointer-events:none;border-radius:8px;';
    api.canvas.parentElement.insertBefore(cv, api.canvas);
    const gl = cv.getContext('webgl2', {antialias:true, alpha:true,
      premultipliedAlpha:true, preserveDrawingBuffer:true});
    if (!gl) throw 0;
    const main = glCompile(gl, GL_VS, GL_FS, ['aPos','aNrm','aCol','aFlag']);
    const shad = glCompile(gl, GL_SVS, GL_SFS, ['aPos']);
    const SS = 1024;
    const dt = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, dt);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SS,SS,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dt, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const vbo = gl.createBuffer(), vboT = gl.createBuffer(), vboG = gl.createBuffer();
    api._glr = {gl, cv, main, shad, dt, fbo, SS, vbo, vboT, vboG, frame:-1};
  }catch(e){ api._glr = null; }
  return api._glr;
}
// Build interleaved buffers with angle-thresholded smooth normals.
function glBuild(meshes){
  const pos=[], fn=[], vf=[];      // face normals, vertex→face adjacency
  let off=0; const F=[];
  for (const m of meshes){
    for (const p of m.v){ pos.push(p); vf.push(null); }
    for (const fa of m.f) F.push({fa, off});
    off += m.v.length;
  }
  for (let k=0;k<F.length;k++){
    const {fa, off:o} = F[k];
    const A=pos[fa.i[0]+o], B=pos[fa.i[1]+o], C=pos[fa.i[2]+o];
    const ux=B[0]-A[0], uy=B[1]-A[1], uz=B[2]-A[2];
    const vx=C[0]-A[0], vy=C[1]-A[1], vz=C[2]-A[2];
    fn.push([uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx]);   // area-weighted
    for (const i of fa.i){ const g=fa.i[0]+o; const idx=i+o;
      (vf[idx] || (vf[idx]=[])).push(k); }
  }
  const opq=[], trn=[];
  let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for (const p of pos){ for (let a=0;a<3;a++){ if (p[a]<mn[a]) mn[a]=p[a]; if (p[a]>mx[a]) mx[a]=p[a]; } }
  const push=(arr, P, N, col, alpha, flag)=>{
    arr.push(P[0],P[1],P[2], N[0],N[1],N[2], col[0],col[1],col[2], alpha, flag);
  };
  for (let k=0;k<F.length;k++){
    const {fa, off:o} = F[k];
    const myn = fn[k];
    const ml = Math.hypot(...myn)||1;
    const rgb = rgbOf(fa.c||'#888888');
    const col = [rgb[0]/255, rgb[1]/255, rgb[2]/255];
    const alpha = fa.alpha ?? 1;
    const flag = fa.unlit ? (fa.unlit===true ? 1 : clamp(+fa.unlit,0,1)) : 0;
    const arr = alpha < 0.99 ? trn : opq;
    // smoothed corner normals
    const corn = fa.i.map(i=>{
      let nx=0,ny=0,nz=0;
      for (const k2 of vf[i+o]){
        const n2=fn[k2], l2=Math.hypot(...n2)||1;
        if ((myn[0]*n2[0]+myn[1]*n2[1]+myn[2]*n2[2])/(ml*l2) > 0.42){ nx+=n2[0]; ny+=n2[1]; nz+=n2[2]; }
      }
      const l=Math.hypot(nx,ny,nz)||1;
      return [nx/l, ny/l, nz/l];
    });
    for (let t=1;t<fa.i.length-1;t++){
      push(arr, pos[fa.i[0]+o], corn[0], col, alpha, flag);
      push(arr, pos[fa.i[t]+o], corn[t], col, alpha, flag);
      push(arr, pos[fa.i[t+1]+o], corn[t+1], col, alpha, flag);
    }
  }
  const c=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2];
  const r=Math.max(4, Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])/2);
  return {opq:new Float32Array(opq), trn:new Float32Array(trn), c, r};
}
function m4rows(r0,r1,r2,r3){ // rows → column-major Float32Array
  return new Float32Array([r0[0],r1[0],r2[0],r3[0], r0[1],r1[1],r2[1],r3[1],
                           r0[2],r1[2],r2[2],r3[2], r0[3],r1[3],r2[3],r3[3]]);
}
const GL_L = (()=>{ const l=[-0.45,0.62,0.65], n=Math.hypot(...l); return l.map(x=>x/n); })();
function glDraw(api, view, meshes, opt={}){
  const G = glFor(api);
  if (!G){ drawMeshes(api.ctx, view, meshes); return; }
  const gl=G.gl;
  const dpr=Math.min(devicePixelRatio||1,2);
  const W=api.W, H=api.H;
  if (G.frame !== api._frameN){
    G.frame = api._frameN;
    const c2=api.canvas;
    G.cv.style.left=c2.offsetLeft+'px'; G.cv.style.top=c2.offsetTop+'px';
    G.cv.style.width=W+'px'; G.cv.style.height=H+'px';
    if (G.cv.width!==Math.round(W*dpr)||G.cv.height!==Math.round(H*dpr)){
      G.cv.width=Math.round(W*dpr); G.cv.height=Math.round(H*dpr);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,G.cv.width,G.cv.height);
    gl.clearColor(0,0,0,0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  const B = glBuild(meshes);
  // rotation (must match projectPoint math)
  const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw);
  const cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
  const R = new Float32Array([cy, sp*sy, -cp*sy,  0, cp, sp,  sy, -sp*cy, cp*cy]);
  // projection (reproduces sx = ox + x1*Z*D/(D−z2), sy = oy − y2*Z*D/(D−z2))
  const D=view.dist, Z=view.zoom;
  const A=2*Z*D/W, Bv=2*Z*D/H;
  const cx0=2*view.ox/W-1, cy0=1-2*view.oy/H;
  const n=D*0.05, f=D*4, K=(f+n)/(f-n), K2=2*f*n/(f-n);
  const P = m4rows([A,0,-cx0,cx0*D],[0,Bv,-cy0,cy0*D],[0,0,-K,D*K-K2],[0,0,-1,D]);
  // light view-projection (ortho around rotated bounds)
  const cR=[ R[0]*B.c[0]+R[3]*B.c[1]+R[6]*B.c[2],
             R[1]*B.c[0]+R[4]*B.c[1]+R[7]*B.c[2],
             R[2]*B.c[0]+R[5]*B.c[1]+R[8]*B.c[2] ];
  const zl=GL_L;
  let rt=[zl[2],0,-zl[0]]; { const l=Math.hypot(...rt)||1; rt=rt.map(x=>x/l); }
  const up=[ zl[1]*rt[2]-zl[2]*rt[1], zl[2]*rt[0]-zl[0]*rt[2], zl[0]*rt[1]-zl[1]*rt[0] ];
  const rr=B.r*1.25, s1=1/(1.45*rr), s2=1/(2*rr);
  const dt3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const LVP = m4rows(
    [rt[0]*s1, rt[1]*s1, rt[2]*s1, -dt3(rt,cR)*s1],
    [up[0]*s1, up[1]*s1, up[2]*s1, -dt3(up,cR)*s1],
    [-zl[0]*s2, -zl[1]*s2, -zl[2]*s2, dt3(zl,cR)*s2],
    [0,0,0,1]);
  // Note: LVP takes rotated-space points, but shadow pass rotates via uR itself,
  // so shadow VS gets model points; main VS also passes rotated vP — both use uR first. OK.
  const bind=(prog, buf, full)=>{
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const ST=44;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,ST,0);
    if (full){
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,ST,12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.FLOAT,false,ST,24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,1,gl.FLOAT,false,ST,40);
    } else { gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3); }
  };
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.DEPTH_TEST);
  const shOn = opt.shadow===false ? 0 : 1;
  // --- shadow pass ---
  gl.bindBuffer(gl.ARRAY_BUFFER, G.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, B.opq, gl.DYNAMIC_DRAW);
  if (shOn){
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fbo);
    gl.viewport(0,0,G.SS,G.SS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(G.shad.p);
    gl.uniformMatrix3fv(G.shad.u.uR,false,R);
    gl.uniformMatrix4fv(G.shad.u.uLVP,false,LVP);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5,6);
    bind(G.shad, G.vbo, false);
    gl.drawArrays(gl.TRIANGLES, 0, B.opq.length/11);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // --- main pass ---
  gl.viewport(0,0,G.cv.width,G.cv.height);
  gl.useProgram(G.main.p);
  gl.uniformMatrix3fv(G.main.u.uR,false,R);
  gl.uniformMatrix4fv(G.main.u.uP,false,P);
  gl.uniformMatrix4fv(G.main.u.uLVP,false,LVP);
  gl.uniform3fv(G.main.u.uL, GL_L);
  gl.uniform1f(G.main.u.uShOn, shOn);
  const gr = opt.groundR ?? B.r*1.6;
  gl.uniform4f(G.main.u.uGround, B.c[0], B.c[2], gr, T.dark?0.55:0.30);
  const rbAO = opt.aoR ?? 0;
  gl.uniform2f(G.main.u.uAO, Math.max(rbAO, 0.01), rbAO>0 ? (T.dark?0.5:0.28) : 0.0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, G.dt);
  gl.uniform1i(G.main.u.uSh, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(true);
  bind(G.main, G.vbo, true);
  gl.drawArrays(gl.TRIANGLES, 0, B.opq.length/11);
  // ground shadow catcher
  if (shOn && opt.ground !== undefined){
    const gy=opt.ground, cx=B.c[0], cz=B.c[2], q=gr;
    const g=[];
    const quad=[[-q,q],[q,q],[q,-q],[-q,q],[q,-q],[-q,-q]];
    for (const [qx,qz] of quad)
      g.push(cx+qx, gy, cz+qz, 0,1,0, 0,0,0, 1, 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.vboG);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.DYNAMIC_DRAW);
    gl.depthMask(false);
    bind(G.main, G.vboG, true);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.depthMask(true);
  }
  // transparent
  if (B.trn.length){
    gl.bindBuffer(gl.ARRAY_BUFFER, G.vboT);
    gl.bufferData(gl.ARRAY_BUFFER, B.trn, gl.DYNAMIC_DRAW);
    gl.depthMask(false);
    bind(G.main, G.vboT, true);
    gl.drawArrays(gl.TRIANGLES, 0, B.trn.length/11);
    gl.depthMask(true);
  }
}
</script>
