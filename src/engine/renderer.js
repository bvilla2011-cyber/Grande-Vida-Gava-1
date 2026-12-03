// Renderer WebGL2: iluminación física aproximada, sombras PCF del sol, cielo dinámico,
// niebla con dispersión, farolas nocturnas, ventanas que se encienden y tonemapping ACES.
import { m4, frustumPlanes, sphereInFrustum } from './math.js';
import { STRIDE } from './geometry.js';
import { buildTextureArray, L as TL } from './textures.js';
import { buildCharTextures } from './chartex.js';

const MAX_LIGHTS = 16;

const COMMON = /* glsl */`
vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }
uniform vec4 uGradeC; uniform vec3 uTintC; uniform float uBlur;
vec3 finish(vec3 c, float exposure, vec2 fc, vec2 res){
  c = aces(c*exposure);
  float lum = dot(c, vec3(0.299,0.587,0.114));
  c = mix(vec3(lum), c, uGradeC.x) * uTintC;
  c = (c - 0.5) * uGradeC.y + 0.5 + uGradeC.z;
  c = pow(c, vec3(1.0/2.2));
  vec2 q = fc/res - 0.5; c *= 1.0 - dot(q,q)*0.55; // viñeta
  return c;
}
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
`;

const VS = /* glsl */`#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol;
layout(location=3) in vec2 aUv; layout(location=4) in float aLayer;
uniform mat4 uModel, uVP, uLightVP; uniform float uLayer;
out vec3 vWorld; out vec3 vNrm; out vec4 vCol; out vec2 vUv; flat out float vLayer; out vec4 vShadow;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz; vNrm = mat3(uModel) * aNrm; vCol = aCol; vUv = aUv; vLayer = uLayer >= 0.0 ? uLayer : aLayer;
  vShadow = uLightVP * w;
  gl_Position = uVP * w;
}`;

const FS = /* glsl */`#version 300 es
precision highp float; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vWorld; in vec3 vNrm; in vec4 vCol; in vec2 vUv; flat in float vLayer; in vec4 vShadow;
uniform sampler2DArray uTex, uTexC; uniform sampler2DShadow uShadow; uniform vec4 uGrade; uniform float uFlash;
uniform vec3 uSunDir, uSunCol, uSkyCol, uGroundCol, uFogCol, uCam, uTint, uHorizon;
uniform float uFogDen, uNight, uEmissive, uShadowOn, uExposure, uShadowTexel, uWet;
uniform vec4 uLights[${MAX_LIGHTS}]; uniform vec3 uLightCols[${MAX_LIGHTS}]; uniform int uNumLights;
uniform vec2 uRes;
out vec4 frag;
${COMMON}
float shadowAt(vec3 n){
  if(uShadowOn < 0.5) return 1.0;
  vec3 p = vShadow.xyz / vShadow.w * 0.5 + 0.5;
  if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0) return 1.0;
  float bias = 0.0012 + 0.002*(1.0-abs(dot(n,uSunDir)));
  float s = 0.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s += texture(uShadow, vec3(p.xy + vec2(x,y)*uShadowTexel*1.2, p.z - bias));
  return s/9.0;
}
void main(){
  vec4 tx = vLayer >= 100.0 ? texture(uTexC, vec3(vUv.x, -vUv.y, vLayer - 100.0)) : texture(uTex, vec3(vUv.x, -vUv.y, vLayer));
  vec3 albedo = tx.rgb * pow(vCol.rgb, vec3(2.2)) * pow(uTint, vec3(2.2));
  float ao = vCol.a;
  vec3 n = normalize(vNrm); if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(uCam - vWorld);
  bool chr = vLayer >= 100.0;
  float ndl = chr ? clamp((dot(n, uSunDir) + 0.25) / 1.25, 0.0, 1.0) : max(dot(n, uSunDir), 0.0);
  float sh = shadowAt(n);
  vec3 hemi = mix(uGroundCol, uSkyCol, n.y*0.5+0.5);
  vec3 col = albedo * (uSunCol * ndl * sh + hemi * ao);
  vec3 h = normalize(uSunDir + v);
  float gloss = mix(chr ? 8.0 : 18.0, 60.0, uWet);
  col += uSunCol * pow(max(dot(n,h),0.0), gloss) * ((chr ? 0.012 : 0.06) + uWet*0.25) * sh * ndl;
  if (chr) col += (albedo * 0.6 + 0.02) * hemi * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.55; // brillo de tela en el contorno
  // cristales: reflejo del cielo + luces interiores por la noche
  if (tx.a < 0.5 && vLayer < 100.0) {
    vec3 r = reflect(-v, n);
    float fres = 0.08 + 0.92*pow(1.0-max(dot(n,v),0.0),5.0);
    vec3 refl = mix(uHorizon*0.7, uSkyCol*1.4, clamp(r.y*1.5+0.3,0.0,1.0));
    col = mix(vec3(0.015,0.02,0.025), refl, fres*0.85) + uSunCol*pow(max(dot(r,uSunDir),0.0),200.0)*sh*2.0;
    vec2 cell = floor(vUv) + floor(vWorld.xz/23.0)*7.0;
    float lit = step(0.62, hash12(cell));
    float flick = 0.85 + 0.15*sin(hash12(cell+3.1)*50.0 + vWorld.y);
    col += vec3(1.0,0.62,0.32) * 1.6 * lit * uNight * flick * (abs(vLayer - ${TL.GLASS}.0) < 0.5 ? 0.0 : 1.0);
  }
  // farolas, generadores y fuegos
  for(int i=0;i<${MAX_LIGHTS};i++){
    if(i>=uNumLights) break;
    vec3 L = uLights[i].xyz - vWorld; float d = length(L);
    float att = clamp(1.0 - d/uLights[i].w, 0.0, 1.0); att *= att;
    vec3 ld = L/max(d,0.001);
    float nl = max(dot(n, ld), 0.0) * 0.8 + 0.2;
    col += albedo * uLightCols[i] * att * nl;
    col += uLightCols[i] * att * pow(max(dot(n, normalize(ld+v)),0.0), gloss) * (0.1+uWet*0.4);
  }
  col += albedo * uEmissive * 3.0;
  // niebla atmosférica con dispersión del sol
  float dist = length(uCam - vWorld);
  float fog = 1.0 - exp(-pow(dist*uFogDen, 1.35));
  fog *= clamp(1.2 - vWorld.y*0.012, 0.35, 1.0);
  vec3 fc = uFogCol + uSunCol*0.25*pow(max(dot(-v,uSunDir),0.0),8.0);
  col = mix(col, fc, clamp(fog,0.0,1.0));
  frag = vec4(finish(col, uExposure, gl_FragCoord.xy, uRes), 1.0);
}`;

const SKY_VS = /* glsl */`#version 300 es
const vec2 P[3] = vec2[3](vec2(-1,-1), vec2(3,-1), vec2(-1,3));
out vec2 vP; void main(){ vP = P[gl_VertexID]; gl_Position = vec4(vP, 0.9999, 1); }`;
const SKY_FS = /* glsl */`#version 300 es
precision highp float;
in vec2 vP; uniform mat4 uInvVP; uniform vec3 uSunDir, uSunCol, uZenith, uHorizon, uFogCol; uniform float uNight, uExposure, uTime;
uniform vec2 uRes; out vec4 frag;
${COMMON}
void main(){
  vec4 a = uInvVP * vec4(vP, -1, 1), b = uInvVP * vec4(vP, 1, 1);
  vec3 d = normalize(b.xyz/b.w - a.xyz/a.w);
  float t = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(max(t,0.0), 0.55));
  col = mix(col, uFogCol, smoothstep(0.12, -0.05, d.y));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 900.0)*40.0 + pow(sd, 12.0)*0.35 + pow(sd,3.0)*0.08);
  // luna y estrellas
  vec3 md = normalize(-uSunDir + vec3(0.2,0.0,0.1));
  float m = max(dot(d, md),0.0); col += vec3(0.7,0.75,0.9)*pow(m, 2000.0)*6.0*uNight;
  vec2 sp = floor(d.xz/(d.y+0.2)*180.0);
  float st = step(0.997, hash12(sp)) * smoothstep(0.05,0.3,d.y) * uNight;
  col += vec3(st)*(0.6+0.4*sin(uTime*3.0+hash12(sp)*40.0));
  // nubes (ruido de valor suavizado, 4 octavas)
  vec2 cp = d.xz/(d.y+0.12)*0.9 + vec2(uTime*0.004, uTime*0.0015);
  float n = 0.0, amp = 0.55;
  for (int i = 0; i < 4; i++) { n += vnoise(cp) * amp; cp *= 2.03; amp *= 0.5; }
  float cl = smoothstep(0.42, 0.85, n) * smoothstep(0.0, 0.25, d.y);
  vec3 cloudCol = mix(uHorizon * 1.1, vec3(1.0), 0.25) * (1.0 - uNight * 0.85) + uSunCol * 0.12;
  col = mix(col, cloudCol, cl * 0.55);
  frag = vec4(finish(col, uExposure, gl_FragCoord.xy, uRes), 1.0);
}`;

const DEPTH_VS = /* glsl */`#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uModel, uLightVP;
void main(){ gl_Position = uLightVP * uModel * vec4(aPos,1.0); }`;
const DEPTH_FS = /* glsl */`#version 300 es
precision mediump float; out vec4 f; void main(){ f = vec4(1); }`;

function compile(gl, vs, fs) {
  const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => i + 1 + ': ' + l).join('\n')); return s; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const name = info.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Tu navegador no soporta WebGL2.');
    this.gl = gl;
    this.main = compile(gl, VS, FS); this.sky = compile(gl, SKY_VS, SKY_FS); this.depth = compile(gl, DEPTH_VS, DEPTH_FS);
    this.tex = buildTextureArray(gl); this.texC = buildCharTextures(gl);
    this.grade = { sat: 1, contrast: 1, bright: 0, tint: [1, 1, 1], blur: 0 };
    this.skyVao = gl.createVertexArray();
    this.queue = []; this.vmQueue = []; this.static = [];
    this.view = m4.create(); this.proj = m4.create(); this.vp = m4.create(); this.lightVP = m4.create(); this.invVP = m4.create();
    this.identity = m4.create();
    this.settings = { shadowSize: 2048, renderScale: 1, drawDistance: 260, shadows: true };
    this.env = null; this.lights = [];
    this.stats = { draws: 0 };
    this.setShadowSize(2048);
    this.resize();
  }
  setShadowSize(n) {
    const gl = this.gl; this.settings.shadowSize = n;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFb); }
    this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.shadowFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.settings.renderScale;
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr)), h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  createMesh(builder, dynamic = false) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.v), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const big = builder.vertexCount > 65535;
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, big ? new Uint32Array(builder.i) : new Uint16Array(builder.i), gl.STATIC_DRAW);
    const F = 4, S = STRIDE * F;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 3 * F);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S, 6 * F);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, S, 10 * F);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, S, 12 * F);
    gl.bindVertexArray(null);
    const c = [(builder.min[0] + builder.max[0]) / 2, (builder.min[1] + builder.max[1]) / 2, (builder.min[2] + builder.max[2]) / 2];
    const r = Math.hypot(builder.max[0] - c[0], builder.max[1] - c[1], builder.max[2] - c[2]);
    return { vao, count: builder.i.length, type: big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, center: c, radius: r };
  }
  addStatic(mesh, castShadow = true) { this.static.push({ mesh, castShadow }); }
  draw(mesh, model, tint = [1, 1, 1], emissive = 0, castShadow = true, layer = -1) { this.queue.push({ mesh, model, tint, emissive, castShadow, layer }); }
  drawViewmodel(mesh, model, tint = [1, 1, 1], layer = -1) { this.vmQueue.push({ mesh, model, tint, layer }); }

  // cam: {pos, yaw, pitch, fov} | env: ver world/time.js
  render(cam, env, lights, focus) {
    const gl = this.gl; this.resize();
    const W = this.canvas.width, H = this.canvas.height, aspect = W / H;
    const far = this.settings.drawDistance + 60;
    m4.perspective(this.proj, cam.fov, aspect, 0.08, far);
    if (cam.matrix) this.view.set(cam.matrix);
    else {
      const d = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)];
      const rl = cam.roll || 0, up = [Math.cos(cam.yaw) * Math.sin(rl), Math.cos(rl), Math.sin(cam.yaw) * Math.sin(rl)];
      m4.lookAt(this.view, cam.pos, [cam.pos[0] + d[0], cam.pos[1] + d[1], cam.pos[2] + d[2]], up);
    }
    m4.mul(this.vp, this.proj, this.view); m4.invert(this.invVP, this.vp);
    const camPos = cam.pos;
    // matriz de luz del sol, centrada en el foco y ajustada al texel para evitar parpadeo
    const ext = 70, sd = env.sunDir, fc = focus || camPos;
    const lv = m4.create(); m4.lookAt(lv, [fc[0] + sd[0] * 150, fc[1] + sd[1] * 150, fc[2] + sd[2] * 150], fc, Math.abs(sd[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]);
    const texel = (ext * 2) / this.settings.shadowSize;
    lv[12] = Math.round(lv[12] / texel) * texel; lv[13] = Math.round(lv[13] / texel) * texel;
    const lp = m4.create(); m4.ortho(lp, -ext, ext, -ext, ext, 1, 400); m4.mul(this.lightVP, lp, lv);
    const shadowsOn = this.settings.shadows && env.sunDir[1] > 0.02;
    const planes = frustumPlanes(this.vp);
    const maxD2 = (this.settings.drawDistance + 40) ** 2;
    const visible = (m, model) => {
      const c = model ? m4.transformPoint(model, m.center) : m.center;
      const dx = c[0] - camPos[0], dz = c[2] - camPos[2];
      if (dx * dx + dz * dz > maxD2 + m.radius * m.radius * 2) return false;
      return sphereInFrustum(planes, c, m.radius);
    };
    let draws = 0;
    // 1) sombras
    if (shadowsOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFb); gl.viewport(0, 0, this.settings.shadowSize, this.settings.shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      const p = this.depth; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uLightVP, false, this.lightVP);
      const near2 = (ext * 1.6) ** 2;
      const drawD = (m, model) => { gl.uniformMatrix4fv(p.u.uModel, false, model || this.identity); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.type, 0); draws++; };
      for (const s of this.static) { if (!s.castShadow) continue; const c = s.mesh.center; if ((c[0] - fc[0]) ** 2 + (c[2] - fc[2]) ** 2 > near2 + s.mesh.radius ** 2) continue; drawD(s.mesh); }
      for (const q of this.queue) { if (!q.castShadow) continue; const c = q.model; if ((c[12] - fc[0]) ** 2 + (c[14] - fc[2]) ** 2 > ext * ext) continue; drawD(q.mesh, q.model); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    // 2) cielo
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    const s = this.sky; gl.useProgram(s.p);
    gl.uniformMatrix4fv(s.u.uInvVP, false, this.invVP);
    gl.uniform3fv(s.u.uSunDir, env.sunDir); gl.uniform3fv(s.u.uSunCol, env.sunCol); gl.uniform3fv(s.u.uZenith, env.zenith);
    gl.uniform3fv(s.u.uHorizon, env.horizon); gl.uniform3fv(s.u.uFogCol, env.fogCol); gl.uniform1f(s.u.uNight, env.night);
    gl.uniform1f(s.u.uExposure, env.exposure); gl.uniform1f(s.u.uTime, env.time); gl.uniform2f(s.u.uRes, W, H); this.setGrade(s);
    gl.bindVertexArray(this.skyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    // 3) escena
    const p = this.main; gl.useProgram(p.p);
    this.setMainUniforms(p, env, lights, camPos, W, H, shadowsOn);
    gl.uniformMatrix4fv(p.u.uVP, false, this.vp);
    let curLayer = -2;
    const drawM = (m, model, tint, em, layer = -1) => {
      if (layer !== curLayer) { gl.uniform1f(p.u.uLayer, layer); curLayer = layer; }
      gl.uniformMatrix4fv(p.u.uModel, false, model || this.identity); gl.uniform3fv(p.u.uTint, tint || [1, 1, 1]); gl.uniform1f(p.u.uEmissive, em || 0);
      gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.type, 0); draws++;
    };
    gl.disable(gl.CULL_FACE); // muchas piezas son planos de doble cara (carteles, toldos)
    for (const st of this.static) if (visible(st.mesh)) drawM(st.mesh);
    for (const q of this.queue) if (q.castShadow !== 'only' && visible(q.mesh, q.model)) drawM(q.mesh, q.model, q.tint, q.emissive, q.layer);
    // 4) brazos en primera persona (proyección propia para que no atraviesen paredes)
    if (this.vmQueue.length) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const vp2 = m4.create(), pr2 = m4.create(); m4.perspective(pr2, 1.15, aspect, 0.02, 10); m4.mul(vp2, pr2, this.view);
      gl.uniformMatrix4fv(p.u.uVP, false, vp2); gl.uniform1f(p.u.uFogDen, 0);
      for (const q of this.vmQueue) drawM(q.mesh, q.model, q.tint, 0, q.layer);
    }
    this.queue.length = 0; this.vmQueue.length = 0; this.stats.draws = draws;
  }
  setMainUniforms(p, env, lights, camPos, W, H, shadowsOn) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tex); gl.uniform1i(p.u.uTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(p.u.uShadow, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.texC); gl.uniform1i(p.u.uTexC, 2); gl.uniform1f(p.u.uLayer, -1); this.setGrade(p);
    gl.uniformMatrix4fv(p.u.uLightVP, false, this.lightVP);
    gl.uniform3fv(p.u.uSunDir, env.sunDir); gl.uniform3fv(p.u.uSunCol, env.sunCol); gl.uniform3fv(p.u.uSkyCol, env.skyCol);
    gl.uniform3fv(p.u.uGroundCol, env.groundCol); gl.uniform3fv(p.u.uFogCol, env.fogCol); gl.uniform3fv(p.u.uHorizon, env.horizon);
    gl.uniform3fv(p.u.uCam, camPos); gl.uniform1f(p.u.uFogDen, env.fogDen * (260 / this.settings.drawDistance) * (this.fogMul ?? 1));
    gl.uniform1f(p.u.uNight, env.night); gl.uniform1f(p.u.uShadowOn, shadowsOn ? 1 : 0); gl.uniform1f(p.u.uExposure, env.exposure);
    gl.uniform1f(p.u.uShadowTexel, 1 / this.settings.shadowSize); gl.uniform1f(p.u.uWet, env.wet || 0); gl.uniform2f(p.u.uRes, W, H);
    const pos = new Float32Array(MAX_LIGHTS * 4), col = new Float32Array(MAX_LIGHTS * 3);
    const n = Math.min(MAX_LIGHTS, lights.length);
    for (let i = 0; i < n; i++) { const l = lights[i]; pos.set([l.pos[0], l.pos[1], l.pos[2], l.radius], i * 4); col.set(l.color, i * 3); }
    gl.uniform4fv(p.u.uLights, pos); gl.uniform3fv(p.u.uLightCols, col); gl.uniform1i(p.u.uNumLights, n);
  }
  setGrade(p) { const g = this.grade, gl = this.gl; gl.uniform4f(p.u.uGradeC, g.sat, g.contrast, g.bright, 0); gl.uniform3fv(p.u.uTintC, g.tint); }
  project(p) { // mundo → pantalla (para etiquetas)
    const q = m4.transformPoint(this.vp, p);
    const v = this.vp; const w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
    return { x: (q[0] * 0.5 + 0.5) * this.canvas.clientWidth, y: (0.5 - q[1] * 0.5) * this.canvas.clientHeight, visible: w > 0 && Math.abs(q[0]) < 1.1 && Math.abs(q[1]) < 1.1 };
  }
  thumbnail(w = 240, h = 135) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.canvas, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.7);
  }
}
