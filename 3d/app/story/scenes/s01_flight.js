// Passenger airliner with a rolling cloud deck and two story clouds.
import { THREE, loadModel, canvas, FONT, lensFor, seg, ease, fitDistance } from '../kit.js';
import { skyArt, daySkyArt, viewLayer } from './transition-art.js';

const meta = {
  "id": "flight",
  "title": "2017年、日本へ",
  "screens": 2.2,
  "text": [
    "2017　黒竜江省から日本へ",
    "日本語は、ゼロから"
  ],
  "links": [],
  "flashOut": "#ffffff", xIn: .08, xOut: .08
};

// Fractal density and softly shaded cloud sprites, rather than opaque primitive spheres.
function cloudTexture(seed, wide=false) {
  const cv=canvas(512,256),x=cv.x,im=x.createImageData(512,256);
  const fract=n=>n-Math.floor(n);
  const hash=(a,b)=>fract(Math.sin(a*127.1+b*311.7+seed*91.3)*43758.5453);
  const noise=(a,b)=>{
    const ix=Math.floor(a),iy=Math.floor(b),u=ease(fract(a)),v=ease(fract(b));
    const lerp=(a,b,k)=>a+(b-a)*k;
    return lerp(lerp(hash(ix,iy),hash(ix+1,iy),u),lerp(hash(ix,iy+1),hash(ix+1,iy+1),u),v);
  };
  const fbm=(a,b)=>.53*noise(a,b)+.28*noise(a*2.13,b*2.13)+.13*noise(a*4.31,b*4.31)+.06*noise(a*8.7,b*8.7);
  const lobes=Array.from({length:wide?13:10},(_,i)=>{
    const a=-.76+i*1.52/(wide?12:9);
    return [a, -.05+hash(i,3)*.31, .23+hash(i,4)*.18, .38+hash(i,5)*.26];
  });
  for(let j=0;j<256;j++)for(let i=0;i<512;i++){
    const u=(i/511-.5)*2,v=(j/255-.5)*2;
    let density=0;
    for(const [cx,cy,rx,ry] of lobes){
      const d=((u-cx)/rx)**2+((v-cy)/ry)**2;
      density=Math.max(density,Math.exp(-d*1.8));
    }
    const n=fbm(u*7.5+12,v*6.5+9),detail=fbm(u*18+34,v*15+20);
    const edge=1-Math.max(0,Math.abs(u)-.82)*5;
    const a=ease(Math.max(0,Math.min(1,(density+(n-.5)*.33-.075)/.30)))*Math.max(0,edge);
    const base=Math.max(0,Math.min(1,(v+.35)*.78)),shadow=base*(.18+.18*(1-detail));
    const light=1-shadow-(1-n)*.055;
    const idx=(j*512+i)*4;
    im.data[idx]=Math.min(255,light*255+6);
    im.data[idx+1]=Math.min(255,light*255+12);
    im.data[idx+2]=Math.min(255,light*255+24);
    im.data[idx+3]=Math.round(a*255);
  }
  x.putImageData(im,0,0);cv.tex.flipY=true;cv.commit();return cv.tex;
}

export default {
  ...meta,
  async load(api) {
    const scene = new THREE.Scene();
    scene.environment=api.env; scene.environmentIntensity=.7;
    const sky = canvas(32,512), s=sky.x, gradient=s.createLinearGradient(0,0,0,512);
    gradient.addColorStop(0,'#4c8fcb');gradient.addColorStop(.45,'#a3d5ef');gradient.addColorStop(1,'#f4f9ff');
    s.fillStyle=gradient;s.fillRect(0,0,32,512);sky.tex.flipY=true;sky.commit();scene.background=sky.tex;
    const aircraft=await loadModel('airliner');scene.add(aircraft);
    const sun=new THREE.DirectionalLight('#fff3da',3);sun.position.set(15,25,30);scene.add(sun,new THREE.HemisphereLight('#d6eaff','#adc1d0',1.2));
    const cloudGeo=new THREE.PlaneGeometry(1,1);
    const rand=i=>((Math.sin(i*123.79+2)*43758.5453)%1+1)%1;
    const textures=[cloudTexture(3),cloudTexture(8),cloudTexture(14)];
    const deck=new THREE.Group(), puffs=[];
    for(let i=0;i<155;i++){
      const z=rand(i+75)*200-150, far=Math.max(0,-z/150);
      const material=new THREE.MeshBasicMaterial({map:textures[i%3],color:new THREE.Color('#ffffff').lerp(new THREE.Color('#d4e7f4'),far*.63),transparent:true,depthWrite:false,toneMapped:false});
      const puff=new THREE.Mesh(cloudGeo,material),w=19+rand(i+81)*29;
      puff.position.set(rand(i)*230-115,-13-rand(i+34)*10,z);
      puff.scale.set(w,w*(.26+rand(i+99)*.22),1);deck.add(puff);puffs.push(puff);
    }
    scene.add(deck);
    const storyCloud=cloudTexture(19,true);
    const clouds=meta.text.map((line,i)=>{
      const group=new THREE.Group(), cv=canvas(1600,600), x=cv.x;
      x.fillStyle='#152942';x.textAlign='center';x.textBaseline='middle';x.font='700 '+(i===0?158:180)+'px '+FONT;
      const parts=i===0?line.split('　'):[line];
      parts.forEach((l,j)=>x.fillText(l,800,315+(j-(parts.length-1)/2)*174,1430));
      cv.tex.flipY=true;cv.commit();
      const puff=new THREE.Mesh(new THREE.PlaneGeometry(28,12),new THREE.MeshBasicMaterial({map:storyCloud,transparent:true,depthWrite:false,toneMapped:false}));
      puff.renderOrder=10;group.add(puff);
      const text=new THREE.Mesh(new THREE.PlaneGeometry(23,8.625),new THREE.MeshBasicMaterial({map:cv.tex,transparent:true,toneMapped:false,depthWrite:false}));
      text.position.z=.15;text.renderOrder=11;group.add(text);scene.add(group);return group;
    });
    const mist=viewLayer(scene,skyArt('snow')), skyMatch=viewLayer(scene,await daySkyArt());
    return {scene,update(t,{camera}){
      lensFor(camera,42,58);
      const mobile=camera.aspect<.8;
      const d=mobile?99:48;
      aircraft.position.set((t-.5)*7,mobile?-4:-2,0);aircraft.rotation.z=.035*Math.sin(t*Math.PI*2);aircraft.rotation.x=.018*Math.sin(t*Math.PI);
      const enter=ease(seg(t,0,.12)), exit=ease(seg(t,.88,1));
      camera.position.set(mobile?27:23,d*(.25+.16*(1-enter)),d*(.75+.25*enter));
      camera.lookAt(0,(mobile?4:3)+d*(.48*(1-enter)+1.1*exit),0);
      deck.position.x=-((performance.now()*.00085)%14);
      puffs.forEach(p=>p.quaternion.copy(camera.quaternion));
      const ahead=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion), up=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion), right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
      clouds.forEach((g,i)=>{
        const a=.15+i*.30,b=.45+i*.30;
        const rise=ease(seg(t,a,a+.07)),leave=ease(seg(t,b-.055,b));
        g.visible=t>=a&&t<b;g.quaternion.copy(camera.quaternion);
        const depth=mobile?48:33, vh=2*depth*Math.tan(camera.fov*Math.PI/360),vw=vh*camera.aspect;
        g.scale.setScalar(vw*(mobile?.94:.72)/28);
        g.position.copy(camera.position).addScaledVector(ahead,depth).addScaledVector(up,vh*(mobile?.21:.265)).addScaledVector(right,(1-rise)*vw*.55-leave*vw*.55);
      });
      mist(camera,1-enter); skyMatch(camera,exit);
    }};
  }
};
