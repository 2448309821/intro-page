// Team room: descend from three workstations to the four handwritten whiteboard notes.
import { THREE,B,loadBaked,applyCanvas,crispCanvas,canvas,CHALK,path,propCamera,surfaceButton,seg,ease } from '../kit.js';

const meta = {
  "id": "team",
  "title": "チームで",
  "screens": 2.4,
  "text": [
    "AVILEN インターン（3人）",
    "約20件で読み取り95%以上一致",
    "作業時間は手作業の約半分（小規模な自己評価）",
    "SDPBL：意見と優先課題をまとめる役"
  ],
  "links": [
    {
      "label": "チームでの経験を読む",
      "href": "index.html?view=page#teamwork"
    }
  ],
  "flashOut": "#000", xIn: .07
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('team'),scene=new THREE.Scene();
    scene.background=new THREE.Color('#e4e9ee');scene.environment=api.env;scene.environmentIntensity=.24;scene.add(baked.root);
    const colors=['#ffe27a','#ffb3c7','#a8d8ff','#bfeaa3'];
    const notes=meta.text.map((line,i)=>{
      const cv=canvas(750,750),x=cv.x;
      crispCanvas(baked,'TEXT_note'+(i+1),cv.tex);
      return {cv,line,color:colors[i]};
    });
    const board=canvas(1800,1100),bx=board.x;
    bx.fillStyle='#f4f5f3';bx.fillRect(0,0,1800,1100);
    bx.strokeStyle='#8392a3';bx.lineWidth=3;bx.beginPath();bx.moveTo(1000,150);bx.lineTo(1000,600);bx.moveTo(1270,150);bx.lineTo(1270,600);bx.stroke();
    board.commit();applyCanvas(baked,'TEXT_whiteboard',board.tex);
    const center=B(-.29,3.166,1.25),normal=B(0,-1,0);
    const btn=surfaceButton(scene,meta.links[0],B(-.29,3.146,.977),.38,.055);
    const lm=new Set();baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.lightMap)lm.add(m);});
    const noteMats=new Set();baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.name.startsWith('TEXT_note'))noteMats.add(m);});
    // The six fixtures share one baked material/mesh. Give each fixture a runtime
    // material group so its emissive panel can go out independently.
    const lamps=[], fixtures=[-1.5,1.5].flatMap(x=>[-1.3,.6,2.4].map(y=>B(x,y,0)));
    baked.root.updateMatrixWorld(true);
    baked.root.traverse(o=>{
      if(!o.isMesh||o.material.name!=='lamp')return;
      const g=o.geometry, pos=g.attributes.position, groups=fixtures.map(()=>[]);
      const indices=g.index, count=indices?indices.count:pos.count;
      const point=new THREE.Vector3(), sum=new THREE.Vector3();
      for(let i=0;i<count;i+=3){
        const tri=[0,1,2].map(j=>indices?indices.getX(i+j):i+j);sum.set(0,0,0);
        tri.forEach(j=>sum.add(point.fromBufferAttribute(pos,j)));
        sum.multiplyScalar(1/3).applyMatrix4(o.matrixWorld);
        let nearest=0,best=Infinity;
        fixtures.forEach((p,j)=>{const d=(p.x-sum.x)**2+(p.z-sum.z)**2;if(d<best){best=d;nearest=j;}});
        groups[nearest].push(...tri);
      }
      const material=o.material, flat=groups.flat();
      g.setIndex(flat);g.clearGroups();
      let start=0;
      o.material=groups.map((group,i)=>{
        const m=material.clone();g.addGroup(start,group.length,i);start+=group.length;
        lamps.push({m,emissive:m.emissiveIntensity});if(m.lightMap)lm.add(m);return m;
      });
    });
    let last=-1,move,aspect=0;
    return {scene,buttons:[btn],update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;const close=propCamera(camera,center,normal,.242,.305,camera.aspect<.8?1.07:1.10);
        move=path([[0,B(.2,-.12,3.04),B(0,.35,.60)],[.23,B(1.25,.40,3.04),B(0,.35,.60)],[.32,B(.4,2.4,1.7),center],[.4,close,center],[.88,close,center],[1,close,center]]);
      }
      camera.fov=(camera.aspect<.8?58:42)+(1-ease(seg(t,.23,.4)))*(camera.aspect<.8?50:17);
      camera.updateProjectionMatrix();
      move(camera,t);
      const count=[.40,.49,.59,.69].filter(a=>t>=a).length;
      if(count!==last){
        last=count;notes.forEach(({cv,line,color},i)=>{
          const x=cv.x;x.fillStyle=color;x.fillRect(0,0,750,750);
          if(i<count){
            x.fillStyle='#1f2a3a';x.strokeStyle='#1f2a3a';x.lineWidth=2.4;x.textBaseline='middle';x.textAlign='center';
            const breaks=[['AVILEN','インターン（3人）'],['約20件で','読み取り95%以上','一致'],['作業時間は','手作業の約半分','（小規模な自己評価）'],['SDPBL：','意見と優先課題を','まとめる役']];
            const rows=breaks[i].join('').replace(/\s/g,'')===line.replace(/\s/g,'')?breaks[i]:[line];
            rows.forEach((row,j)=>{
              let size=i===2&&j===2?77:(j===0?146:125);
              x.font='600 '+size+'px '+CHALK;
              const width=x.measureText(row).width;if(width>674){size*=674/width;x.font='600 '+size+'px '+CHALK;}
              const y=375+(j-(rows.length-1)/2)*167;
              x.strokeText(row,375,y);x.fillText(row,375,y);
            });
          }cv.commit();
        });
      }
      const k=lamps.length ? lamps.reduce((sum,{m,emissive},i)=>{
        const off=ease(seg(t,.88+i*.10/lamps.length,.88+(i+1)*.10/lamps.length));
        m.emissiveIntensity=emissive*(1-off);return sum+off;
      },0)/lamps.length : ease(seg(t,.88,1));
      for(const m of lm)m.lightMapIntensity=4*Math.PI*(1-.99*k);
      scene.environmentIntensity=.24*(1-.99*k);
      for(const m of noteMats)m.color.setScalar(1-.99*k);
      const f=seg(t,.74,.77)*(1-seg(t,.90,1));btn.setActive(f>.8,f);
    }};
  }
};
