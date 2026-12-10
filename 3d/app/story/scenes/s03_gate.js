// Spring school gate: the standing sign rotates through the three school stages.
import { THREE, B, loadBaked, canvas, crispCanvas, FONT, path, propCamera, seg, ease } from '../kit.js';
import { petalCurtain } from './transition-art.js';

const meta = {
  "id": "gate",
  "title": "日本の高校・大学へ",
  "screens": 2.4,
  "text": [
    "2019　相模原弥栄高等学校",
    "2022　東京都市大学 情報工学部 情報科学科",
    "2026　同大学院 総合理工学研究科 情報専攻"
  ],
  "links": [],
  "flashOut": "#f3efe8",
  "xOut": .07, xIn: .06
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('gate'), scene=new THREE.Scene();
    scene.background=new THREE.Color('#b2d8ee');scene.environment=api.env;scene.environmentIntensity=.25;scene.add(baked.root);
    const sky=await new THREE.TextureLoader().loadAsync(new URL('../../assets/gate_sky.webp',import.meta.url).href);
    sky.mapping=THREE.EquirectangularReflectionMapping;sky.colorSpace=THREE.SRGBColorSpace;scene.background=sky;
    const sun=new THREE.DirectionalLight('#fff2df',.95);sun.position.set(-6,8,4);scene.add(sun,new THREE.HemisphereLight('#f3f5ff','#c9b0a6',.42));
    baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.name==='sakura_blossoms'){m.color.set('#f9e0e6');m.envMapIntensity=1.5;}});
    const faceRows=[['相模原弥栄高等学校'],['東京都市大学','情報工学部 情報科学科'],['同大学院','総合理工学研究科 情報専攻']];
    const faces=meta.text.map((line,i)=>{
      const cv=canvas(1480,1080),x=cv.x;
      x.fillStyle='#f8fafb';x.fillRect(0,0,1480,1080);
      x.strokeStyle='#2b4d75';x.lineWidth=8;x.strokeRect(35,35,1410,1010);
      const [year,rest]=line.split('　');
      x.fillStyle='#17314f';x.textAlign='center';x.font='700 214px '+FONT;x.fillText(year,740,306);
      x.fillRect(250,374,980,6);
      x.textAlign='center';x.textBaseline='middle';x.font='700 128px '+FONT;
      faceRows[i].forEach((row,j)=>x.fillText(row,740,650+(j-(faceRows[i].length-1)/2)*160,1300));cv.commit();return cv;
    });
    const sign=baked.objects.SIGN;
    const center=B(-2,-1.0695,1.43), normal=B(0,-1,0);
    const tex=canvas(64,64),x=tex.x;x.fillStyle='#f8b6cd';x.beginPath();x.ellipse(32,32,14,28,.6,0,Math.PI*2);x.fill();tex.commit();
    const p=new Float32Array(180*3),geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(p,3));
    const petals=new THREE.Points(geo,new THREE.PointsMaterial({map:tex.tex,color:'#ffffff',size:.075,transparent:true,alphaTest:.15,depthWrite:false}));
    petals.frustumCulled=false;scene.add(petals);
    const seed=Array.from({length:180},(_,i)=>[Math.sin(i*1.99)*6,i*.337%5,-9+i*.741%14]);
    const curtain=petalCurtain(scene);
    let move,aspect=0,last=-1;
    return {scene,update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;const close=propCamera(camera,center,normal,.762,.565,1.22);
        // End on the sign face framed exactly like the laptop screen that opens the next scene (match cut).
        const match=propCamera(camera,center,normal,.762,.565,1.04);
        move=path([[0,B(.4,-17,1.6),B(0,0,2.4)],[.2,B(.3,-9,1.6),B(-1.2,0,1.7)],[.34,close,center],[.80,close,center],[1,match,center]]);
      }
      camera.fov=camera.aspect<.8?58:42;camera.updateProjectionMatrix();
      move(camera,t);
      const a=ease(seg(t,.49,.57)),b=ease(seg(t,.64,.72));
      sign.rotation.y=Math.PI*(a+b);
      const key=b>.5?2:a>.5?1:0;
      if(key!==last){last=key;crispCanvas(baked,'TEXT_signA',faces[key===1?0:key].tex);crispCanvas(baked,'TEXT_signB',faces[key===0?1:key===1?1:2].tex);}
      const now=performance.now()*.00045;seed.forEach(([a,b,c],i)=>{p[i*3]=a+Math.sin(now+i)*.6;p[i*3+1]=5-(b+now)%5;p[i*3+2]=-c+Math.sin(now*.8+i)*.3;});geo.attributes.position.needsUpdate=true;
      curtain(camera,.5+.5*seg(t,0,.12));
    }};
  }
};
