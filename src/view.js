import { MATERIALS } from './materials.js';
// Render 3D: cena, câmara fixa em diagonal, pós-processamento, animação e partículas. Só lê a simulação.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CNC_OPTS, SCENE } from './data.js';
import { BELT_V } from './game.js';
import { buildStation, itemMesh, pillar, gateMesh, robot } from './models.js';
import { makeChar, animChar, PCOL } from './chars.js';
import { buildScenery, tickScenery, strike } from './scenery.js';
import { box, bake, fx, mat, grp, cyl } from './kit.js';

const is = i => i ? `${i.uid}:${i.steps ? i.steps.length : ''}:${i.holesDone ? i.holesDone.length : ''}:${i.chip ? 1 : 0}${i.grave ? 1 : 0}:${i.mat ? i.mat.name : ''}` : '-';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const NP = 700;
// tipo: [cor, tamanho, gravidade, vida, velocidade, forma (0 suave, 1 quadrado, 2 estrela), brilho]
const PART = {
  splash: ['#d8f3ff', .16, 7, .8, 3.2, 0, 1.3], water: ['#a9dcff', .075, 7, .5, 1.8, 0, 1], dust: ['#d9cdb8', .2, -.4, .7, .9, 0, .75], spark: ['#ffc04a', .05, 6, .45, 3.4, 0, 6], coin: ['#ffcf3a', .13, -.6, 1.1, 1.1, 2, 2.4],
  break: ['#f4f1ea', .1, 9, .8, 3.8, 1, 1], shine: ['#ffffff', .09, 0, .5, .8, 2, 3], smoke: ['#5b5862', .34, -1.3, 1.1, .5, 0, .8], star: ['#ffe25a', .13, 1.5, .8, 2.2, 2, 2.2], confetti: ['', .085, 3, 1.7, 3, 1, 1.4],
};
const CONF = ['#ff5d73', '#ffd23c', '#36d1c4', '#5b8cff', '#a66bff', '#7ddf64'];

const GRADE = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, sat: { value: 1.12 }, tilt: { value: 1 }, dark: { value: 0 }, warm: { value: 0 }, froz: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform vec2 px;uniform float sat,tilt,dark,warm,froz;
    void main(){
      float b=tilt*smoothstep(.30,.56,abs(v.y-.47));vec3 c=texture2D(tDiffuse,v).rgb;
      if(b>.01){float w=1.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=sqrt(float(i)+.5)*1.25*b;c+=texture2D(tDiffuse,v+vec2(cos(a),sin(a))*r*px).rgb;w+=1.;}c/=w;}
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,mix(sat,.35,froz));c=mix(c,c*c*(3.-2.*c),.22);
      c*=mix(vec3(1.),vec3(1.05,1.,.93),.5+warm*.5);c=mix(c,c*vec3(.72,.82,1.12),dark*.5);c*=1.-froz*.25;
      vec2 q=v-.5;c*=1.-dot(q,q)*.62;gl_FragColor=vec4(c,1.);}`,
};

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.cam = new THREE.PerspectiveCamera(32, 1, 1, 130);
    // reflexos de estúdio, atenuados para não lavarem as cores
    const room = new RoomEnvironment(r); room.traverse(o => { if (o.isLight) o.intensity *= .3; else if (o.material && o.material.isMeshBasicMaterial) o.material.color.multiplyScalar(.42); });
    this.env = new THREE.PMREMGenerator(r).fromScene(room, .04).texture;
    this.ray = new THREE.Raycaster(); this.tm = 0; this.v = new THREE.Vector3(); this.scene = new THREE.Scene();
    this.quality = 2; this.auto = true; this.slow = 0; this.frames = 0; this.dark = 0; this.intro = 0; this.zoom = 0; this.talks = new Map(); this.shk = 0; this.froz = 0; this.warm = 0;
    this.items = new Map();
  }

  // 2 alta: tudo · 1 média: sem oclusão ambiental · 0 baixa: sem pós-processamento
  setQuality(q, auto = false) {
    this.auto = auto; this.quality = q; this.slow = 0; const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio, q === 2 ? 1.5 : q === 1 ? 1.25 : 1)); this.r.setSize(w, h, false);
    if (this.comp) { this.comp.passes.forEach(p => p.dispose && p !== this.gtao && p.dispose()); this.comp.dispose(); this.comp = null; }
    if (q > 0) {
      const pr = this.r.getPixelRatio(), c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 }));
      c.addPass(this.rp = new RenderPass(this.scene, this.cam)); this.gtao = null;
      if (q === 2) {
        const g = this.gtao = new GTAOPass(this.scene, this.cam, w, h); g.blendIntensity = .85;
        g.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
        // os efeitos transparentes não podem gerar sombra de contacto
        g.overrideVisibility = function () { this.scene.traverse(o => { this._visibilityCache.set(o, o.visible); if (o.isPoints || o.isLine || o.userData.fx) o.visible = false; }); };
        const ss = g.setSize.bind(g); g.setSize = (a, b) => ss(Math.ceil(a / 2), Math.ceil(b / 2)); c.addPass(g);
      }
      c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .28, .5, 1.05)); c.addPass(new OutputPass()); c.addPass(this.grade = new ShaderPass(GRADE)); this.grade.uniforms.tilt.value = q === 2 ? 1 : 0;
      c.setPixelRatio(pr); c.setSize(w, h); this.grade.uniforms.px.value.set(1.6 / w, 1.6 / h);
    }
    if (this.sn) { this.sn.sun.shadow.mapSize.setScalar(q ? 2048 : 1024); if (this.sn.sun.shadow.map) { this.sn.sun.shadow.map.dispose(); this.sn.sun.shadow.map = null; } }
  }

  build(game) { this.game = game; this.foc = null;
    if (this.sn) { const seen = new Set(); this.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } }); if (this.sn.sun.shadow.map) this.sn.sun.shadow.map.dispose(); }
    const W = this.W = game.W, H = this.H = game.H, sc = this.scene = new THREE.Scene(); this.items.clear(); this.talks.clear(); this.dark = 0; this.cover = null;
    sc.environment = this.env; this.sn = buildScenery(sc, game); this.floor = this.sn.floor; this.r.toneMappingExposure = this.sn.th.exp;
    // r160 não tem environmentIntensity: a força do reflexo define-se por material
    const pil = new THREE.Group(); for (const p of game.pillars) { const m = pillar(p.x, p.y); m.position.set(p.x - W / 2 + .5, 0, p.y - H / 2 + .5); pil.add(m); } sc.add(bake(pil, { rim: 'st' }));

    // esteiras
    if (game.belts.length) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#2d3139'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#383d47'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 32, 128, 3);
      g.strokeStyle = '#f2bc2b'; g.lineWidth = 11; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); g.moveTo(40, 76); g.lineTo(64, 50); g.lineTo(88, 76); g.stroke();
      const t = this.beltTex = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, .86).rotateX(-Math.PI / 2).rotateY(0), new THREE.MeshStandardMaterial({ map: t, roughness: .75 }), game.belts.length), o = new THREE.Object3D(), rails = new THREE.Group();
      im.geometry = new THREE.PlaneGeometry(.86, 1).rotateX(-Math.PI / 2);
      this.beltM = []; this.beltIm = im; this.beltDir = 1;
      game.belts.forEach((b, i) => {
        const x = b.x - W / 2 + .5, z = b.y - H / 2 + .5; o.position.set(x, .045, z); o.rotation.y = Math.atan2(-b.d[0], -b.d[1]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); o.rotation.y += Math.PI; o.updateMatrix(); (this.beltM[1] ||= [])[i] = o.matrix.clone(); im.getMatrixAt(i, o.matrix); (this.beltM[0] ||= [])[i] = o.matrix.clone();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = game.belt[b.y + dy] && game.belt[b.y + dy][b.x + dx]; if (n || (dx === b.d[0] && dy === b.d[1])) continue; rails.add(box(dx ? .08 : 1, .07, dx ? 1 : .08, '#8c96a3', x + dx * .47, .035, z + dy * .47, { r: .35, m: .6, rad: .015 })); }
        rails.add(box(.98, .03, .98, '#23262d', x, .015, z, { rad: 0 }));
      });
      im.receiveShadow = true; im.frustumCulled = false; sc.add(im, bake(rails));
    } else this.beltTex = null;

    this.gates = game.gates.map(q => { const m = gateMesh(q.g === 0); m.position.set(q.x - W / 2 + .5, 0, q.y - H / 2 + .5); const side = (x, y) => y < 0 || y >= H || x < 0 || x >= W || (game.solid[y][x]); m.rotation.y = side(q.x, q.y - 1) || side(q.x, q.y + 1) ? Math.PI / 2 : 0; sc.add(m); return m; });
    this.agv = game.agv ? robot() : null; if (this.agv) sc.add(this.agv);

    this.stG = game.stations.map(s => {
      const m = buildStation(s); m.position.set(s.cx - W / 2, 0, s.cy - H / 2); if (s.type === 'truck' && game.layout.flip) m.scale.x = 1;
      m.userData.sid = s.id; m.userData.sig = null; sc.add(m); return m;
    });
    this.cables = game.stations.map(() => { const m = fx(new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 9, 6), mat('#2a2d34'))); m.visible = false; sc.add(m); return m; });

    this.chars = []; this.rings = [];
    game.players.forEach((p, i) => {
      const ch = makeChar('op', PCOL[i], game.looks[i] ?? i); ch.userData.csig = null; ch.scale.setScalar(1.27); sc.add(ch); this.chars.push(ch);
      const ring = fx(new THREE.Mesh(new THREE.RingGeometry(.38, .47, 40), new THREE.MeshBasicMaterial({ color: PCOL[i], transparent: true, opacity: .95, depthTest: false, depthWrite: false })));
      ring.rotation.x = -Math.PI / 2; ring.renderOrder = 10; const tip = fx(new THREE.Mesh(new THREE.CircleGeometry(.11, 3), ring.material)); tip.position.x = .59; ring.add(tip); tip.renderOrder = 10; sc.add(ring); this.rings.push(ring);
    });
    this.patroa = makeChar('patroa'); this.patroa.scale.setScalar(1.36); this.patroa.visible = false; sc.add(this.patroa);

    // moldura da estação em mira e marca do alvo do lançamento
    const hm = this.hlM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { s: { value: new THREE.Vector2(1, 1) }, t: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform vec2 s;uniform float t;void main(){vec2 p=abs(v-.5)*s,h=s*.5-.16;float d=length(max(p-h,0.))-.13;float e=smoothstep(.035,.0,abs(d+.03));float g=smoothstep(.15,-.25,d)*.22*(1.+.3*sin(t*6.));vec2 c=step(h*.35,p);float k=mix(.35,1.,max(c.x*c.y,.0));gl_FragColor=vec4(vec3(1.,.87,.25)*1.6,max(e*k,g)*step(d,.05));}' });
    this.hl = fx(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hm)); this.hl.rotation.x = -Math.PI / 2; this.hl.position.y = .02; this.hl.visible = false; sc.add(this.hl);
    this.aim = fx(new THREE.Mesh(new THREE.ConeGeometry(.15, .26, 4), new THREE.MeshBasicMaterial({ color: '#ffe14a' }))); this.aim.rotation.x = Math.PI; this.aim.visible = false; sc.add(this.aim);
    this.pud = [0, 1, 2, 3, 4].map(() => { const m = fx(new THREE.Mesh(new THREE.CircleGeometry(.5, 28), new THREE.MeshStandardMaterial({ color: '#4fb7ee', transparent: true, opacity: .6, roughness: .03, metalness: .25, envMapIntensity: 1.8, depthWrite: false }))); m.rotation.x = -Math.PI / 2; m.position.y = .015; m.visible = false; sc.add(m); return m; });
    this.loose = new THREE.Group(); sc.add(this.loose);

    // partículas num só desenho
    const pg = new THREE.BufferGeometry(); this.pa = { pos: new Float32Array(NP * 3), col: new Float32Array(NP * 4), dat: new Float32Array(NP * 2) };
    pg.setAttribute('position', new THREE.BufferAttribute(this.pa.pos, 3)); pg.setAttribute('col', new THREE.BufferAttribute(this.pa.col, 4)); pg.setAttribute('dat', new THREE.BufferAttribute(this.pa.dat, 2));
    this.pM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: innerHeight } }, vertexShader: 'attribute vec4 col;attribute vec2 dat;varying vec4 c;varying float s;uniform float h;void main(){c=col;s=dat.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=dat.x*h*1.74/-p.z;}',
      fragmentShader: 'varying vec4 c;varying float s;void main(){vec2 p=gl_PointCoord-.5;float r=length(p),a;if(s<.5)a=smoothstep(.5,.12,r);else if(s<1.5)a=step(max(abs(p.x),abs(p.y)*1.5),.45);else{float k=abs(p.x)*abs(p.y);a=smoothstep(.022,.004,k)*smoothstep(.5,.3,r);}if(a<.02)discard;gl_FragColor=vec4(c.rgb,c.a*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    this.pts = new THREE.Points(pg, this.pM); this.pts.frustumCulled = false; this.pts.renderOrder = 8; sc.add(this.pts);
    this.parts = Array.from({ length: NP }, () => ({ life: 0 })); this.pi = 0;
    if (this.rp) { this.rp.scene = sc; if (this.gtao) this.gtao.scene = sc; } else if (!this.comp) this.setQuality(this.quality, this.auto);
    this.fit();
  }

  // Capa do menu: a equipa em primeiro plano, à porta da fábrica a trabalhar.
  setCover(looks) {
    for (const c of this.sn.crowd) c.visible = false;
    this.cam.clearViewOffset();
    const g = new THREE.Group(), z = this.H / 2 + 2.7, H = []; this.cover = { g, H, t: 0, z, cheer: 0, gag: 7, pop: 0 };
    const add = (kind, x, dz, s, look, col, st, hold) => { const c = makeChar(kind, col, look); c.position.set(x, 0, z + dz); c.scale.setScalar(s); c.rotation.y = -x * .11; g.add(c); if (c.userData.spot) c.userData.spot.intensity = 0; H.push({ c, st, x, s, d: H.length * .11, y: 0 }); if (hold) { const m = itemMesh(hold); m.scale.setScalar(.95); c.userData.hold.position.set(0, 1.36, .06); c.userData.hold.add(m); } return c; };
    const mat = MATERIALS.find(m => m.cat === 'marble' && /verde|green/i.test(m.name)) || MATERIALS.find(m => /marm/i.test(m.brand)) || MATERIALS[0];
    add('op', 1.0, .55, 1.62, 0, PCOL[0], { thumb: 1, happy: 1 });
    add('op', 2.25, .05, 1.4, looks[1] || looks[0] || 1, PCOL[1], { carry: 'slab', happy: 1 }, { kind: 'slab', mat, brand: mat.brand, thick: 2 });
    add('resm', -.3, .25, 1.45, 0, '', { wait: 1, angry: 1 }); add('giro', 3.12, .05, 1.42, 0, '', { thumb: 1, happy: 1 }); add('patroa', .42, -.75, 1.5, 0, '', { wait: 1 });
    const k = new THREE.PointLight('#ffe2b0', 8, 9, 1.6); k.position.set(.2, 2.9, z + 3); const b = new THREE.PointLight('#5fb4ff', 30, 8, 1.6); b.position.set(3.8, 2.2, z - 2); g.add(k, b); this.scene.add(g);
  }
  // salto coletivo com confete (abertura, troca de opção)
  coverCheer(t = 1.1, big = false) { const c = this.cover; if (!c) return; c.cheer = t; if (big) { c.pop = 1; this.shake(.7); for (const h of c.H) { this.emit('confetti', h.x + this.W / 2, c.z + this.H / 2 + .3, 1.6, 34); this.emit('star', h.x + this.W / 2, c.z + this.H / 2, 1, 6); } } }
  syncCover(dt) {
    const c = this.cover, B = 124 / 60 * Math.PI; c.t += dt; c.cheer = Math.max(0, c.cheer - dt); c.pop = Math.max(0, c.pop - dt * 1.2); c.gag -= dt;
    // cena cómica: quem leva a chapa escorrega, ela parte-se, e os colegas reagem
    const sl = c.H[1], slip = c.gag < 0 && c.gag > -2.4, back = c.gag < -2.4;
    if (slip && !c.fell) { c.fell = true; sl.c.userData.hold.visible = false; this.emit('break', sl.x + this.W / 2, c.z + this.H / 2, 1.7, 30); this.shake(.35); this.onGag && this.onGag(); }
    if (back) { c.fell = false; c.gag = 8 + Math.random() * 5; sl.c.userData.hold.visible = true; c.cheer = .9; }
    c.H.forEach((h, i) => {
      const st = { v: 0, toss: 0, stun: 0, sad: 0, cheer: i === 1 && !slip ? 0 : c.cheer, ...h.st };
      if (c.cheer > 0) st.wait = st.thumb = 0;
      if (slip) { if (i === 1) { st.stun = 1; st.carry = null; } else if (i === 2) { st.wait = 1; st.angry = 1; } else { st.thumb = 0; st.wait = 0; st.happy = 0; st.sad = i === 0 ? 1 : 0; st.run = i === 3; } }
      animChar(h.c, st, dt); const beat = Math.abs(Math.sin(c.t * B / 2 + i * .5)); h.c.position.y = slip ? 0 : beat * .035 + Math.max(0, Math.sin((1 - c.pop) * Math.PI)) * (c.pop > 0 ? .75 : 0) * (1 - h.d); h.c.rotation.z = Math.sin(c.t * B / 2 + i) * .025 * (slip ? 0 : 1);
    });
  }

  fit() {
    const w = innerWidth, h = innerHeight, cam = this.cam, v = this.v;
    this.r.setSize(w, h, false); if (this.comp) { this.comp.setSize(w, h); this.grade.uniforms.px.value.set(1.6 / w, 1.6 / h); }
    if (this.pM) this.pM.uniforms.h.value = h * this.r.getPixelRatio();
    // no telemóvel a fábrica encosta à esquerda e encolhe um pouco: os botões do polegar direito ficam fora dela
    const thumb = !this.cover && w > h && document.body.dataset.device === 'touch', kx = thumb ? .82 : .975, low = thumb ? 2 * 58 / h - 1 : -.89;   // em baixo fica a barra de ajustes
    cam.clearViewOffset(); cam.aspect = w / h; cam.updateProjectionMatrix();
    const el = 52 * Math.PI / 180, dir = this.dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el)), X = this.W / 2 + .2, Z = this.H / 2, pts = [];
    for (const x of [-X, X]) for (const z of [-Z, Z]) for (const y of [0, 1.7]) pts.push(new THREE.Vector3(x, y, z));
    // centra verticalmente entre os tickets e a barra de ajuda
    let best = 1e9; this.tgt = new THREE.Vector3();
    for (let tz = -2; tz <= 1.2; tz += .2) for (let d = 8; d < 90; d *= 1.015) {
      cam.position.set(0, 0, tz).addScaledVector(dir, d); cam.lookAt(0, 0, tz); cam.updateMatrixWorld();
      if (pts.every(p => { v.copy(p).project(cam); return Math.abs(v.x) < kx && v.y < (thumb ? .6 : .57) && v.y > low; })) { if (d < best) { best = d; this.tgt.set(0, 0, tz); } break; }
    }
    this.dist = best; this.camBase = this.tgt.clone().addScaledVector(dir, best); cam.position.copy(this.camBase); cam.lookAt(this.tgt); cam.updateMatrixWorld();
    if (thumb) cam.setViewOffset(w, h, w * .075, 0, w, h);
  }

  bolt() { strike(this.sn); }
  doorFx(k, n) { const d = this.game.door; if (this.sn.door) this.emit(k, d.x + .5, d.y + 1, k === 'star' ? 1.1 : .5, n); }
  shake(t = .3) { this.shk = Math.max(this.shk, t); }
  // roda do rato: aproxima ou afasta um pouco; devolve o valor para ficar guardado
  wheel(dy) { return this.zt = clamp((this.zt || 1) * Math.exp(clamp(dy, -120, 120) * .0006), .7, 1.15); }
  punch(k = 1) { this.zoom = k; }
  talk(a) { this.talks.set(a, 1.1); }
  project(tx, ty, h = 0) {
    const v = this.v.set(tx - this.W / 2, h, ty - this.H / 2).project(this.cam);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }
  pick(cx, cy) {
    this.ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1), this.cam);
    const hit = this.ray.intersectObjects(this.stG, true)[0];
    if (hit) { let o = hit.object; while (o && o.userData.sid === undefined) o = o.parent; if (o) return { station: o.userData.sid }; }
    const f = this.ray.intersectObject(this.floor)[0];
    return f ? { x: f.point.x + this.W / 2, y: f.point.z + this.H / 2 } : null;
  }

  emit(kind, tx, ty, h = .6, n = 8) {
    if (!this.parts) return;
    const K = PART[kind] || PART.dust, c = new THREE.Color();
    for (; n > 0; n--) {
      const i = this.pi = (this.pi + 1) % NP, p = this.parts[i], a = Math.random() * 6.283, s = K[4] * (.3 + Math.random() * .7);
      p.life = p.max = K[3] * (.6 + Math.random() * .6); p.g = K[2]; p.vx = Math.cos(a) * s; p.vz = Math.sin(a) * s * .8; p.vy = kind === 'dust' ? .3 + Math.random() * .5 : kind === 'smoke' ? .8 : 1 + Math.random() * K[4] * .9; p.size = K[1] * (.6 + Math.random() * .8); p.k = kind;
      this.pa.pos.set([tx - this.W / 2 + (Math.random() - .5) * .3, h, ty - this.H / 2 + (Math.random() - .5) * .3], i * 3);
      c.set(kind === 'confetti' ? CONF[i % 6] : K[0]); this.pa.col.set([c.r * K[6], c.g * K[6], c.b * K[6], 1], i * 4); this.pa.dat[i * 2 + 1] = K[5];
    }
  }

  sync(game, dt, rdt = dt) {
    const tm = this.tm += dt, W = this.W, H = this.H, X = x => x - W / 2, Z = y => y - H / 2;
    for (const [a, l] of this.talks) l - dt <= 0 ? this.talks.delete(a) : this.talks.set(a, l - dt);
    this.dark += ((game.power ? 0 : 1) - this.dark) * Math.min(1, rdt * 5); this.froz += ((game.frozen ? 1 : 0) - this.froz) * Math.min(1, rdt * 5); this.warm += ((game.rush > 0 ? 1 : 0) - this.warm) * Math.min(1, rdt * 3);
    tickScenery(this.sn, rdt, this.dark, game.shiftIn > 0 ? 1 : 0, game.wx);
    game.players.forEach((p, i) => {
      const ch = this.chars[i], u = ch.userData, v = Math.hypot(p.vx, p.vy) / 4.3;
      ch.position.set(X(p.x), 0, Z(p.y)); ch.rotation.y = Math.PI / 2 - p.ang; if (game.belt[Math.floor(p.y)] && game.belt[Math.floor(p.y)][Math.floor(p.x)]) ch.position.y = .05;
      ch.visible = !(p.fell > 0 && p.fell < 1.05); if (p.fell > 0) ch.position.y = -1.5 * ((1.5 - p.fell) / .45) ** 2;
      const sk = game.strike && p.brain && !p.moving;
      animChar(ch, { crossed: sk && !p.carry, angry: game.strike && !!p.brain, v: p.moving ? Math.max(.35, v) : 0, run: p.dashT > 0, carry: p.carry ? (p.carry.kind === 'slab' ? 'slab' : 'piece') : null, work: !!p.work, stun: p.fell > 0 ? 0 : p.stun, cheer: p.cheer, sad: p.sad, toss: p.toss, talk: this.talks.has(p) }, rdt);
      if (p.moving && p.stun <= 0 && Math.random() < dt * (p.dashT > 0 ? 40 : 3.5)) this.emit('dust', p.x, p.y, .08, 1);
      const sg = is(p.carry), hd = u.hold;
      if (u.pop > 0) { u.pop -= rdt; const k = Math.max(0, u.pop / .25), q = Math.sin(k * 3.14) * .32; hd.scale.set(1 + q, 1 - q * .8, 1 + q); }
      if (sg !== u.csig) { u.csig = sg; u.pop = .25; hd.clear(); if (p.carry) { const m = itemMesh(p.carry), sl = p.carry.kind === 'slab'; m.scale.setScalar(sl ? .95 : .82); hd.position.set(0, sl ? 1.36 : .66, sl ? .06 : .42); m.rotation.x = sl ? .14 : .32; hd.add(m); } }
      hd.rotation.z = Math.sin(u.ph) * .05 * Math.min(1, v); u.spot.intensity = this.dark * 26; u.lamp.emissiveIntensity = 1 + this.dark * 7;
      const ring = this.rings[i], act = i === game.active; ring.position.set(X(p.x), .035, Z(p.y)); ring.rotation.z = -p.ang; ring.scale.setScalar(act ? 1 + Math.sin(tm * 5) * .05 : .82); ring.material.opacity = act ? .95 : .55;
    });
    const pa = game.patroa; this.patroa.visible = !!pa; this.scn = pa ? game.scene : 0;
    // a câmara da cena foge para o lado contrário do móvel mais perto da porta
    if (this.sn.door && !this.sn.door.s) { const d = game.door, n = game.stations.map(q => [q.cx - d.x - .5, q.cy - d.y]).filter(q => Math.abs(q[0]) < 2.6 && q[1] < 0 && q[1] > -4.5).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0]; this.sn.door.s = n && n[0] < 0 ? 1.1 : -1.1; }
    if (this.sn.door) { const near = pa && Math.abs(pa.y - game.door.y - 1.2) < 1.5 && Math.abs(pa.x - game.door.x - .5) < .8, d = this.sn.door; d.k += ((near ? 1 : 0) - d.k) * Math.min(1, rdt * 7);
      // na cena: a porta estremece a cada batida e depois abre de rompante, com ressalto
      this.knock = Math.max(0, (this.knock || 0) - rdt * 5); let kk = d.k; if (this.scn > 0) { const e = SCENE.len - this.scn - SCENE.bang; kk = d.k = e < 0 ? 0 : 1 - Math.exp(-5.5 * e) * Math.cos(15 * e); kk += Math.sin(tm * 70) * this.knock * .07; }
      d.l.rotation.y = kk * 1.75; d.r.rotation.y = -kk * 1.75; this.burst(d, rdt, pa); }
    if (pa) { this.patroa.position.set(X(pa.x), 0, Z(pa.y)); this.patroa.rotation.y = Math.PI / 2 - pa.ang; animChar(this.patroa, { v: pa.moving ? .95 : 0, angry: pa.state === 'enter', crossed: pa.state === 'enter' && !pa.moving, wait: pa.state === 'wait', talk: this.talks.has(pa), happy: pa.state === 'out' }, rdt); }

    const ap = game.players[game.active], tg = ap.target; this.hl.visible = !!tg && !ap.brain;
    if (this.hl.visible) { this.hl.position.set(X(tg.cx), .022, Z(tg.cy)); const a = tg.tw + .55, b = tg.th + .55; this.hl.scale.set(a, b, 1); this.hlM.uniforms.s.value.set(a, b); this.hlM.uniforms.t.value = tm; }
    const aim = !ap.brain && ap.carry ? game.tossAim(ap) : null; this.aim.visible = !!aim; if (aim) { this.aim.position.set(X(aim.x), 1.75 + Math.sin(tm * 7) * .08, Z(aim.y)); this.aim.rotation.y = tm * 3; }

    game.stations.forEach((s, i) => this.syncStation(s, this.stG[i], game, dt, i));
    game.gates.forEach((q, i) => { const u = this.gates[i].userData; u.door.position.y = -.84 * q.k; u.lamp.emissiveIntensity = q.warn ? (Math.sin(tm * 18) > 0 ? 5 : .2) : q.open ? .5 : 2; });
    if (this.beltTex && this.beltDir !== game.beltDir) { this.beltDir = game.beltDir; this.beltM[game.beltDir > 0 ? 0 : 1].forEach((m, i) => { this.beltIm.setMatrixAt(i, m); const b = game.belts[i]; this.emit('dust', b.x + .5, b.y + .5, .1, 1); }); this.beltIm.instanceMatrix.needsUpdate = true; }
    if (this.beltTex) this.beltTex.offset.y = -tm * BELT_V % 1;
    if (this.agv) { const g = game.agv, u = this.agv.userData; this.agv.position.set(X(g.x), g.moving ? Math.abs(Math.sin(tm * 14)) * .012 : 0, Z(g.y)); let d = Math.PI / 2 - g.ang - this.agv.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.agv.rotation.y += d * Math.min(1, dt * 9); if (g.moving) for (const b of u.br) b.rotation.y += dt * 14; u.eye.emissiveIntensity = Math.sin(tm * 1.7) > .97 ? .1 : 2.2; u.bm.emissiveIntensity = g.moving ? 1 + 3 * Math.abs(Math.sin(tm * 9)) : .4; }
    this.pud.forEach((m, i) => { const q = game.puddles[i]; m.visible = !!q; if (q) { const k = Math.min(1, (q.max - q.life) * 2, q.life / 3); m.position.set(X(q.x), .016 + i * .001, Z(q.y)); m.scale.set(1.05 * k, .85 * k, 1); } });

    // peças no chão, na esteira e no ar
    const alive = new Set();
    for (const li of game.loose) {
      alive.add(li); let m = this.items.get(li); if (!m) { m = itemMesh(li.it); m.scale.setScalar(li.it.kind === 'slab' ? .8 : .82); this.items.set(li, m); this.loose.add(m); }
      const on = !li.fly && game.belt[Math.floor(li.y)] && game.belt[Math.floor(li.y)][Math.floor(li.x)]; m.position.set(X(li.x), li.fly ? li.h : on ? .1 : .06 + Math.max(0, .12 - li.age * .2), Z(li.y)); m.rotation.set(li.fly ? li.spin : 0, li.fly ? .4 : on ? 0 : .3, 0);
      if (li.fly && Math.random() < .5) this.emit('shine', li.x, li.y, li.h, 1);
    }
    for (const [li, m] of this.items) if (!alive.has(li)) { this.loose.remove(m); m.traverse(o => o.geometry && o.geometry.dispose()); this.items.delete(li); }

    const { pos, col, dat } = this.pa;
    for (let i = 0; i < NP; i++) {
      const p = this.parts[i]; if (p.life <= 0) { dat[i * 2] = 0; continue; }
      p.life -= dt; p.vy -= p.g * dt; const f = p.life / p.max; if (p.k === 'confetti') { p.vx *= .985; p.vz *= .985; p.vy = Math.max(p.vy, -1.3); }
      pos[i * 3] += p.vx * dt; pos[i * 3 + 1] = Math.max(.03, pos[i * 3 + 1] + p.vy * dt); pos[i * 3 + 2] += p.vz * dt;
      dat[i * 2] = p.size * (p.k === 'smoke' || p.k === 'dust' ? 1.7 - f : Math.min(1, f * 2.5)); col[i * 4 + 3] = clamp(f * (p.k === 'smoke' || p.k === 'dust' ? .55 : 1.8), 0, 1);
    }
    for (const k of ['position', 'col', 'dat']) this.pts.geometry.attributes[k].needsUpdate = true;
  }

  syncStation(s, g, game, dt, idx) {
    const u = g.userData, tm = this.tm, mach = s.type === 'saw' || s.type === 'sawcnc' || s.type === 'polisher' || s.type === 'cnc', live = s.running && !game.frozen && !s.jam && !s.mv && (game.power || !mach), W2 = this.W / 2, H2 = this.H / 2;
    // reorganização: a grua leva a estação para o novo sítio
    const cb = this.cables[idx]; cb.visible = !!s.mv;
    if (s.mv) { const t = ease(clamp(s.mv.t, 0, 1)), y = Math.sin(Math.min(1, s.mv.t) * Math.PI) * 1.9; g.position.set(s.mv.fx + (s.cx - s.mv.fx) * t - W2, y, s.mv.fy + (s.cy - s.mv.fy) * t - H2); g.rotation.z = Math.sin(s.mv.t * 12) * .06; cb.position.set(g.position.x, y + 5.9, g.position.z); }
    else { const sh = s.warn ? .025 : s.jam ? .008 : live && mach ? .004 + s.heat * .012 : 0; g.position.set(s.cx - W2 + (Math.random() - .5) * sh, 0, s.cy - H2 + (Math.random() - .5) * sh); g.rotation.z = 0; }
    const pf = Math.max(0, s.puff) * .28; g.scale.set(1 + pf, 1 - pf * .8, 1 + pf);

    let sig; const saw = s.type === 'saw' || s.type === 'sawcnc';
    if (saw) sig = is(s.slab) + is(s.out); else if (s.type === 'rack') sig = s.present + s.sides.map(x => x ? x.orderId + ':' + x.count : '-').join(); else sig = is(s.item);
    if (u.pop > 0) { u.pop -= dt; const k = Math.max(0, u.pop / .25), q = Math.sin(k * 3.14) * .16; u.dyn.scale.set(1 + q, 1 - q, 1 + q); }
    if (sig !== u.sig) {
      u.sig = sig; u.pop = .25; u.dyn.traverse(o => o.geometry && o.geometry.dispose()); u.dyn.clear();
      const put = (it, x, y, z, sc = 1, ry = 0) => { const m = itemMesh(it); m.position.set(x, y, z); m.scale.setScalar(sc); m.rotation.y = ry; u.dyn.add(m); };
      if (s.slab) put(s.slab, -.1, u.top + .04, 0, .95);
      if (s.out) put(s.out, s.tw / 2 - .52, u.top + .18, .1, .95, .18);
      if (s.item) put(s.item, 0, u.top + .035, s.type === 'giro' || s.type === 'resm' ? .19 : 0, s.item.kind === 'slab' ? .74 : s.type === 'table' || s.tw > 1 ? .95 : .85);
      if (s.type === 'rack') s.sides.forEach((sd, k) => { if (!sd) return; const q = k ? 1 : -1; for (let j = 0; j < Math.min(sd.count, 5); j++) { const m = box(.05, .8, .66, sd.mat.c, q * (.2 + j * .08), .6, 0, { r: .12, rad: .01 }); m.rotation.z = q * .18; u.dyn.add(m); } if (sd.done) u.dyn.add(box(.16, .16, .02, '#57d26a', q * .42, .9, .4, { r: .3 })); });
    }
    if (u.lamp) { const [c, i] = s.type === 'panel' ? [game.power ? '#4dff7a' : '#ff2a1a', game.power ? 2 : 3 + 3 * Math.sin(tm * 12)] : !game.power ? ['#ff2a1a', .05] : s.jam ? ['#ff2a1a', Math.sin(tm * 16) > 0 ? 6 : .2] : s.done || s.out ? ['#4dff7a', 2.5 + 2 * Math.sin(tm * 8)] : s.running ? ['#ffb020', 2.4] : ['#5fb8ff', .5]; if (u.lc !== c) { u.lc = c; u.lamp.emissive.set(c); } u.lamp.emissiveIntensity = Math.max(0, i); }
    if (u.scr) u.scr.emissiveIntensity = game.power ? 1.1 + (live ? Math.random() * .5 : 0) : 0;
    if (s.jam && Math.random() < dt * 9) this.emit('smoke', s.cx, s.cy, .9, 1); else if (s.heat > .6 && Math.random() < dt * 6) this.emit('smoke', s.cx, s.cy, .8, 1);

    if (s.type === 'rack') g.visible = s.present;
    else if (saw) {
      u.arm.position.x = u.x0 + (u.x1 - u.x0) * (s.running ? s.prog : 0); const dn = live ? -.1 : 0; u.hold.position.y += (.76 + dn - u.hold.position.y) * Math.min(1, dt * 10); u.hold.position.x = live ? (Math.random() - .5) * .01 : 0;
      if (live) {
        u.blade.rotation.y += dt * 34; const x = s.cx + u.arm.position.x;
        if (Math.random() < dt * 60) this.emit(s.type === 'sawcnc' ? 'spark' : 'water', x, s.cy + .12, .6, 2); if (Math.random() < dt * 12) this.emit('dust', x, s.cy + .12, .6, 1);
      }
    } else if (s.type === 'polisher') {
      const a = live ? tm * 5 : 0, rx = live ? Math.sin(s.prog * 12.5) * .42 : 0, h = u.head.position; h.x += (rx + (live ? Math.cos(a) * .06 : 0) - h.x) * Math.min(1, dt * 9); h.z = live ? Math.sin(a) * .1 : 0; h.y += ((live ? -.06 : .06) - h.y) * Math.min(1, dt * 8);
      if (live) { u.pad.rotation.y += dt * 26; if (Math.random() < dt * 26) this.emit(Math.random() < .5 ? 'shine' : 'water', s.cx + h.x, s.cy, .66, 1); }
    } else if (s.type === 'cnc') {
      u.gan.position.x += ((s.running ? u.x0 + (u.x1 - u.x0) * s.prog : 0) - u.gan.position.x) * Math.min(1, dt * 8); u.spin.position.z = live ? Math.sin(tm * 4) * .16 : 0; u.spin.position.y = live ? -.05 - Math.abs(Math.sin(tm * 9)) * .05 : 0;
      CNC_OPTS.forEach((o, i) => { const on = s.opts.has(o.id), m = u.lights[i].material; if (m.userData.on !== on) { m.userData.on = on; m.color.set(on ? '#7CFF6B' : '#3a3a40'); m.emissive.set(on ? '#37e326' : '#000000'); m.emissiveIntensity = 2; } });
      if (live && Math.random() < dt * 30) this.emit(Math.random() < .6 ? 'dust' : 'spark', s.cx + u.gan.position.x, s.cy + u.spin.position.z, .62, 1);
    } else if (s.type === 'giro' || s.type === 'resm') {
      const tk = this.talks.has(s.a); animChar(u.npc, { v: 0, work: live, talk: tk, thumb: s.type === 'giro' && s.done, wait: s.type === 'resm' && s.done, angry: s.type === 'resm' && s.heat > .5, happy: s.type === 'giro' }, dt); u.npc.position.y = .14 + (s.type === 'giro' && live ? Math.abs(Math.sin(tm * 9)) * .05 : 0);
      if (live && Math.random() < dt * 8) this.emit(s.type === 'giro' ? 'dust' : 'shine', s.cx, s.cy + .2, .68, 1);
    } else if (s.type === 'forklift') { u.bm.emissiveIntensity = 1 + Math.abs(Math.sin(tm * 4)) * 4; const w = game.players.some(p => p.work && p.work.st === s); u.fork.position.y += ((w ? .5 : 0) - u.fork.position.y) * Math.min(1, dt * 6); }
    else if (s.type === 'panel') u.lever.rotation.x += ((game.power ? -.5 : .9) - u.lever.rotation.x) * Math.min(1, dt * 12);
    else if (s.type === 'truck') {
      // arranca de frente pela rampa, a cabine para fora, e volta em marcha-atrás para encostar ao cais
      const tr = game.truck, dir = game.layout.flip ? -1 : 1, TD = tr.dur || 4.5, T1 = 1.5, T2 = TD - 1.6; let off = 0, tilt = 0;
      if (tr.away) { if (tr.t < T1) { const k = tr.t / T1; off = k * k * 11; tilt = .07 * (1 - k); } else if (tr.t > T2) { const k = Math.min(1, (tr.t - T2) / (TD - T2)); off = (1 - k) ** 2 * 11; tilt = k > .85 ? -.05 * Math.sin((k - .85) / .15 * Math.PI) : 0; } else off = 11; }
      u.van.rotation.set(tilt, -dir * Math.PI / 2, 0, 'YXZ'); u.van.position.x = dir * (.42 + off); u.van.position.y = tr.away ? Math.abs(Math.sin(tm * 22)) * .02 : 0;
      if (tr.away && tr.t < T1 && Math.random() < dt * 30) this.emit('smoke', s.cx + u.van.position.x - dir * 1.1, s.cy, .2, 1);
    }
  }

  // raios de luz a girar por trás da Patroa quando a porta rebenta, e pó nos passos
  burst(d, dt, pa) {
    const e = this.scn > 0 ? SCENE.len - this.scn - SCENE.bang : -1;
    if (!d.ray) {
      const u = { t: { value: 0 }, a: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(22, 14), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=(uv-.5)*vec2(22.,14.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 v;uniform float t,a;void main(){float r=length(v),s=smoothstep(-.08,.08,sin(atan(v.y,v.x)*12.+t*1.1));vec3 c=mix(vec3(.82,.09,.25),vec3(1.,.55,.16),s);c=mix(vec3(1.,.95,.7),c,smoothstep(.2,2.4,r));gl_FragColor=vec4(c,a);}' }));
      m.position.set(d.x, 1.15, d.z + 2.6); m.visible = false; m.renderOrder = -1; this.scene.add(m); d.ray = m;
    }
    d.ray.visible = e >= 0; if (e < 0) return; const u = d.ray.material.uniforms; u.t.value += dt; u.a.value = Math.min(1, e * 9) * Math.min(1, this.scn * 5); d.ray.scale.setScalar(Math.min(1, .15 + e * 4));
    if (pa && pa.moving && (d.st = (d.st || 0) + dt) > .24) { d.st = 0; this.emit('dust', pa.x, pa.y, .08, 5); }
  }

  render(dt = 1 / 60) {
    const cam = this.cam; if (this.cover) this.syncCover(dt);
    if (this.grade) this.grade.uniforms.tilt.value = this.quality === 2 && !this.cover ? 1 : 0;
    if (this.cover) {
      const c = this.cover, port = cam.aspect < 1, k = c.pop, sx = Math.sin(c.t * .35) * .22; this.shk = Math.max(0, this.shk - dt); const q = this.shk * .25;
      cam.position.set((port ? 1 : .05) + sx + Math.sin(c.t * 71) * q, 1.25 + Math.sin(c.t * .5) * .06 + Math.sin(c.t * 93) * q, c.z + (port ? 8 : 6) - k * 1.3); cam.lookAt((port ? 1 : .6) + sx * .4, port ? 1.6 : 1.16, c.z); cam.updateMatrixWorld();
    } else if (this.camBase) {
      // entrada de cena: a câmara desce até ao ângulo fixo do nível
      this.intro = Math.max(0, this.intro - dt / 1.9); const k = ease(this.intro), v = this.v; this.zoom *= 1 - Math.min(1, dt * 5);
      // ao aproximar, a câmara acompanha o jogador para ele nunca sair do ecrã
      const zt = this.zt || 1, was = this.zk || 1, e = 1 - Math.exp(-dt * 10), P = this.game.players[this.game.active]; this.zk = Math.abs(zt - was) < .001 ? zt : was + (zt - was) * e;
      const near = Math.max(0, 1 - this.zk) * 1.15, f = this.foc ||= this.tgt.clone(); v.copy(this.tgt); v.x += (P.x - this.W / 2 - v.x) * near; v.z += (P.y - this.H / 2 - v.z) * near; f.lerp(v, near ? 1 - Math.exp(-dt * 6) : e);
      this.camMoved = this.zk !== was || f.distanceToSquared(v) > 1e-6 || near > 0;
      cam.position.copy(f).addScaledVector(this.dir, this.dist * (this.zk + k * .55 - this.zoom * .018)); cam.position.x += Math.sin(k * 1.3) * this.dist * .55; cam.position.y += k * 3;
      if (this.shk > 0) { this.shk -= dt; const q = Math.max(0, this.shk) * .55; cam.position.x += Math.sin(this.tm * 71) * q * .5; cam.position.y += Math.sin(this.tm * 93) * q * .5; }
      // cena da Patroa em três planos: a porta a tremer, a entrada a marchar e o grande plano da cara dela
      if (this.scn > 0 && this.sn.door) {
        const d = this.sn.door, e = SCENE.len - this.scn, p = this.patroa.position, q = Math.max(0, this.shk) * .22, jx = Math.sin(this.tm * 71) * q, jy = Math.sin(this.tm * 93) * q;
        if (e < SCENE.bang) { cam.position.set(d.x + d.s * .55 + jx, 1.25 + jy, d.z - 3.7 + e * .45); this.v.set(d.x, .95, d.z); }
        else { const b = e - SCENE.bang, f = ease(1 - Math.min(1, Math.max(0, (e - SCENE.stop) / .35))), z = Math.max(0, e - SCENE.stop) * .08, kick = Math.exp(-6 * b) * .9;
          cam.position.set(d.x + d.s * (1 - b * .22), 1.05 + b * .12, p.z - 4 + kick * -1).lerp(this.v.set(p.x + d.s * .32, 1.5, p.z - 2.85 + z), 1 - f); cam.position.x += jx; cam.position.y += jy; this.v.set(p.x, 1.05 - (1 - f) * .02, p.z); }
        cam.lookAt(this.v);
      } else cam.lookAt(this.foc);
      cam.updateMatrixWorld();
    }
    this.r.toneMappingExposure = this.sn.th.exp * (1 - this.dark * .52);
    if (this.comp) { const g = this.grade.uniforms; g.sat.value = this.sn.th.sat; g.dark.value = this.dark; g.warm.value = this.warm; g.froz.value = this.froz; this.comp.render(dt); } else this.r.render(this.scene, cam);
    // baixa a qualidade sozinho se a placa gráfica não acompanhar
    if (this.auto && this.quality > 0 && dt < .12 && !document.hidden && document.hasFocus()) { this.frames++; this.slow += ((dt > 1 / 38 ? 1 : 0) - this.slow) * .02; if (this.frames > 150 && this.slow > .75) { this.frames = 0; this.setQuality(this.quality - 1, true); this.fit(); } }
  }
}
