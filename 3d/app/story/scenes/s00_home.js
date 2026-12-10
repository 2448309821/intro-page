// Winter bedroom: a luggage tag introduces the traveller before the camera rises to the snowy window.
import { THREE, B, loadBaked, applyCanvas, canvas, FONT, wrapText, path, seg, ease, lensFor, fitDistance } from '../kit.js';
import { skyArt, viewLayer } from './transition-art.js';

const meta = {
  "id": "home",
  "title": "2017年冬、黒竜江省の家",
  "screens": 2.2,
  "text": [
    "裴 元嘉",
    "東京都市大学大学院 情報専攻 修士1年",
    "2028年3月修了見込み"
  ],
  "links": [],
  "flashOut": "#ffffff", xOut: .08
};

export default {
  ...meta,
  async load(api) {
    const baked = await loadBaked('home');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#253b63');
    scene.environment = api.env; scene.environmentIntensity = .25;
    scene.add(baked.root);
    baked.root.traverse(o => {
      if (o.isMesh && o.name.startsWith('glass')) o.visible = false;
      if (o.isMesh && o.name.startsWith('VIEW')) o.material = new THREE.MeshBasicMaterial({map:o.material.emissiveMap || o.material.map, toneMapped:false});
    });
    const cal = canvas(680, 1000), c = cal.x;
    c.fillStyle = '#fff9ed'; c.fillRect(0,0,680,1000);
    c.fillStyle = '#a33132'; c.font = '700 180px '+FONT; c.textAlign='center'; c.fillText('2017',340,215);
    c.font='600 88px '+FONT; c.fillText('12',340,337);
    c.font='500 55px '+FONT; c.fillStyle='#303a43';
    for(let i=0;i<31;i++) c.fillText(String(i+1),75+88*((i+4)%7),445+90*Math.floor((i+4)/7));
    cal.commit(); applyCanvas(baked,'TEXT_calendar',cal.tex);
    const tag = canvas(1024,597), x=tag.x;
    applyCanvas(baked,'TEXT_tag',tag.tex);
    let last='';
    function draw(t) {
      const count = [.40,.51,.64].filter(a=>t>=a).length;
      if(last===count)return; last=count;
      x.fillStyle='#fdf9ee';x.fillRect(0,0,1024,597);
      x.strokeStyle='#caaf79';x.lineWidth=5;x.strokeRect(20,20,984,557);
      x.fillStyle='#1d293b';x.textBaseline='top';
      if(count>0){x.font='700 140px '+FONT;x.fillText(meta.text[0],47,36);}
      if(count>1){x.font='600 78px '+FONT;const k=meta.text[1].indexOf(' ');[meta.text[1].slice(0,k),meta.text[1].slice(k+1)].forEach((part,n)=>x.fillText(part,48,225+n*90));}   // break at the first space: 大学院 / 情報専攻 修士1年
      if(count>2){x.font='600 77px '+FONT;x.fillText(meta.text[2],48,475);}
      tag.commit();
    }
    const n = B(Math.sin(Math.PI/12),-Math.cos(Math.PI/12),0);
    const center=B(.3-.05*Math.cos(Math.PI/12)+.1385*Math.sin(Math.PI/12),-.35-.05*Math.sin(Math.PI/12)-.1385*Math.cos(Math.PI/12),.537);
    const snowPos = new Float32Array(720*3);
    const seeds = Array.from({length:720},(_,i)=>[Math.sin(i*15.13)*1.8, i*.619%3.2, 2.25+i*.317%5]);
    const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute('position',new THREE.BufferAttribute(snowPos,3));
    const flake=canvas(32,32),fx=flake.x,fg=fx.createRadialGradient(16,16,1,16,16,16);
    fg.addColorStop(0,'#fff');fg.addColorStop(.55,'rgba(255,255,255,.9)');fg.addColorStop(1,'rgba(255,255,255,0)');
    fx.fillStyle=fg;fx.fillRect(0,0,32,32);flake.commit();
    const snow=new THREE.Points(snowGeo,new THREE.PointsMaterial({map:flake.tex,color:0xffffff,size:.025,transparent:true,opacity:.86,depthWrite:false}));
    snow.frustumCulled=false;scene.add(snow);
    const cloud = viewLayer(scene, skyArt('snow'));
    let move,aspect=0;
    return {scene,update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;lensFor(camera,48,58);
        const d=fitDistance(camera,.054,.0315,camera.aspect<.8?1.10:1.55);
        const close=center.clone().addScaledVector(n,d);
        move=path([[0,B(.95,-2.9,1.6),B(.08,.4,.95)],[.3,B(.65,-1.5,1.2),center],[.4,close,center],[.75,close,center],[.81,B(.65,-1.12,1.25),B(.8,2.0,1.75)],[.90,B(.8,.85,1.8),B(.8,2.4,1.8)],[1,B(.8,5.5,2.1),B(.8,8,2.3)]]);
      }
      move(camera,t);draw(t);
      const now=performance.now()*.00055;
      seeds.forEach(([a,b,c],i)=>{snowPos[i*3]=a+.45+Math.sin(now+i)*.13;snowPos[i*3+1]=3.2-((b+now)%3.2);snowPos[i*3+2]=-c;});
      snowGeo.attributes.position.needsUpdate=true;
      const storm=ease(seg(t,.89,1));
      snow.material.size=.025+.055*storm;
      snowGeo.setDrawRange(0,240+Math.round(480*storm));
      cloud(camera,storm);
    }};
  }
};
