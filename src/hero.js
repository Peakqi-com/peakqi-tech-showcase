// 00 Hero：從奇鋒 Logo PNG 的 alpha 取樣，生成會聚合、會閃避滑鼠的粒子；捲動時粒子化成墨點往下滲，接上 00→01 的墨跡轉場
import { BufferAttribute, BufferGeometry, Clock, Group, MathUtils, PerspectiveCamera, Points, PointsMaterial, Scene, ShaderMaterial, Vector2, WebGLRenderer } from 'three';

const vert = /* glsl */`
uniform float uTime, uProgress, uScatter, uDrip, uFall, uSize, uPR;
uniform vec2 uMouse;
attribute vec3 aTarget, aRandom;
attribute float aSeed;
varying float vSeed, vAlpha, vDrip;
void main(){
  float p = clamp((uProgress - aSeed * .45) / .55, 0., 1.);
  p = 1. - pow(1. - p, 3.);
  vec3 pos = mix(aRandom, aTarget, p);
  pos.x += sin(uTime * .8 + aSeed * 40.) * .012;
  pos.y += cos(uTime * .7 + aSeed * 30.) * .012;
  pos.z += sin(uTime * .6 + aTarget.x * 2.) * .05;
  vec2 dir = pos.xy - uMouse;
  float f = smoothstep(.9, 0., length(dir)) * p;
  pos.xy += normalize(dir + 1e-4) * f * .55;
  pos.z += f * .9;
  pos += aRandom * uScatter * (.25 + aSeed);
  // 墨點下滲：每顆粒子依 seed 錯開起跑，越晚越快（重力感），微微左右擺
  float d = clamp(uDrip * (.7 + aSeed * .9) - aSeed * .3, 0., 1.6);
  pos.y -= uFall * d * d;
  pos.x += sin(aSeed * 91.) * d * .05;
  vDrip = d;
  vec4 mv = modelViewMatrix * vec4(pos, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPR * (.55 + aSeed) * (10. / -mv.z) * (1. + d * 1.3);
  vSeed = aSeed;
  vAlpha = clamp(1. - uScatter * .7, 0., 1.) * (1. - smoothstep(1.15, 1.6, d));
}`;
const frag = /* glsl */`
varying float vSeed, vAlpha, vDrip;
void main(){
  float r = length(gl_PointCoord - .5);
  if (r > .5) discard;
  float a = smoothstep(.5, .05, r);
  vec3 col = vSeed > .94 ? vec3(.949, .937, .91) : vec3(1., .42, .172);
  col = mix(col, vec3(.949, .937, .91), smoothstep(.2, .8, vDrip)); // 滲到下一章的象牙白
  gl_FragColor = vec4(col, a * vAlpha);
}`;

function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

export async function initHero(canvas, { mobile }) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' }); }
  catch { document.documentElement.classList.add('no-webgl'); return null; }
  const pr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pr);
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, .1, 100);
  camera.position.z = 10;
  const group = new Group();
  scene.add(group);

  // 取樣 Logo
  const img = await loadImage('/img/logo.png');
  const S = 300, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, S, S);
  const data = cx.getImageData(0, 0, S, S).data;
  const pts = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (data[(y * S + x) * 4 + 3] > 140) pts.push(x, y);
  const N = Math.min(mobile ? 5000 : 10000, pts.length / 2);
  const target = new Float32Array(N * 3), rand = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const k = Math.floor(Math.random() * pts.length / 2) * 2;
    target[i * 3] = (pts[k] + Math.random() - S / 2) / S;
    target[i * 3 + 1] = -(pts[k + 1] + Math.random() - S / 2 - 18) / S; // 視覺置中修正
    target[i * 3 + 2] = (Math.random() - .5) * .04;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), r = 4 + Math.random() * 9;
    rand[i * 3] = r * Math.sin(ph) * Math.cos(th);
    rand[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
    rand[i * 3 + 2] = r * Math.cos(ph) - 2;
    seed[i] = Math.random();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(target, 3));
  geo.setAttribute('aTarget', new BufferAttribute(target, 3));
  geo.setAttribute('aRandom', new BufferAttribute(rand, 3));
  geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 }, uProgress: { value: 0 }, uScatter: { value: 0 }, uDrip: { value: 0 }, uFall: { value: 4 },
    uSize: { value: mobile ? 2.4 : 2.6 }, uPR: { value: pr }, uMouse: { value: new Vector2(99, 99) },
  };
  const mat = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, transparent: true, depthWrite: false });
  const logo = new Points(geo, mat);
  logo.frustumCulled = false;
  group.add(logo);

  // 背景微塵
  const DN = mobile ? 400 : 900, dust = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dust[i * 3] = (Math.random() - .5) * 24; dust[i * 3 + 1] = (Math.random() - .5) * 14; dust[i * 3 + 2] = (Math.random() - .5) * 10 - 3; }
  const dg = new BufferGeometry();
  dg.setAttribute('position', new BufferAttribute(dust, 3));
  const dustPts = new Points(dg, new PointsMaterial({ color: 0xF2EFE8, size: .025, transparent: true, opacity: .35, depthWrite: false }));
  scene.add(dustPts);

  let visW = 1, visH = 1;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    visH = 2 * camera.position.z * Math.tan(MathUtils.degToRad(17.5));
    visW = visH * camera.aspect;
    // canvas 往下延伸到墨跡轉場區，Logo 仍以 Hero 本身的高度置中
    const narrow = w < 768, hh = visH * Math.min(1, canvas.parentElement.clientHeight / h);
    const size = Math.min(hh * (narrow ? .36 : .74), visW * (narrow ? .66 : .44));
    logo.scale.setScalar(size);
    group.position.set(narrow ? 0 : visW * .2, visH / 2 - hh / 2 + (narrow ? hh * .27 : 0), 0);
    uniforms.uFall.value = visH * .9 / size;
  }
  resize();
  addEventListener('resize', resize);

  const mouse = { x: 99, y: 99, tx: 99, ty: 99, nx: 0, ny: 0 };
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    mouse.nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    mouse.tx = (mouse.nx * visW / 2 - group.position.x) / logo.scale.x;
    mouse.ty = (mouse.ny * visH / 2 - group.position.y) / logo.scale.x;
  });

  let visible = true, raf = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }).observe(canvas);
  const clock = new Clock();
  function loop() {
    if (!visible) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
    const t = clock.getElapsedTime();
    uniforms.uTime.value = t;
    mouse.x += (mouse.tx - mouse.x) * .08; mouse.y += (mouse.ty - mouse.y) * .08;
    uniforms.uMouse.value.set(mouse.x, mouse.y);
    group.rotation.y += (mouse.nx * .22 - group.rotation.y) * .04;
    group.rotation.x += (-mouse.ny * .12 - group.rotation.x) * .04;
    dustPts.rotation.y = t * .015;
    renderer.render(scene, camera);
  }
  loop();
  return uniforms;
}
