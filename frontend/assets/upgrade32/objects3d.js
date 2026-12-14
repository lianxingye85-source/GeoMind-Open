/* GeoMind cinema desk · locally modelled props, no online assets or tracking. */
import * as THREE from './vendor/three.module.min.js';

let active = null;
const PI = Math.PI;
const clamp = THREE.MathUtils.clamp;

/** Mount an on-demand still-life scene. Returns null when WebGL is unavailable. */
export function mountScene(container, options = {}) {
  if (!container || !container.isConnected) return null;
  if (active) active.dispose();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'low-power'});
  } catch (error) {
    if (options.onError) options.onError(error);
    return null;
  }
  const kind = options.kind === 'modern' ? 'modern' : 'historical';
  let disposed = false, visible = true, pending = 0, hovered = null;
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const ownedTextures = new Set();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 60);
  camera.position.set(kind === 'modern' ? 5.4 : 5.3, 6.4, 8.9);
  const cameraTarget = new THREE.Vector3(0, kind === 'modern' ? .8 : .58, 0);
  camera.lookAt(cameraTarget);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x091313, 0);
  renderer.domElement.className = 'cine30-object-canvas';
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;outline:none;';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  function rng(seed = 27) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvasTexture(width, height, draw, repeat) {
    const el = document.createElement('canvas'); el.width = width; el.height = height;
    draw(el.getContext('2d'), width, height);
    const tex = new THREE.CanvasTexture(el); tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(...repeat); }
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    ownedTextures.add(tex); return tex;
  }
  function woodTexture(dark = false) {
    return canvasTexture(512, 512, (ctx, w, h) => {
      const rand = rng(41); ctx.fillStyle = dark ? '#49342a' : '#74523a'; ctx.fillRect(0,0,w,h);
      for (let i = 0; i < 950; i++) {
        const y = rand()*h, a = .03 + rand()*.1;
        ctx.strokeStyle = rand() > .5 ? `rgba(238,178,106,${a})` : `rgba(12,7,4,${a})`;
        ctx.lineWidth = .25 + rand()*1.5; ctx.beginPath();
        for(let x=0;x<=w;x+=12) {
          const gy = y + Math.sin(x*.016+y*.03)*2.6 + Math.sin(x*.049+y)*.8;
          x ? ctx.lineTo(x,gy) : ctx.moveTo(x,gy);
        } ctx.stroke();
      }
      ctx.fillStyle='rgba(10,5,2,.14)'; ctx.fillRect(0,170,w,2);ctx.fillRect(0,342,w,2);
    });
  }
  const wood = woodTexture();
  const darkWood = woodTexture(true);
  const paper = canvasTexture(512,512,(ctx,w,h)=>{
    const rand=rng(4);ctx.fillStyle='#e5d2a9';ctx.fillRect(0,0,w,h);
    for(let i=0;i<9500;i++){ctx.fillStyle=`rgba(112,83,42,${rand()*.05})`;ctx.fillRect(rand()*w,rand()*h,1+rand(),1);}
    const g=ctx.createRadialGradient(w/2,h/2,80,w/2,h/2,380);g.addColorStop(0,'rgba(91,56,15,0)');g.addColorStop(1,'rgba(91,56,15,.14)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const materials = {
    brass: new THREE.MeshStandardMaterial({color:0xb78b45,metalness:.85,roughness:.31}),
    brightBrass: new THREE.MeshStandardMaterial({color:0xd9bd7d,metalness:.83,roughness:.25}),
    agedBrass: new THREE.MeshStandardMaterial({color:0x826544,metalness:.78,roughness:.43}),
    black: new THREE.MeshStandardMaterial({color:0x192020,metalness:.3,roughness:.38}),
    ebony: new THREE.MeshStandardMaterial({color:0x111716,metalness:.18,roughness:.23}),
    green: new THREE.MeshStandardMaterial({color:0x163e34,metalness:.24,roughness:.29}),
    desk: new THREE.MeshStandardMaterial({map:wood,color:0x9a8166,roughness:.56,metalness:.04}),
    walnut: new THREE.MeshStandardMaterial({map:darkWood,color:0xb39a77,roughness:.38,metalness:.06}),
    paper: new THREE.MeshStandardMaterial({map:paper,color:0xf3e5c8,roughness:.96}),
    leather: new THREE.MeshStandardMaterial({color:0x19372f,roughness:.83,metalness:0}),
    ivory: new THREE.MeshStandardMaterial({color:0xe6d8b2,roughness:.5}),
    ink: new THREE.MeshStandardMaterial({color:0x223128,roughness:.6}),
    red: new THREE.MeshStandardMaterial({color:0x8f3328,roughness:.48,metalness:.04}),
    silver: new THREE.MeshStandardMaterial({color:0xa8b6b7,metalness:.84,roughness:.31}),
    teal: new THREE.MeshStandardMaterial({color:0x295c58,roughness:.38,metalness:.22}),
  };
  function mesh(geometry, mat, parent=world) {
    const o = new THREE.Mesh(geometry, mat);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
  }
  function box(w,h,d,mat,pos,parent=world) {
    const o=mesh(new THREE.BoxGeometry(w,h,d),mat,parent);o.position.set(...pos);return o;
  }
  function roundBox(w,h,d,r,mat,pos,parent=world) {
    const shape=new THREE.Shape(),x=-w/2,z=-d/2;
    shape.moveTo(x+r,z);shape.lineTo(x+w-r,z);shape.quadraticCurveTo(x+w,z,x+w,z+r);
    shape.lineTo(x+w,z+d-r);shape.quadraticCurveTo(x+w,z+d,x+w-r,z+d);
    shape.lineTo(x+r,z+d);shape.quadraticCurveTo(x,z+d,x,z+d-r);
    shape.lineTo(x,z+r);shape.quadraticCurveTo(x,z,x+r,z);
    const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:true,bevelSize:Math.min(.018,h*.18),bevelThickness:Math.min(.018,h*.18),bevelSegments:2,steps:1,curveSegments:8});
    geo.rotateX(-PI/2);geo.translate(0,-h/2,0);
    const o=mesh(geo,mat,parent);o.position.set(...pos);return o;
  }
  function cylinder(r1,r2,h,mat,pos,parent=world,segments=32) {
    const o=mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat,parent);o.position.set(...pos);return o;
  }
  function ball(radius,mat,pos,parent=world) {const o=mesh(new THREE.SphereGeometry(radius,24,16),mat,parent);o.position.set(...pos);return o;}
  function rod(a,b,r,mat,parent=world){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);const o=mesh(new THREE.CylinderGeometry(r,r,delta.length(),12),mat,parent);o.position.copy(start.add(end).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o;}
  function tube(points,r,mat,parent=world){return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),40,r,8,false),mat,parent);}
  function ring(radius,tubeRadius,mat,pos,parent=world,arc=PI*2){const o=mesh(new THREE.TorusGeometry(radius,tubeRadius,10,80,arc),mat,parent);o.position.set(...pos);return o;}
  function group(pos,key){const o=new THREE.Group();o.position.set(...pos);if(key)o.userData.key=key;world.add(o);return o;}
  function sheet(w,h,texture,pos,angle=0,parent=world){const o=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:.92,side:THREE.DoubleSide}),parent);o.rotation.x=-PI/2;o.rotation.z=angle;o.position.set(...pos);return o;}
  function labelTexture(title,sub,mode='telegram'){
    return canvasTexture(768,512,(ctx,w,h)=>{
      ctx.drawImage(paper.image,0,0,w,h);ctx.fillStyle='#514936';ctx.strokeStyle='#6e654b';ctx.lineWidth=2;ctx.strokeRect(28,28,w-56,h-56);
      ctx.textAlign='center';ctx.font='bold 42px serif';ctx.fillText(title,w/2,95);
      ctx.font='15px serif';ctx.fillText(sub,w/2,126);ctx.beginPath();ctx.moveTo(45,146);ctx.lineTo(w-45,146);ctx.stroke();
      ctx.textAlign='left';ctx.font='20px serif';
      const rows=mode==='telegram'?['发报地：南京　　日期：一九三四年','事由：人口分布调查','各省人口资料已陆续到案。','请据实查核，循图探究。']:['调查档案　／　空间证据','人口 · 地形 · 气候 · 交通','线索需要相互印证','新的证据，可能改变旧的判断'];
      rows.forEach((t,i)=>ctx.fillText(t,58,204+i*49));
      ctx.save();ctx.translate(618,400);ctx.rotate(-.12);ctx.strokeStyle='#87483a';ctx.fillStyle='#87483a';ctx.lineWidth=3;ctx.strokeRect(-47,-24,94,48);ctx.textAlign='center';ctx.font='bold 23px serif';ctx.fillText('调查局',0,8);ctx.restore();
    });
  }
  function mapTexture(){return canvasTexture(768,512,(ctx,w,h)=>{
    ctx.drawImage(paper.image,0,0,w,h);ctx.strokeStyle='#a8a487';ctx.lineWidth=.8;
    for(let x=24;x<w;x+=48){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=20;y<h;y+=44){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle='#878e70';ctx.strokeStyle='#61715e';ctx.lineWidth=3;
    ctx.beginPath();[[.13,.46],[.2,.34],[.33,.35],[.4,.25],[.57,.31],[.66,.18],[.81,.15],[.85,.31],[.76,.36],[.79,.48],[.7,.63],[.6,.7],[.52,.85],[.43,.76],[.38,.63],[.23,.59]].forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#924e37';ctx.lineWidth=3;ctx.setLineDash([8,5]);ctx.beginPath();ctx.moveTo(.72*w,.23*h);ctx.lineTo(.41*w,.77*h);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#6b442e';ctx.font='bold 24px serif';ctx.fillText('调查路线 · 示意',30,48);ctx.font='16px serif';ctx.fillText('线索起于地图，判断基于证据',30,h-27);
    ctx.strokeStyle='#68755d';ctx.lineWidth=1;
    for(let j=0;j<12;j++){ctx.beginPath();for(let i=0;i<50;i++){const x=220+i*5,y=235+j*6+Math.sin(i*.17+j*.2)*12;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
    ctx.fillStyle='#3e5148';[[.71,.42],[.68,.5],[.63,.61],[.54,.68],[.57,.48],[.43,.53]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x*w,y*h,3,0,PI*2);ctx.fill();});
  });}

  // A generated softbox environment gives metal rounded highlights without remote HDRI.
  const envTex=canvasTexture(768,384,(ctx,w,h)=>{
    ctx.fillStyle='#4b5b58';ctx.fillRect(0,0,w,h);
    const glow=(x,y,r,color)=>{const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);};
    glow(170,120,180,'rgba(255,237,196,1)');glow(600,110,130,'rgba(208,228,229,.95)');
    ctx.fillStyle='#e2d6b9';ctx.fillRect(155,57,125,23);ctx.fillStyle='#b9cacb';ctx.fillRect(566,65,80,72);
    ctx.fillStyle='#141d1c';ctx.fillRect(0,260,w,124);
  });
  envTex.mapping=THREE.EquirectangularReflectionMapping;
  const pmrem=new THREE.PMREMGenerator(renderer);const environment=pmrem.fromEquirectangular(envTex);scene.environment=environment.texture;pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xe9eee5,0x302923,1.15));
  const keyLight=new THREE.DirectionalLight(0xffe7bc,3.6);keyLight.position.set(-3,7,5);keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);keyLight.shadow.camera.left=-5;keyLight.shadow.camera.right=5;keyLight.shadow.camera.top=5;keyLight.shadow.camera.bottom=-5;keyLight.shadow.normalBias=.018;keyLight.shadow.bias=-.00012;scene.add(keyLight);
  const fill=new THREE.DirectionalLight(0xb7dad6,1.4);fill.position.set(5,4,-3);scene.add(fill);

  const desk=roundBox(6.8,.22,4.65,.16,materials.desk,[0,-.24,0]);
  roundBox(6.73,.038,4.56,.12,materials.walnut,[0,-.105,0]);
  roundBox(5.64,.025,3.62,.12,materials.leather,[0,-.066,.05]);
  const edgeMat=new THREE.LineBasicMaterial({color:0x887347,transparent:true,opacity:.6});
  const seamPoints=[[-2.7,-.047,-1.64],[2.7,-.047,-1.64],[2.7,-.047,1.71],[-2.7,-.047,1.71],[-2.7,-.047,-1.64]].map(p=>new THREE.Vector3(...p));world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(seamPoints),edgeMat));
  // Soft baked contact patch supplements the physically cast object shadows.
  const shadowTex=canvasTexture(128,128,(ctx,w,h)=>{const g=ctx.createRadialGradient(64,64,8,64,64,64);g.addColorStop(0,'rgba(0,0,0,.38)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);});
  function contact(x,z,w,d){const o=mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),world);o.rotation.x=-PI/2;o.position.set(x,-.042,z);o.castShadow=false;}

  function screw(x,y,z,parent){cylinder(.035,.035,.018,materials.brightBrass,[x,y,z],parent,12);const o=box(.045,.004,.007,materials.black,[x,y+.011,z],parent);o.rotation.y=.65;}
  function papers(pos,key='map'){
    const g=group(pos,key);g.rotation.y=-.16;
    roundBox(2.1,.11,1.42,.035,materials.walnut,[0,.06,0],g);
    for(let i=0;i<4;i++){const s=box(1.97,.025,1.32,materials.paper,[.014*i,.14+i*.027,-.012*i],g);s.rotation.y=i*.009;}
    sheet(1.96,1.3,mapTexture(),[.046,.236,-.03],0,g);
    const clip=roundBox(.34,.042,.11,.025,materials.brass,[0,.265,-.61],g);
    rod([-.12,.284,-.65],[-.12,.35,-.77],.014,materials.brightBrass,g);rod([.12,.284,-.65],[.12,.35,-.77],.014,materials.brightBrass,g);rod([-.12,.35,-.77],[.12,.35,-.77],.014,materials.brightBrass,g);
    contact(pos[0],pos[2],2.7,1.9);return g;
  }
  function compass(pos){
    const g=group(pos,'evidence');g.rotation.y=.22;
    cylinder(.49,.46,.13,materials.agedBrass,[0,.115,0],g,56);
    cylinder(.44,.44,.07,materials.brightBrass,[0,.19,0],g,56);
    cylinder(.393,.393,.02,materials.ivory,[0,.235,0],g,56);
    const face=canvasTexture(384,384,(ctx,w,h)=>{ctx.fillStyle='#dfd4b4';ctx.fillRect(0,0,w,h);ctx.translate(w/2,h/2);ctx.strokeStyle='#394b43';for(let i=0;i<72;i++){ctx.save();ctx.rotate(i*PI/36);ctx.lineWidth=i%6?1:2;ctx.beginPath();ctx.moveTo(0,-156);ctx.lineTo(0,i%6?-147:-137);ctx.stroke();ctx.restore();}ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#293d33';ctx.font='bold 34px serif';ctx.fillText('N',0,-110);ctx.fillText('S',0,110);ctx.fillText('E',110,0);ctx.fillText('W',-110,0);ctx.font='14px serif';ctx.fillText('GEOGRAPHIC',0,60);});
    sheet(.77,.77,face,[0,.249,0],0,g);
    const rim=ring(.415,.027,materials.brightBrass,[0,.249,0],g);rim.rotation.x=PI/2;
    const north=new THREE.Shape();north.moveTo(0,-.31);north.lineTo(-.047,0);north.lineTo(.047,0);north.closePath();const n=mesh(new THREE.ExtrudeGeometry(north,{depth:.012,bevelEnabled:false}),materials.red,g);n.rotation.x=-PI/2;n.position.y=.269;
    const south=new THREE.Shape();south.moveTo(0,.3);south.lineTo(-.047,0);south.lineTo(.047,0);south.closePath();const s=mesh(new THREE.ExtrudeGeometry(south,{depth:.012,bevelEnabled:false}),materials.ink,g);s.rotation.x=-PI/2;s.position.y=.269;
    ball(.045,materials.brass,[0,.285,0],g);const hoop=ring(.1,.023,materials.brass,[0,.19,-.54],g);hoop.rotation.x=PI/2;contact(pos[0],pos[2],1.3,1.3);return g;
  }
  function lamp(pos){
    const g=group(pos,'telegram');
    cylinder(.51,.59,.105,materials.agedBrass,[0,.015,0],g,48);cylinder(.43,.51,.095,materials.brass,[0,.115,0],g,48);cylinder(.16,.33,.18,materials.brass,[0,.24,0],g,36);
    cylinder(.047,.068,1.25,materials.brass,[0,.96,0],g,24);cylinder(.083,.083,.035,materials.brightBrass,[0,.72,0],g,24);
    ball(.104,materials.brass,[0,1.6,0],g);rod([0,1.58,0],[0,1.64,-.18],.042,materials.brass,g);
    // Open half-cylinder shade with end caps: a recognisable banker's lamp.
    const shadeGroup=new THREE.Group();shadeGroup.position.set(0,1.77,-.02);shadeGroup.rotation.y=.02;g.add(shadeGroup);
    const shade=mesh(new THREE.CylinderGeometry(.39,.39,1.44,48,1,true,0,PI),materials.green,shadeGroup);shade.rotation.z=PI/2;shade.rotation.y=PI/2;
    // Geometry is generated explicitly so the curved roof opens downwards.
    shade.geometry.dispose();const vertices=[],uvs=[],indices=[];const n=36;
    for(let ix=0;ix<2;ix++)for(let j=0;j<=n;j++){const a=j/n*PI;vertices.push(ix? .72:-.72, Math.sin(a)*.39, Math.cos(a)*.39);uvs.push(ix,j/n);}
    for(let j=0;j<n;j++){const a=j,b=j+1,c=n+1+j,d=c+1;indices.push(a,c,b,b,c,d);}
    const shadeGeo=new THREE.BufferGeometry();shadeGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));shadeGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));shadeGeo.setIndex(indices);shadeGeo.computeVertexNormals();shade.geometry=shadeGeo;shade.rotation.set(0,0,0);shade.material=new THREE.MeshStandardMaterial({color:0x143e32,roughness:.22,metalness:.23,side:THREE.DoubleSide});
    const whiteMat=new THREE.MeshStandardMaterial({color:0xf5e5b8,emissive:0xffd38b,emissiveIntensity:.22,roughness:.4,side:THREE.DoubleSide});
    const inner=mesh(shadeGeo.clone(),whiteMat,shadeGroup);inner.scale.set(.99,.965,.965);inner.position.y=-.01;
    for(const x of [-.735,.735]){const capShape=new THREE.Shape();capShape.moveTo(-.39,0);for(let i=0;i<=24;i++){const a=PI-i/24*PI;capShape.lineTo(Math.cos(a)*.39,Math.sin(a)*.39);}capShape.closePath();const cap=mesh(new THREE.ShapeGeometry(capShape),materials.green,shadeGroup);cap.rotation.y=PI/2;cap.position.x=x;cap.material.side=THREE.DoubleSide;}
    for(const z of [-.392,.392])rod([-.75,0,z],[.75,0,z],.025,materials.brass,shadeGroup);
    const bulb=mesh(new THREE.CapsuleGeometry(.055,.8,5,16),new THREE.MeshStandardMaterial({color:0xfff2c4,emissive:0xffe2a6,emissiveIntensity:2}),shadeGroup);bulb.rotation.z=PI/2;bulb.position.y=.09;
    tube([[.49,1.77,.04],[.49,1.56,.05],[.49,1.36,.065]],.008,materials.brightBrass,g);ball(.028,materials.brass,[.49,1.33,.065],g);
    tube([[0,.02,-.31],[.32,-.01,-.5],[.48,-.025,-.82],[.9,-.02,-1.05]],.018,materials.ebony,g);
    const warm=new THREE.PointLight(0xffd49a,1.3,3.6,2);warm.position.set(0,1.61,.02);g.add(warm);contact(pos[0],pos[2],1.7,1.5);return g;
  }
  function telegraph(pos){
    const g=group(pos,'telegram');g.rotation.y=.10;
    roundBox(1.8,.22,.94,.10,materials.walnut,[0,.12,0],g);roundBox(1.66,.065,.82,.09,materials.ebony,[0,.263,0],g);
    for(const x of [-.62,.62])for(const z of [-.27,.27])screw(x,.309,z,g);
    // Lever and trunnion have different proportions from the heavy wood plinth.
    for(const z of [-.24,.24]){roundBox(.2,.32,.13,.025,materials.brass,[-.11,.475,z],g);ball(.057,materials.brightBrass,[-.11,.65,z],g);}
    const ax=cylinder(.045,.045,.65,materials.silver,[-.11,.60,0],g,18);ax.rotation.x=PI/2;
    const lever=roundBox(1.10,.075,.105,.035,materials.brass,[.10,.64,0],g);lever.rotation.z=-.055;
    cylinder(.19,.22,.09,materials.ebony,[.66,.658,0],g,36);cylinder(.17,.19,.057,materials.black,[.66,.73,0],g,36);cylinder(.073,.073,.14,materials.brass,[.66,.53,0],g,20);
    cylinder(.072,.08,.23,materials.brass,[-.54,.431,0],g,20);cylinder(.104,.104,.034,materials.brightBrass,[-.54,.56,0],g,24);screw(-.54,.59,0,g);
    // Helical return spring, thumb screws, cable terminals and braided wire.
    const spring=[];for(let i=0;i<=100;i++){const t=i/100;spring.push([.2+Math.cos(t*PI*14)*.043,.335+t*.225,Math.sin(t*PI*14)*.043]);}tube(spring,.009,materials.silver,g);
    for(const z of [-.29,.29]){cylinder(.065,.082,.16,materials.brass,[-.64,.39,z],g,20);cylinder(.09,.09,.028,materials.brightBrass,[-.64,.49,z],g,20);}
    tube([[-.7,.35,-.26],[-1,.15,-.42],[-1.09,.005,-.68],[-1.38,.003,-.64],[-1.58,.003,-.81]],.02,materials.ebony,g);
    tube([[-.7,.34,.27],[-.94,.22,.44],[-1.18,.005,.49],[-1.4,.003,.33]],.018,materials.ebony,g);
    contact(pos[0],pos[2],2.2,1.35);return g;
  }
  function envelope(pos,key='telegram'){
    const g=group(pos,key);g.rotation.y=-.21;const tex=labelTexture('加 急 电 报','GEOGRAPHIC INVESTIGATION · 1934');
    box(1.68,.022,1.1,materials.paper,[0,.015,0],g);sheet(1.68,1.1,tex,[0,.029,0],0,g);
    const seal=cylinder(.093,.103,.027,materials.red,[.60,.054,.34],g,24);const stamp=ring(.067,.005,materials.agedBrass,[.60,.069,.34],g);stamp.rotation.x=PI/2;return g;
  }
  function pen(pos){const g=group(pos,'evidence');g.rotation.y=-.45;const o=cylinder(.03,.033,1.43,materials.black,[0,.08,0],g,16);o.rotation.z=PI/2;const band=cylinder(.034,.034,.12,materials.brass,[-.49,.08,0],g,16);band.rotation.z=PI/2;const tip=cylinder(0,.028,.19,materials.brass,[.79,.08,0],g,16);tip.rotation.z=-PI/2;rod([-.61,.105,.016],[-.24,.105,.016],.009,materials.brightBrass,g);}
  function globe(pos){
    const g=group(pos,'globe');
    cylinder(.73,.81,.12,materials.walnut,[0,.045,0],g,64);cylinder(.70,.73,.045,materials.brass,[0,.129,0],g,64);cylinder(.15,.34,.26,materials.brass,[0,.285,0],g,40);
    cylinder(.055,.09,.56,materials.brass,[0,.67,0],g,24);
    const holder=new THREE.Group();holder.position.y=1.64;holder.rotation.z=-23.4*PI/180;g.add(holder);
    const globeMat=new THREE.MeshStandardMaterial({color:0x2f6c73,roughness:.67,metalness:.08});
    const globeMesh=mesh(new THREE.SphereGeometry(.91,64,48),globeMat,holder);globeMesh.rotation.y=-1.5;
    // The fallback globe only shows an exact latitude/longitude grid, no invented land shapes.
    const gridMat=new THREE.LineBasicMaterial({color:0xd5d2a8,transparent:true,opacity:.43});
    for(let lat=-60;lat<=60;lat+=30){const p=[],a=lat*PI/180;for(let i=0;i<=96;i++){const t=i/96*PI*2;p.push(new THREE.Vector3(Math.cos(a)*Math.cos(t)*.917,Math.sin(a)*.917,Math.cos(a)*Math.sin(t)*.917));}holder.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),gridMat));}
    for(let lon=0;lon<180;lon+=30){const p=[],a=lon*PI/180;for(let i=0;i<=96;i++){const t=i/96*PI*2;p.push(new THREE.Vector3(Math.cos(t)*Math.cos(a)*.917,Math.sin(t)*.917,Math.cos(t)*Math.sin(a)*.917));}holder.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p),gridMat));}
    const meridian=ring(1.025,.034,materials.brass,[0,0,0],holder);meridian.rotation.y=PI/2;
    const tickMat=new THREE.LineBasicMaterial({color:0x4e4b36});const ticks=[];
    for(let i=0;i<72;i++){const a=i/72*PI*2;const r=i%6?1.014:1.001;ticks.push(new THREE.Vector3(.037,Math.sin(a)*r,Math.cos(a)*r),new THREE.Vector3(.037,Math.sin(a)*1.043,Math.cos(a)*1.043));}
    holder.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks),tickMat));
    for(const sign of [-1,1]){cylinder(.055,.055,.13,materials.brass,[0,sign*.96,0],holder,20);ball(.052,materials.brightBrass,[0,sign*1.065,0],holder);}
    const horizon=ring(1.08,.021,materials.agedBrass,[0,1.52,0],g);horizon.rotation.x=PI/2;
    for(const x of [-1.07,1.07])tube([[x,1.52,0],[x*.98,1.13,0],[x*.65,.69,0],[x*.18,.38,0]],.029,materials.brass,g);
    contact(pos[0],pos[2],2.6,2.2);
    new THREE.TextureLoader().load(new URL('./textures/earth.jpg',import.meta.url).href,tex=>{if(disposed){tex.dispose();return;}tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());ownedTextures.add(tex);globeMat.map=tex;globeMat.color.setHex(0xa9bfc0);globeMat.needsUpdate=true;render();},undefined,()=>{});
    return g;
  }
  function archive(pos){
    const g=group(pos,'archive');g.rotation.y=-.17;
    const colors=[materials.walnut,materials.leather,materials.teal];
    for(let i=0;i<3;i++){roundBox(1.38,.045,1.89,.02,colors[i],[0,.08+i*.16,0],g);box(1.25,.104,1.79,materials.paper,[.035,.15+i*.16,0],g);roundBox(1.38,.045,1.89,.02,colors[i],[0,.214+i*.16,0],g);box(.10,.156,1.89,colors[i],[-.659,.144+i*.16,0],g);}
    const cover=labelTexture('调 查 档 案','POPULATION · EVIDENCE · CHANGE','archive');sheet(1.05,1.25,cover,[0,.568,-.02],0,g);
    const bookmark=box(.12,.012,.55,materials.red,[.43,.562,.78],g);bookmark.rotation.x=.06;
    contact(pos[0],pos[2],2.0,2.5);return g;
  }
  function glassTable(pos){
    const g=group(pos,'evidence');g.rotation.y=.13;
    roundBox(2.12,.12,1.30,.09,materials.black,[0,.17,0],g);
    const modernMap=canvasTexture(768,512,(ctx,w,h)=>{
      ctx.fillStyle='#162f31';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#36575a';ctx.lineWidth=1;
      for(let x=30;x<w;x+=36){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=16;y<h;y+=36){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      ctx.strokeStyle='#98a890';ctx.lineWidth=2;for(let j=0;j<8;j++){ctx.beginPath();for(let i=0;i<80;i++){const x=35+i*8.8,y=150+j*22+Math.sin(i*.13+j*.25)*25+Math.cos(i*.06)*23;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
      const nodes=[[170,212],[252,260],[391,190],[519,288],[601,233]];ctx.strokeStyle='#cca867';ctx.beginPath();nodes.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();nodes.forEach(([x,y])=>{ctx.fillStyle='#e0c88f';ctx.beginPath();ctx.arc(x,y,5,0,PI*2);ctx.fill();ctx.strokeStyle='#b29864';ctx.beginPath();ctx.arc(x,y,13,0,PI*2);ctx.stroke();});ctx.fillStyle='#cdd9ce';ctx.font='bold 27px sans-serif';ctx.fillText('空间证据 · 观察台',32,54);ctx.fillStyle='#82a79f';ctx.font='18px sans-serif';ctx.fillText('OBSERVE  /  COMPARE  /  QUESTION',32,476);
    });
    sheet(1.96,1.16,modernMap,[0,.258,0],0,g);
    const glassMat=new THREE.MeshPhysicalMaterial({color:0xa5d0c6,metalness:.12,roughness:.15,transparent:true,opacity:.10,depthWrite:false});box(2.04,.016,1.23,glassMat,[0,.276,0],g);
    for(const x of [-.91,.91])for(const z of [-.51,.51]){cylinder(.032,.032,.043,materials.brass,[x,.291,z],g,12);}
    contact(pos[0],pos[2],2.65,1.7);return g;
  }

  if(kind==='modern'){
    globe([.61,0,-.51]);archive([-1.64,0,-.28]);glassTable([.65,0,1.10]);compass([-1.79,0,1.14]);pen([2.12,0,1.18]);
  }else{
    lamp([1.87,0,-1.05]);telegraph([-.95,0,.54]);papers([.82,0,.56]);envelope([-1.46,0,-.83]);compass([2.18,0,1.21]);pen([.33,0,1.47]);
  }

  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  function pick(event){const r=renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);for(const hit of raycaster.intersectObject(world,true)){let node=hit.object;while(node&&node!==world){if(node.userData.key)return node.userData.key;node=node.parent;}}return null;}
  function render(){if(disposed||!visible||document.hidden||pending)return;pending=requestAnimationFrame(()=>{pending=0;if(!disposed&&visible&&!document.hidden)renderer.render(scene,camera);});}
  let currentSize=[0,0];
  function resize(){if(disposed)return;const w=Math.round(container.clientWidth),h=Math.round(container.clientHeight);if(w<2||h<2)return;if(w!==currentSize[0]||h!==currentSize[1]){currentSize=[w,h];renderer.setSize(w,h,false);camera.aspect=w/h;const framing=camera.aspect<1?1/Math.max(.6,camera.aspect):1;camera.zoom=.93*clamp(Number(options.zoom)||1,.8,1.3)/framing;camera.updateProjectionMatrix();}render();}
  let drag=null;
  const down=e=>{if(e.button!==0&&e.pointerType==='mouse')return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:world.rotation.y,moved:false};};
  const move=e=>{if(drag&&e.pointerId===drag.id){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)){drag.moved=true;renderer.domElement.setPointerCapture?.(e.pointerId);world.rotation.y=clamp(drag.angle+dx*.0038,-.32,.32);render();}return;}const hit=pick(e);if(hit!==hovered){hovered=hit;renderer.domElement.style.cursor=hit?'pointer':'grab';}};
  const up=e=>{if(!drag||drag.id!==e.pointerId)return;const wasDrag=drag.moved;drag=null;if(renderer.domElement.hasPointerCapture?.(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);if(!wasDrag){const key=pick(e);if(key&&typeof options.onSelect==='function')options.onSelect(key);}};
  const cancel=()=>{drag=null;hovered=null;renderer.domElement.style.cursor='grab';};
  const leave=()=>{if(drag&&!renderer.domElement.hasPointerCapture?.(drag.id))drag=null;hovered=null;};
  const onVisibility=()=>{if(document.hidden){if(pending)cancelAnimationFrame(pending);pending=0;drag=null;}else resize();};
  const onContextLost=e=>{e.preventDefault();dispose();if(options.onError)options.onError(new Error('WebGL context unavailable'));};
  const events=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['pointerleave',leave],['webglcontextlost',onContextLost]];
  events.forEach(([type,fn])=>renderer.domElement.addEventListener(type,fn));
  document.addEventListener('visibilitychange',onVisibility);
  const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;resizeObserver?.observe(container);if(!resizeObserver)window.addEventListener('resize',resize);
  const intersectionObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)resize();else{drag=null;if(pending)cancelAnimationFrame(pending);pending=0;}},{rootMargin:'40px'}):null;intersectionObserver?.observe(container);
  function setView(key){if(disposed)return;const angle={telegram:-.09,map:.13,evidence:.2,archive:-.12,globe:0}[key];world.rotation.y=angle??0;render();}
  function dispose(){if(disposed)return;disposed=true;if(pending)cancelAnimationFrame(pending);pending=0;resizeObserver?.disconnect();intersectionObserver?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',onVisibility);events.forEach(([type,fn])=>renderer.domElement.removeEventListener(type,fn));const geometries=new Set(),mats=new Set();scene.traverse(obj=>{if(obj.geometry)geometries.add(obj.geometry);if(obj.material)(Array.isArray(obj.material)?obj.material:[obj.material]).forEach(m=>mats.add(m));});Object.values(materials).forEach(m=>mats.add(m));geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());environment.dispose();keyLight.shadow.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();if(active?.dispose===dispose)active=null;}
  const api={dispose,setView,render};active=api;resize();return api;
}
