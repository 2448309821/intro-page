// Night desk: three tool windows appear on the monitor, then the camera turns towards dawn.
import { THREE,B,loadBaked,canvas,crispCanvas,FONT,path,lensFor,fitDistance,surfaceButton,seg,ease } from '../kit.js';
import { skyArt } from './transition-art.js';

const meta = {
  "id": "night",
  "title": "研究室と自分のための道具",
  "screens": 2.4,
  "text": [
    "LabSchedule　研究室のアンケート9件・回答161件",
    "VisionAuto2　画面操作の自動化",
    "CharaTab / CharaDesk　新規タブ拡張とデスクトップアプリ"
  ],
  "links": [
    {
      "label": "制作物を見る",
      "href": "index.html?view=page#development"
    }
  ],
  "flashOut": "#ffd7a8", xOut: .07
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('night'),scene=new THREE.Scene();
    scene.background=new THREE.Color('#0d1b38');scene.environment=api.env;scene.environmentIntensity=.045;scene.add(baked.root);
    baked.root.traverse(o=>{if(o.isMesh&&o.name.startsWith('glass'))o.visible=false;});
    const sky=baked.objects.SKY,moon=baked.objects.MOON;
    const night=new THREE.Color('#0d1b38'),dawn=new THREE.Color('#ffc69b');
    const skyCv=canvas(1024,768),sx=skyCv.x;
    const skyMaterial=new THREE.MeshBasicMaterial({map:skyCv.tex,toneMapped:false});
    if(sky)sky.material=skyMaterial;
    if(moon){moon.material=new THREE.MeshBasicMaterial({color:'#f5efd9',toneMapped:false,transparent:true,depthWrite:false});moon.position.x-=.18;}
    const lm=new Set();baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.lightMap)lm.add(m);});
    const bulbMats=new Set();baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.name==='lamp_bulb')bulbMats.add(m);});
    const sunrise=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:skyArt('dawn'),transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));
    sunrise.material.map.repeat.set(5,5);sunrise.material.map.offset.set(-2,-2);
    sunrise.position.copy(B(-1,1.83,1.50));scene.add(sunrise);
    let skyKey=-1;
    function dawnSky(k){
      const n=Math.round(k*80);if(n===skyKey)return;skyKey=n;
      const mix=(a,b)=>new THREE.Color(a).lerp(new THREE.Color(b),k).getStyle();
      const g=sx.createLinearGradient(0,0,0,768);
      g.addColorStop(0,mix('#071126','#153b68'));g.addColorStop(.37,mix('#0c1c37','#365c88'));
      g.addColorStop(.50,mix('#15233d','#d49bb0'));g.addColorStop(.64,mix('#1d2c44','#ffc087'));g.addColorStop(1,mix('#17243b','#f8ca7c'));
      sx.fillStyle=g;sx.fillRect(0,0,1024,768);
      const glow=sx.createRadialGradient(575,472,5,575,472,135);
      glow.addColorStop(0,'rgba(255,231,170,'+(.92*k)+')');glow.addColorStop(.14,'rgba(255,183,111,'+(.63*k)+')');glow.addColorStop(1,'rgba(255,156,112,0)');
      sx.fillStyle=glow;sx.fillRect(0,0,1024,768);
      sx.fillStyle=mix('#132137','#716376');
      for(let i=0;i<17;i++){
        const px=i*65-18,h=18+(i*23%38),y=532-h,w=40+(i*17%30);
        sx.fillRect(px,y,w,768-y);
      }
      sx.fillStyle=mix('#0a1427','#3e3c49');
      for(let i=0;i<20;i++){
        const px=i*61-12,h=15+(i*37%37),y=538-h,w=42+(i*19%35);
        sx.beginPath();sx.moveTo(px,y+12);
        if(i%4===0){sx.lineTo(px,y);sx.lineTo(px+w,y);}else{sx.lineTo(px+w*.42,y);sx.lineTo(px+w,y+12);}
        sx.lineTo(px+w,768);sx.lineTo(px,768);sx.closePath();sx.fill();
      }skyCv.commit();
    }
    const dawnLight=new THREE.DirectionalLight('#ffd0a4',0);dawnLight.position.set(-1,3,-4);scene.add(dawnLight);
    const center=B(.5,1.3885,1.075),normal=B(0,-1,0),cv=canvas(1600,900),x=cv.x;
    crispCanvas(baked,'TEXT_monitor',cv.tex);
    const btn=surfaceButton(scene,meta.links[0],center.clone().add(B(0,-.002,-.137)),.24,.044);
    let move,aspect=0,last='';
    function draw(t){
      const progress=[.40,.52,.64].map(a=>ease(seg(t,a,a+.065)));
      const key=progress.map(v=>v.toFixed(2)).join();if(key===last)return;last=key;
      const bg=x.createLinearGradient(0,0,1600,900);bg.addColorStop(0,'#0b182c');bg.addColorStop(1,'#31475e');x.fillStyle=bg;x.fillRect(0,0,1600,900);
      meta.text.forEach((line,i)=>{
        const k=progress[i];if(!k)return;
        const [title,...desc]=line.split('　'),y=36+i*218,left=42+i*54,w=1430,h=238;
        x.save();x.translate(left+w/2,y+h/2);x.scale(k,k);x.translate(-w/2,-h/2);
        x.shadowColor='rgba(0,0,0,.47)';x.shadowBlur=20;x.shadowOffsetY=12;
        x.fillStyle='#fcfdff';x.beginPath();x.roundRect(0,0,w,h,16);x.fill();
        x.shadowColor='transparent';
        x.fillStyle=['#dce8f7','#d7eee6','#eae4f6'][i];x.beginPath();x.roundRect(0,0,w,78,[16,16,0,0]);x.fill();
        ['#ee7b78','#efbc5b','#64c599'].forEach((color,j)=>{x.fillStyle=color;x.beginPath();x.arc(30+j*40,39,11,0,Math.PI*2);x.fill();});
        x.fillStyle='#182940';x.font='700 68px '+FONT;x.textBaseline='middle';x.fillText(title,158,40,w-185);
        x.fillStyle='#172d44';x.font='600 74px '+FONT;x.fillText(desc.join('　'),35,146,w-70);
        x.restore();
      });cv.commit();
    }
    return {scene,buttons:[btn],update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;lensFor(camera,42,74);const close=center.clone().addScaledVector(normal,fitDistance(camera,.306,.177,camera.aspect<.8?1.06:1.18));
        const windowCenter=B(-1,1.66,1.50),distance=.55;
        const h=2*(distance+.17)*Math.tan(camera.fov*Math.PI/360);
        sunrise.scale.set(5*h*camera.aspect,5*h,1);
        const mobile=camera.aspect<.8;
        move=path([[0,mobile?B(.75,-1.55,1.65):B(1.35,-1.55,1.6),mobile?B(.70,1.2,1.25):B(.1,1.2,1)],[.07,mobile?B(.75,-1.55,1.65):B(1.35,-1.55,1.6),mobile?B(.70,1.2,1.25):B(.1,1.2,1)],[.18,B(.8,.35,1.35),center],[.30,close,center],[.85,close,center],[.91,B(.2,.35,1.45),B(-1.15,1.6,1.6)],[.98,windowCenter.clone().add(B(0,-distance,0)),windowCenter],[1,windowCenter.clone().add(B(0,-distance,0)),windowCenter]]);
      }
      lensFor(camera,42,74);
      move(camera,t);draw(t);
      const k=ease(seg(t,.85,1));dawnSky(k);dawnLight.intensity=k*.85;
      const on=ease(seg(t,.025,.065));
      for(const m of lm)m.lightMapIntensity=4*Math.PI*(.68+.1*k)*on;
      for(const m of bulbMats)m.emissiveIntensity=7*on;
      scene.environmentIntensity=.045*on;
      sunrise.visible=t>.91;sunrise.material.opacity=ease(seg(t,.91,1));
      if(moon){moon.material.opacity=1-ease(seg(t,.85,.94));moon.visible=t<.94;}
      scene.background.copy(night).lerp(dawn,k).multiplyScalar(on);
      const f=seg(t,.74,.79)*(1-seg(t,.87,.94));btn.setActive(f>.8,f);
    }};
  }
};
