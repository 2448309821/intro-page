// Sunrise boarding gate: the ticket lifts from the suitcase and turns to face the reader.
import { THREE,B,loadBaked,crispCanvas,canvas,FONT,path,lensFor,fitDistance,surfaceButton,seg,ease } from '../kit.js';
import { skyArt } from './transition-art.js';

const meta = {
  "id": "departure",
  "title": "次の出発",
  "screens": 2.2, xIn: .07,
  "text": [
    "搭乗者　裴 元嘉",
    "出発　2028年4月",
    "行き先：未定（ご連絡をお待ちしています）"
  ],
  "links": [
    {
      "label": "紹介ページを開く",
      "href": "index.html?view=page"
    },
    {
      "label": "連絡先",
      "href": "index.html?view=page#contact"
    }
  ]
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('departure'),scene=new THREE.Scene();
    scene.environment=api.env;scene.environmentIntensity=.38;scene.add(baked.root);
    const sky=await new THREE.TextureLoader().loadAsync(new URL('../../assets/departure_sky.webp',import.meta.url).href);
    const warmSky=canvas(2048,1024),wx=warmSky.x;
    wx.drawImage(sky.image,0,0,2048,1024);
    const gradient=wx.createLinearGradient(0,0,0,1024);
    gradient.addColorStop(0,'rgba(72,128,176,.38)');gradient.addColorStop(.31,'rgba(174,174,202,.36)');
    gradient.addColorStop(.48,'rgba(255,177,111,.73)');gradient.addColorStop(.53,'rgba(255,211,143,.88)');gradient.addColorStop(1,'rgba(122,129,147,.40)');
    wx.fillStyle=gradient;wx.fillRect(0,0,2048,1024);warmSky.tex.flipY=true;warmSky.tex.mapping=THREE.EquirectangularReflectionMapping;warmSky.commit();scene.background=warmSky.tex;
    const glow=canvas(256,256),gx=glow.x,rg=gx.createRadialGradient(128,128,0,128,128,128);
    rg.addColorStop(0,'#fff5d4');rg.addColorStop(.10,'#fff4ce');rg.addColorStop(.15,'rgba(255,220,151,.90)');rg.addColorStop(.4,'rgba(255,174,99,.28)');rg.addColorStop(1,'rgba(255,143,80,0)');
    gx.fillStyle=rg;gx.fillRect(0,0,256,256);glow.tex.flipY=true;glow.commit();
    const sunDisk=new THREE.Sprite(new THREE.SpriteMaterial({map:glow.tex,transparent:true,toneMapped:false,depthWrite:false}));sunDisk.position.copy(B(-65,115,9));sunDisk.scale.set(18,18,1);scene.add(sunDisk);
    const sun=new THREE.DirectionalLight('#ffd09a',1.25);sun.position.set(-25,9,-45);scene.add(sun,new THREE.HemisphereLight('#e6ecff','#b7a184',.10));
    const sunrise=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:skyArt('dawn'),transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));
    sunrise.material.map.repeat.set(8,8);sunrise.material.map.offset.set(-3.5,-3.5);
    sunrise.position.copy(B(-1.90,3.30,1.98));scene.add(sunrise);
    baked.root.traverse(o=>{
      if(o.isMesh&&o.name.startsWith('glass'))o.material=new THREE.MeshBasicMaterial({color:'#daecff',transparent:true,opacity:.045,depthWrite:false});
      if(o.isMesh)for(const m of [].concat(o.material))if(m.lightMap){m.envMapIntensity=.04;m.lightMapIntensity=4*Math.PI*1.40;}
    });
    const sign=canvas(1250,320);
    sign.x.fillStyle='#17334e';sign.x.fillRect(0,0,1250,320);sign.x.fillStyle='#fff';sign.x.font='700 172px '+FONT;sign.x.textAlign='center';sign.x.fillText('GATE',625,225);sign.commit();
    crispCanvas(baked,'TEXT_gate',sign.tex);
    const ticket=baked.objects.BOARDING_PASS,base=ticket.position.clone(),cv=canvas(1800,800),x=cv.x;
    crispCanvas(baked,'TEXT_pass',cv.tex);
    const paper=canvas(1800,800),px=paper.x;
    px.fillStyle='#fcf8ed';px.fillRect(0,0,1800,800);
    for(let i=0;i<10000;i++){
      const a=(Math.sin(i*27.37)*43758.55)%1,b=(Math.sin(i*39.17)*24637.38)%1;
      px.fillStyle=i%3?'rgba(141,111,77,.035)':'rgba(255,255,255,.45)';px.fillRect((a+1)%1*1800,(b+1)%1*800,1+i%3,1);
    }
    const btns=[
      surfaceButton(ticket,meta.links[0],new THREE.Vector3(-.057,-.029,.0025),.067,.0135),
      surfaceButton(ticket,meta.links[1],new THREE.Vector3(.0125,-.029,.0025),.067,.0135,null,'#38536d')
    ];
    const final=B(.25,-.9,1.29);
    let move,aspect=0,last=-1;
    return {scene,buttons:btns,update(t,{camera}){
      const mobile=camera.aspect<.8, scaleY=mobile?4.9:4.1;
      if(aspect!==camera.aspect){
        aspect=camera.aspect;lensFor(camera,42,58);
        const d=fitDistance(camera,.10*3.5,.04*scaleY,mobile?1.065:1.20);
        const close=final.clone().add(B(0,-d,0));
        const look=final.clone().add(B(0,0,mobile?.10:0));
        const windowCenter=B(-1.90,3.10,1.98);
        const startFov=mobile?73:53, distance=.55*(.075/.045)*Math.tan((mobile?74:42)*Math.PI/360)/Math.tan(startFov*Math.PI/360);
        const h=2*(distance+.20)*Math.tan(startFov*Math.PI/360);
        sunrise.scale.set(8*h*camera.aspect,8*h,1);
        const windowView=windowCenter.clone().add(B(0,-distance,0));
        move=path([[0,windowView,windowCenter],[.025,windowView,windowCenter],[.12,B(.45,-4.0,1.8),B(.25,2.7,1.28)],[.18,B(.65,-2.5,1.45),B(.25,-.8,.91)],[.30,B(.28,-2.0,1.26),base],[.45,close,look],[1,close,look]]);
      }
      const wide=1-ease(seg(t,.18,.45));
      camera.fov=(mobile?58:42)+wide*(mobile?15:11);camera.updateProjectionMatrix();
      move(camera,t);
      sunrise.visible=t<.07;sunrise.material.opacity=1-ease(seg(t,.025,.07));
      const k=ease(seg(t,.30,.45));ticket.position.lerpVectors(base,final,k);
      ticket.rotation.set(0,-.27*(1-k),.12*(1-k));
      ticket.scale.set(1+2.5*k,1+(scaleY-1)*k,1+2.5*k);
      const count=[.45,.56,.67].filter(a=>t>=a).length;
      if(last!==count){
        last=count;x.drawImage(paper.c,0,0);
        x.fillStyle='#172e49';x.fillRect(0,0,1800,120);
        x.fillStyle='#ffffff';x.font='700 78px '+FONT;x.textBaseline='middle';x.fillText('BOARDING PASS  搭乗券',55,60,1250);
        x.font='600 43px '+FONT;x.fillText('BOARDING PASS',1390,60,350);
        x.fillStyle='#f0eadf';x.fillRect(1350,120,450,680);
        x.strokeStyle='#a8a99d';x.lineWidth=5;x.setLineDash([17,16]);x.beginPath();x.moveTo(1350,6);x.lineTo(1350,792);x.stroke();x.setLineDash([]);
        x.fillStyle='#24374a';x.textBaseline='top';
        const fields=meta.text.slice(0,2).map(line=>line.split('　'));
        fields.forEach(([label,value],i)=>{
          if(count<=i)return;const left=i===0?58:665;
          x.fillStyle='#657280';x.font='600 47px '+FONT;x.fillText(label,left,150,590);
          x.fillStyle='#172e49';x.font='700 97px '+FONT;x.fillText(value,left,216,620);
        });
        x.strokeStyle='#c5c2b8';x.lineWidth=3;x.beginPath();x.moveTo(55,351);x.lineTo(1290,351);x.stroke();
        if(count>2){
          const split=meta.text[2].indexOf('（');
          x.fillStyle='#172e49';x.font='700 105px '+FONT;x.fillText(meta.text[2].slice(0,split),58,372,1240);
          x.font='600 70px '+FONT;x.fillText(meta.text[2].slice(split),58,497,1240);
        }
        // Decorative, non-encoded barcode and tear-off stub.
        x.fillStyle='#263b53';let bx=1390;
        for(let i=0;i<70&&bx<1750;i++){const w=2+(i*17%8);x.fillRect(bx,264,w,285);bx+=w+3+(i%4);}
        x.strokeStyle='#b9b6aa';x.lineWidth=3;x.strokeRect(1390,178,355,420);
        cv.commit();
      }
      const f=seg(t,.72,.78);btns.forEach(b=>b.setActive(f>.8,f));
    }};
  }
};
