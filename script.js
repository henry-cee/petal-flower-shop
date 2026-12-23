import * as THREE from 'three';

const FLOWERS = {
  rose:{name:'Rose',color:0xd92f50,light:0xf28b98,deep:0x8f183b,background:0x8b1538,center:0x5c2437,petals:[12,13,11,9,7],length:1.08,width:.46,curl:.48,layers:5,meaning:'Devotion'},
  sunflower:{name:'Sunflower',color:0xf2bd32,light:0xffdf66,deep:0xc78d1e,background:0x173eae,center:0x59351d,petals:[24,22],length:1.25,width:.27,curl:.2,layers:2,meaning:'Loyalty'},
  peony:{name:'Peony',color:0xe7a0c5,light:0xf8cce0,deep:0xc46a9b,background:0xd9a0c5,center:0xe9b27d,petals:[17,16,14,11],length:1.02,width:.58,curl:.55,layers:4,meaning:'Good fortune'},
  dahlia:{name:'Dahlia',color:0xd67896,light:0xf2b2c4,deep:0xa63d66,background:0x145a4c,center:0xd3a164,petals:[25,22,19,16,12],length:1.12,width:.32,curl:.3,layers:5,meaning:'New beginnings'},
  lavender:{name:'Lavender',color:0x8f7ab9,light:0xb7a4df,deep:0x6c568f,background:0xeee5a9,center:0xb7a4df,petals:[6,6,5,5,4],length:.62,width:.23,curl:.16,layers:5,meaning:'Serenity'},
  lily:{name:'Lily',color:0xf4eee0,light:0xffffff,deep:0xd7c9b7,background:0xdce9d5,center:0xd78b50,petals:[6,6],length:1.42,width:.42,curl:.65,layers:2,meaning:'Renewal'},
  tulip:{name:'Tulip',color:0xde685c,light:0xf29a85,deep:0xa63e44,background:0xead3b6,center:0xdca574,petals:[6,6],length:1.18,width:.55,curl:.78,layers:2,meaning:'Perfect love'}
};
const FLOWER_KEYS=Object.keys(FLOWERS);
const FLOWER_COLORS={rose:'#df365a',sunflower:'#f4c23e',peony:'#e5a1ca',dahlia:'#d97e9e',lavender:'#a897da',lily:'#e6e4d8',tulip:'#e9785f'};
const RIBBONS={berry:'#a52f50',gold:'#c4a254',sage:'#829c83',ink:'#343c37',blush:'#d99fa6'};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const petalClockUniform={value:0};
let activeFlower='rose',bouquet=[],ribbon='berry',tourTimer=null,soundEnabled=false,audioContext=null,musicTimer=null,toastTimer=null;
let renderer,scene,camera,flowerGroup,particleMesh,currentAssembly,renderAvailable=false,resizeObserver;
let particleState=[],petalItems=[],burstItems=[],bloomTarget=1,bloomValue=0,clockStart=performance.now(),pressPointer=null,dragStart=null,lastTourScroll=0;
const canvas=$('#flowerCanvas'),frame=$('#experienceFrame');

function setTheme(key){
  const data=FLOWERS[key];activeFlower=key;document.body.className=`theme-${key}`;
  $('#ghostWord').textContent=data.name.toUpperCase();
  $('#sceneFlowerName').textContent=`${data.name.toUpperCase()} / ${String(FLOWER_KEYS.indexOf(key)+1).padStart(2,'0')}`;
  $('#sideIndex').querySelector('span').textContent=String(FLOWER_KEYS.indexOf(key)+1).padStart(2,'0');
  document.querySelector('meta[name="theme-color"]').content=`#${data.background.toString(16).padStart(6,'0')}`;
  $('#sideIndex i').style.transform=`translateY(${FLOWER_KEYS.indexOf(key)/6*44}px)`;
}
function petalGeometry(length=1,width=.4,curl=.4,rows=18,cols=12){
  const p=[],uv=[],ix=[];
  for(let i=0;i<=rows;i++){const t=i/rows;for(let j=0;j<=cols;j++){const u=j/cols*2-1,s=Math.pow(Math.max(0,Math.sin(Math.PI*t)),.72);p.push(u*width*s,length*t,curl*t*t+(1-u*u)*(.11*Math.sin(Math.PI*t)+.08*t));uv.push(j/cols,t);}}
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;ix.push(a,b,a+1,b,b+1,a+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('anthesisUv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
function mat(color,opts={}){return new THREE.MeshPhysicalMaterial({color,roughness:.48,metalness:.015,side:THREE.DoubleSide,sheen:.32,sheenRoughness:.58,sheenColor:new THREE.Color(color),...opts});}
function petalMat(color,roughness=.44){
  const m=mat(color,{roughness,sheen:.52});
  m.onBeforeCompile=shader=>{
    shader.uniforms.uPetalTime=petalClockUniform;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 anthesisUv;\nuniform float uPetalTime;\nvarying vec2 vAnthesisUv;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAnthesisUv=anthesisUv;\nfloat petalTip=pow(anthesisUv.y,1.7);\ntransformed.x += sin(uPetalTime*1.15 + position.y*2.8)*petalTip*0.022;\ntransformed.z += cos(uPetalTime*0.9 + position.x*3.2)*petalTip*0.035;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vAnthesisUv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat petalTipGlow=smoothstep(0.12,0.98,vAnthesisUv.y);\ndiffuseColor.rgb *= mix(vec3(1.0),vec3(1.06,0.95,0.99),petalTipGlow*0.18);');
  };
  m.customProgramCacheKey=()=> 'anthesis-petal-glsl-v1';
  return m;
}
function addStem(root,start,end,color=0x476e4c,thick=.026){
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(...start),new THREE.Vector3(start[0]+.08,start[1]-.58,start[2]-.02),new THREE.Vector3(end[0]-.03,end[1]+.55,end[2]),new THREE.Vector3(...end)]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,28,thick,7,false),mat(color,{roughness:.8})));
}
function addLeaf(root,pos,angle,scale=1,color=0x47774f){
  const leaf=new THREE.Mesh(petalGeometry(.78,.27,.07,12,8),mat(color,{roughness:.78}));leaf.position.set(...pos);leaf.rotation.z=-angle;leaf.rotation.x=-.18;leaf.scale.setScalar(scale);root.add(leaf);
  const vein=new THREE.Mesh(new THREE.CylinderGeometry(.006,.01,.54,5),mat(0x9caf7c));vein.position.copy(leaf.position);vein.position.x+=Math.sin(angle)*.18*scale;vein.position.y+=Math.cos(angle)*.23*scale;vein.rotation.z=-angle;vein.scale.y=scale;root.add(vein);
}
function addHead(root,key,pos,scale=1,rotation=0,seed=0){
  const cfg=FLOWERS[key],head=new THREE.Group();head.position.set(...pos);head.rotation.z=rotation;head.scale.setScalar(scale);root.add(head);
  const geo=petalGeometry(cfg.length,cfg.width,cfg.curl),colors=[cfg.deep,cfg.color,cfg.light],petalMaterials=colors.map(c=>petalMat(c));
  for(let layer=0;layer<cfg.layers;layer++){
    const count=cfg.petals[layer]||cfg.petals.at(-1),radius=.025+layer*.035;
    for(let i=0;i<count;i++){
      const a=i/count*Math.PI*2+(layer%2)*Math.PI/count+seed*.12;
      const color=colors[Math.min(2,Math.floor(layer/cfg.layers*3))];
      const shade=new THREE.Color(color).offsetHSL(Math.sin(i*12.989+layer*78.23+seed)*.018,0,Math.sin(i*8.1+layer*4.3)*.045);
      const petal=new THREE.Mesh(geo,petalMaterials[Math.min(2,Math.floor(layer/cfg.layers*3))]);
      petal.position.set(Math.sin(a)*radius,Math.cos(a)*radius,layer*.045);petal.rotation.z=-a;petal.rotation.x=.18+layer*.035;petal.rotation.y=Math.sin(a*2+layer)*.16;
      petal.userData={layer,phase:Math.random()*Math.PI*2};head.add(petal);petalItems.push(petal);
    }
  }
  const isSun=key==='sunflower',centerR=isSun?.31:(key==='lavender'?.07:.16);
  const center=new THREE.Mesh(new THREE.SphereGeometry(centerR,24,18),mat(cfg.center,{roughness:.82}));center.position.z=cfg.layers*.05+.04;head.add(center);
  if(isSun||key==='dahlia'||key==='peony'){
    const n=isSun?370:(key==='dahlia'?90:55),seeds=new THREE.InstancedMesh(new THREE.SphereGeometry(isSun?.018:.009,5,5),mat(isSun?0x9b5c27:0xd5a35e,{roughness:.9}),n),d=new THREE.Object3D();
    for(let i=0;i<n;i++){const r=centerR*Math.sqrt((i+.5)/n)*.95,a=i*2.3999632297;d.position.set(Math.cos(a)*r,Math.sin(a)*r,cfg.layers*.05+.16+Math.random()*.014);d.scale.setScalar(isSun?.65+Math.random()*.8:.5+Math.random()*.8);d.rotation.z=a;d.updateMatrix();seeds.setMatrixAt(i,d.matrix);}head.add(seeds);
  }
  if(key==='lily'){
    const dots=new THREE.InstancedMesh(new THREE.SphereGeometry(.022,6,6),mat(0x8b5e3f),16),d=new THREE.Object3D();
    for(let i=0;i<16;i++){const a=i/16*Math.PI*2;d.position.set(Math.cos(a)*.27,Math.sin(a)*.27,.26);d.scale.setScalar(.8);d.updateMatrix();dots.setMatrixAt(i,d.matrix);}head.add(dots);
  }
}
function makeAssembly(key){
  petalItems=[];const root=new THREE.Group();
  const layouts=key==='lavender'?[[-.58,.7,.02,.82],[-.12,1.15,.1,.9],[.35,.74,-.1,.82],[.68,1.22,.1,.7]]:key==='sunflower'?[[.1,.72,.08,1.1],[.82,.35,-.2,.72]]:[[-.45,.65,.06,.78],[.48,.55,-.13,.76],[.04,1.18,.08,1.02]];
  if(key==='lavender'){
    for(let i=0;i<4;i++){const x=-.68+i*.42;addStem(root,[x,-2.35,0],[x+(i-1.5)*.1,.95+(i%2)*.28,0],0x71805a,.018);const geo=petalGeometry(.28,.11,.08,10,7);for(let b=0;b<13;b++){const bud=new THREE.Mesh(geo,petalMat(b%3===0?FLOWERS[key].light:FLOWERS[key].color));bud.position.set(x+Math.sin(b*2.7)*.055,.15+b*.075,.035);bud.rotation.z=b%2?-.5:.5;bud.scale.setScalar(.7);root.add(bud);petalItems.push(bud);}}
  }else{
    layouts.forEach(([x,y,z,s],i)=>{addStem(root,[x*.68,-2.1,z-.02],[x,y-.12,z],0x406b4b,.026);addLeaf(root,[x*.72-.13,-1.35,.02],i%2?-.85:.85,.72,0x47794e);if(i<3)addLeaf(root,[x*.73+.15,-1.82,-.02],i%2?.9:-.8,.54,0x537d53);addHead(root,key,[x,y,z],s,(i-1)*.13,i+1);});
  }
  const wrap=new THREE.Mesh(new THREE.CylinderGeometry(.24,.42,.75,9,1,true),mat(0xe9e0ce,{side:THREE.DoubleSide,roughness:.9}));wrap.position.set(.02,-2.23,.12);wrap.rotation.z=-.08;root.add(wrap);
  const ribbonMat=mat(0x9f4055,{roughness:.65}),knot=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),ribbonMat);knot.position.set(.02,-2.15,.36);root.add(knot);
  for(const side of [-1,1]){const bow=new THREE.Mesh(new THREE.TorusGeometry(.16,.035,8,24,.95*Math.PI),ribbonMat);bow.position.set(.02+side*.14,-2.14,.33);bow.rotation.z=side*.45;root.add(bow);const tail=new THREE.Mesh(new THREE.PlaneGeometry(.16,.48),ribbonMat);tail.position.set(.02+side*.13,-2.42,.32);tail.rotation.z=side*.18;root.add(tail);}
  root.position.set(innerWidth<650?.25:.95,innerWidth<650?-.15:-.05,0);root.rotation.y=-.08;return root;
}
function addBurst(){
  const geo=petalGeometry(.18,.07,.03,8,5),m=petalMat(FLOWERS[activeFlower].light,.55);m.transparent=true;m.opacity=.95;
  for(let i=0;i<42;i++){const a=Math.random()*Math.PI*2,v=new THREE.Vector3(Math.cos(a)*(1+Math.random()*2),Math.sin(a)*(1+Math.random()*2),Math.random()*1.3-.4),mesh=new THREE.Mesh(geo,m);mesh.position.set(.95+(Math.random()-.5)*.6,.4+(Math.random()-.5)*.6,Math.random()*.5);scene.add(mesh);burstItems.push({mesh,v,spin:(Math.random()-.5)*.1,life:1});}
}
function growFlower(key,explode=true){if(!renderAvailable)return;if(explode)addBurst();if(currentAssembly)flowerGroup.remove(currentAssembly);petalItems=[];currentAssembly=makeAssembly(key);currentAssembly.traverse(o=>{if(o.isMesh&&o.geometry?.attributes.position){o.userData.baseScale=o.scale.clone();o.scale.multiplyScalar(.025);}});flowerGroup.add(currentAssembly);bloomTarget=1;}
function initialiseThree(){
  try{
    renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
    scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(36,1,.1,80);camera.position.set(0,0,innerWidth<650?12.8:10.2);
    scene.add(new THREE.HemisphereLight(0xfff7eb,0x55405a,2.1));const key=new THREE.DirectionalLight(0xffffff,3.4);key.position.set(-3,5,8);scene.add(key);const rim=new THREE.PointLight(0xffc5d1,1.55,18);rim.position.set(3,2,4);scene.add(rim);const fill=new THREE.PointLight(0xe8f0cf,1.3,15);fill.position.set(-4,-1,3);scene.add(fill);
    flowerGroup=new THREE.Group();scene.add(flowerGroup);currentAssembly=makeAssembly('rose');currentAssembly.traverse(o=>{if(o.isMesh&&o.geometry?.attributes.position){o.userData.baseScale=o.scale.clone();o.scale.multiplyScalar(.025);}});flowerGroup.add(currentAssembly);
    const count=innerWidth<650?1200:3000,geo=petalGeometry(.1,.035,.018,5,4),pMat=petalMat(0xffffff,.75);pMat.transparent=true;pMat.opacity=.86;pMat.depthWrite=false;particleMesh=new THREE.InstancedMesh(geo,pMat,count);particleMesh.frustumCulled=false;scene.add(particleMesh);const d=new THREE.Object3D();
    for(let i=0;i<count;i++){const seed=Math.random(),p={x:(Math.random()-.5)*12,y:(Math.random()-.5)*8,z:(Math.random()-.5)*3,phase:Math.random()*6.28,speed:.12+Math.random()*.42,rotation:Math.random()*6.28,spin:(Math.random()-.5)*1.2,scale:.35+Math.random()*1.35,drift:(Math.random()-.5)*.45};particleState.push(p);d.position.set(p.x,p.y,p.z);d.rotation.set(Math.random()*2,Math.random()*2,p.rotation);d.scale.setScalar(p.scale);d.updateMatrix();particleMesh.setMatrixAt(i,d.matrix);particleMesh.setColorAt(i,new THREE.Color(seed>.86?0xffffff:seed>.55?0xffc5cf:0xf7dce0));}
    addResize();renderAvailable=true;$('#canvasLoading').classList.add('loaded');requestAnimationFrame(renderLoop);
  }catch(error){console.error('Three.js could not initialise:',error);$('#canvasLoading').innerHTML='<span class="loading-flower">✳</span><span>Turn on WebGL in your browser to see the living flowers.</span>';}
}
function addResize(){const resize=()=>{if(!renderer)return;const w=frame.clientWidth||innerWidth,h=frame.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();camera.position.z=w<650?12.8:10.2;if(currentAssembly){currentAssembly.position.x=w<650?.25:.95;currentAssembly.position.y=w<650?-.15:-.05;}};resizeObserver=new ResizeObserver(resize);resizeObserver.observe(frame);window.addEventListener('orientationchange',resize);resize();}
function renderLoop(now){
  if(!renderer)return;requestAnimationFrame(renderLoop);const t=(now-clockStart)*.001;petalClockUniform.value=t;bloomValue+=(bloomTarget-bloomValue)*.04;
  if(currentAssembly){currentAssembly.rotation.y=Math.sin(t*.25)*.13-.08;currentAssembly.rotation.x=.04+Math.sin(t*.42)*.025;currentAssembly.position.y=(innerWidth<650?-.15:-.05)+Math.sin(t*.7)*.065;currentAssembly.traverse(o=>{if(o.isMesh&&o.userData.baseScale){const k=THREE.MathUtils.clamp((bloomValue-(o.userData.layer||0)*.055)*1.9,0,1),ease=1-Math.pow(1-k,3);o.scale.copy(o.userData.baseScale).multiplyScalar(ease);if(o.userData.phase)o.rotation.z+=Math.sin(t*.5+o.userData.phase)*.0008;}});}
  if(particleMesh){const d=new THREE.Object3D();for(let i=0;i<particleState.length;i++){const p=particleState[i];p.y-=p.speed*.012;p.x+=Math.sin(t*.65+p.phase)*.002+p.drift*.002;p.rotation+=p.spin*.003;if(p.y < -4.8){p.y=4.8;p.x=(Math.random()-.5)*12;}d.position.set(p.x,p.y,p.z);d.rotation.set(Math.sin(t+p.phase)*.35,Math.cos(t*.6+p.phase)*.4,p.rotation);d.scale.setScalar(p.scale);d.updateMatrix();particleMesh.setMatrixAt(i,d.matrix);}particleMesh.instanceMatrix.needsUpdate=true;}
  burstItems=burstItems.filter(p=>{p.mesh.position.addScaledVector(p.v,.016);p.v.y-=.009;p.mesh.rotation.z+=p.spin;p.life-=.016;p.mesh.material.opacity=Math.max(0,p.life);if(p.life<=0){scene.remove(p.mesh);return false;}return true;});
  renderer.render(scene,camera);$('#petalCount').textContent=`${(particleState.length+petalItems.length+burstItems.length).toLocaleString()} petals on screen`;
}
function activateFlower(key){if(!FLOWERS[key]||key===activeFlower)return;setTheme(key);$$('.flower-step').forEach(s=>s.classList.toggle('is-active',s.dataset.flower===key));growFlower(key,true);const i=FLOWER_KEYS.indexOf(key);$('#journeyProgress').style.width=`${(i+1)/7*100}%`;}
const stepObserver=new IntersectionObserver(entries=>{const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];if(visible){const key=visible.target.dataset.flower;if(key!==activeFlower)activateFlower(key);else $('#journeyProgress').style.width=`${(FLOWER_KEYS.indexOf(key)+1)/7*100}%`;}},{threshold:[.25,.45,.62],rootMargin:'-8% 0px -8% 0px'});
$$('.flower-step').forEach(s=>stepObserver.observe(s));

function addToBouquet(key){if(!FLOWERS[key])return;bouquet.push({id:crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random()}`,key});renderBouquet();showToast(`${FLOWERS[key].name} added to your bouquet.`);playChime(520,.09);}
function removeStem(id){bouquet=bouquet.filter(item=>item.id!==id);renderBouquet();}
function renderBouquet(){
  const n=bouquet.length;$('#bouquetCount').textContent=n;$('#previewStemCount').textContent=`${String(n).padStart(2,'0')} STEM${n===1?'':'S'}`;$('#drawerTotal').textContent=`${n} stem${n===1?'':'s'}`;
  $('#selectedStems').innerHTML=n?bouquet.map(x=>`<span class="stem-chip">${FLOWERS[x.key].name}<button type="button" data-remove="${x.id}" aria-label="Remove ${FLOWERS[x.key].name}">×</button></span>`).join(''):'<span class="empty-selection">Your stems will appear here.</span>';
  $('#drawerItems').innerHTML=n?bouquet.map((x,i)=>`<div class="drawer-item"><span class="drawer-flower-icon" style="--chip:${FLOWER_COLORS[x.key]}">✿</span><div><strong>${FLOWERS[x.key].name}</strong><small>STEM ${String(i+1).padStart(2,'0')} · ${FLOWERS[x.key].meaning.toUpperCase()}</small></div><button type="button" data-remove="${x.id}" aria-label="Remove ${FLOWERS[x.key].name}">×</button></div>`).join(''):'<div class="drawer-empty"><span>✿</span><p>Your bouquet is waiting<br>for its first flower.</p><a href="#experience" id="startPicking">Meet the flowers ↗</a></div>';
  $('#previewBlooms').innerHTML=n?bouquet.slice(-7).map((x,i)=>`<span class="preview-bloom" style="--bloom:${FLOWER_COLORS[x.key]};--tilt:${(i-Math.floor(Math.min(n,7)/2))*12}deg"></span>`).join(''):'<span class="empty-bloom">✳</span>';
  $('#previewTie').style.setProperty('--ribbon',RIBBONS[ribbon]);
  $$('[data-remove]').forEach(btn=>btn.addEventListener('click',()=>removeStem(btn.dataset.remove)));
  $$('.picker-flower').forEach(btn=>{const key=btn.dataset.flower,c=bouquet.filter(x=>x.key===key).length;btn.querySelector('b').textContent=c?`+${c}`:'＋';});
}
function openDrawer(){const d=$('#bouquetDrawer');d.classList.add('open');d.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('#closeBouquet').focus();}
function closeDrawer(){const d=$('#bouquetDrawer');d.classList.remove('open');d.setAttribute('aria-hidden','true');document.body.style.overflow='';$('#openBouquet').focus();}
function showToast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
function startTour(){if(tourTimer){clearInterval(tourTimer);tourTimer=null;$('#tourButton').innerHTML='Play tour <span class="nav-play">▶</span>';return;}$('#tourButton').textContent='Pause tour Ⅱ';let i=FLOWER_KEYS.indexOf(activeFlower);tourTimer=setInterval(()=>{i=(i+1)%7;document.getElementById(FLOWER_KEYS[i]).scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});},reduced?2800:4600);}

function getAudio(){if(!audioContext){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;audioContext=new AC();}if(audioContext.state==='suspended')audioContext.resume();return audioContext;}
function playChime(freq=620,duration=.18){if(!soundEnabled)return;const c=getAudio();if(!c)return;const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(freq,c.currentTime);o.frequency.exponentialRampToValueAtTime(freq*.72,c.currentTime+duration);g.gain.setValueAtTime(.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(.045,c.currentTime+.015);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+duration);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+duration+.02);}
function toggleSound(){soundEnabled=!soundEnabled;$('#soundToggle').setAttribute('aria-pressed',String(soundEnabled));$('#soundToggle').innerHTML=soundEnabled?'Sound on <span class="sound-icon">♫</span>':'Sound off <span class="sound-icon">◖</span>';if(soundEnabled){const c=getAudio();if(c){const notes=[261.63,329.63,392,493.88,392,329.63];let i=0;const pad=()=>{if(!soundEnabled)return;const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sine';o.frequency.value=notes[i++%notes.length];f.type='lowpass';f.frequency.value=850;g.gain.setValueAtTime(.0001,c.currentTime);g.gain.linearRampToValueAtTime(.012,c.currentTime+.4);g.gain.linearRampToValueAtTime(.0001,c.currentTime+2.3);o.connect(f).connect(g).connect(c.destination);o.start();o.stop(c.currentTime+2.35);};pad();musicTimer=setInterval(pad,2450);}playChime(784,.3);showToast('A little sound, made from code.');}else{clearInterval(musicTimer);musicTimer=null;showToast('Sound turned off.');}}
function cardText(){return {name:$('#recipientName').value.trim()||'Dear someone,',note:$('#giftNote').value.trim()||'You make ordinary days feel like spring.'};}
function createCard(){if(!bouquet.length){showToast('Choose at least one flower for your bouquet first.');$('#flowerPicker').scrollIntoView({behavior:'smooth',block:'center'});return;}const {name,note}=cardText();$('#cardRecipient').textContent=name.endsWith(',')||name.endsWith('!')?name:`Dear ${name},`;$('#cardMessage').textContent=note;$('#noteDialog').showModal();}
function downloadNoteCard(){const {name,note}=cardText(),c=document.createElement('canvas');c.width=1200;c.height=1500;const x=c.getContext('2d');x.fillStyle='#f7f1e5';x.fillRect(0,0,1200,1500);x.strokeStyle='#d8cdbb';x.lineWidth=3;x.strokeRect(48,48,1104,1404);x.textAlign='center';x.fillStyle='#b66f83';x.font='90px Georgia';x.fillText('✿',600,330);x.fillStyle='#9b9586';x.font='22px monospace';x.fillText('A LITTLE SOMETHING FOR YOU',600,430);x.fillStyle='#273b30';x.font='54px Georgia';x.fillText(name.endsWith(',')||name.endsWith('!')?name:`Dear ${name},`,600,590);x.fillStyle='#747d70';x.font='italic 38px Georgia';const words=note.split(/\s+/);let lines=[],line='';for(const word of words){const test=line?line+' '+word:word;if(x.measureText(test).width>820&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);lines.slice(0,6).forEach((l,i)=>x.fillText(l,600,730+i*57));x.fillStyle='#9d6c78';x.font='italic 31px Georgia';x.fillText('With love, always.',600,1195);x.fillStyle='#9b9586';x.font='20px monospace';x.fillText('ANTHESIS  ✳',600,1325);c.toBlob(blob=>{if(!blob){showToast('Could not create the card on this browser.');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='anthesis-flower-note.png';a.click();URL.revokeObjectURL(url);},'image/png');}
async function copyNote(){const {name,note}=cardText();try{await navigator.clipboard.writeText(`${name}\n\n${note}\n\nWith love, always.`);showToast('Your note has been copied.');}catch{showToast('Clipboard access is not available in this browser.');}}

$$('.add-flower').forEach(b=>b.addEventListener('click',()=>addToBouquet(b.dataset.flower)));
$$('.picker-flower').forEach(b=>b.addEventListener('click',()=>addToBouquet(b.dataset.flower)));
$('#openBouquet').addEventListener('click',openDrawer);$('#closeBouquet').addEventListener('click',closeDrawer);$('#drawerScrim').addEventListener('click',closeDrawer);
$('#drawerItems').addEventListener('click',e=>{if(e.target.id==='startPicking')closeDrawer();});$('#goToStudio').addEventListener('click',()=>{closeDrawer();$('#make').scrollIntoView({behavior:reduced?'auto':'smooth'});});
$('#tourButton').addEventListener('click',startTour);$('#soundToggle').addEventListener('click',toggleSound);
$('#mobileMenu').addEventListener('click',()=>{const b=$('.topbar'),open=b.classList.toggle('menu-open');$('#mobileMenu').setAttribute('aria-expanded',String(open));});
$$('.top-actions a,.top-actions button').forEach(el=>el.addEventListener('click',()=>{$('.topbar').classList.remove('menu-open');$('#mobileMenu').setAttribute('aria-expanded','false');}));
$$('.ribbon-swatch').forEach(b=>b.addEventListener('click',()=>{ribbon=b.dataset.ribbon;$$('.ribbon-swatch').forEach(x=>x.classList.toggle('selected',x===b));$('#previewTie').style.setProperty('--ribbon',RIBBONS[ribbon]);}));
$('#giftNote').addEventListener('input',()=>$('#noteCount').textContent=`${$('#giftNote').value.length} / 180`);
$('#createCardButton').addEventListener('click',createCard);$('#downloadCard').addEventListener('click',downloadNoteCard);$('#copyCard').addEventListener('click',copyNote);
$('#clearBouquet').addEventListener('click',()=>{bouquet=[];renderBouquet();$('#giftNote').value='';$('#recipientName').value='';$('#noteCount').textContent='0 / 180';$('#studioFeedback').textContent='A fresh start. Choose your first bloom.';});
$('#closingCreate').addEventListener('click',()=>$('#make').scrollIntoView({behavior:reduced?'auto':'smooth'}));$('#flowersLink').addEventListener('click',()=>$('#rose').scrollIntoView({behavior:reduced?'auto':'smooth'}));
$('#noteDialog').addEventListener('click',e=>{if(e.target===$('#noteDialog'))$('#noteDialog').close();});$('#bouquetDrawer').addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer();});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#bouquetDrawer').classList.contains('open'))closeDrawer();});
function stopTour(){if(!tourTimer)return;clearInterval(tourTimer);tourTimer=null;$('#tourButton').innerHTML='Play tour <span class="nav-play">▶</span>'; }
window.addEventListener('wheel',stopTour,{passive:true});window.addEventListener('touchstart',stopTour,{passive:true});
canvas.addEventListener('pointerdown',e=>{pressPointer=e.pointerId;canvas.setPointerCapture?.(e.pointerId);bloomTarget=.04;dragStart={x:e.clientX,y:e.clientY};});
function releaseBloom(){if(pressPointer===null)return;pressPointer=null;bloomTarget=1;playChime(430,.12);}
canvas.addEventListener('pointerup',releaseBloom);canvas.addEventListener('pointercancel',releaseBloom);canvas.addEventListener('lostpointercapture',releaseBloom);
canvas.addEventListener('pointermove',e=>{if(!dragStart||!currentAssembly)return;const dx=e.clientX-dragStart.x;if(Math.abs(dx)>5){currentAssembly.rotation.y+=dx*.0006;dragStart={x:e.clientX,y:e.clientY};}});canvas.addEventListener('pointerup',()=>dragStart=null);canvas.addEventListener('pointercancel',()=>dragStart=null);
renderBouquet();setTheme('rose');initialiseThree();