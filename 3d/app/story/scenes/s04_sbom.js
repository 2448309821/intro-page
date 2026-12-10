// Afternoon research desk: laptop records the undergraduate project, then the room warms towards dusk.
import { THREE,B,loadBaked,crispCanvas,canvas,FONT,path,propCamera,surfaceButton,seg,ease } from '../kit.js';

const meta = {
  "id": "sbom",
  "title": "学部の研究",
  "screens": 2.2,
  "text": [
    "学部の研究：ソフトウェアの部品表（SBOM）",
    "Pythonの703プロジェクトで、生成ツール4種を比較",
    "2026年 電子情報通信学会総合大会で発表"
  ],
  "links": [
    {
      "label": "研究の詳しい内容",
      "href": "projects/sbom.html"
    }
  ],
  "flashOut": "#f6c9a0",
  "xIn": .07,
  "xOut": .07
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('sbom'),scene=new THREE.Scene();
    scene.background=new THREE.Color('#e8ded1');scene.environment=api.env;scene.environmentIntensity=.25;scene.add(baked.root);
    const center=B(-.05,1.6466,.8476),normal=B(0,-.9659,.2588),up=B(0,.2588,.9659);
    const cv=canvas(1600,1000),x=cv.x;
    crispCanvas(baked,'TEXT_laptop',cv.tex);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
    const btn=surfaceButton(scene,meta.links[0],center.clone().addScaledVector(up,-.063).addScaledVector(normal,.0015),.145,.026,q);
    const warm=new THREE.DirectionalLight('#ffb775',0);warm.position.set(-3,2,4);scene.add(warm);
    const materials=new Set();baked.root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){if(m.lightMap)materials.add(m);}});
    let move,aspect=0,last=-1;
    return {scene,buttons:[btn],update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;
        // In: opens on the screen framed like the gate sign (match cut), then backs off to show the desk.
        const match=propCamera(camera,center,normal,.15,.105,1.04);
        const port=camera.aspect<.8, look=center.clone().addScaledVector(up,port?0:-.035);
        const mid=propCamera(camera,center,normal,.15,.105,port?1.10:1.75).addScaledVector(up,port?0:.02);
        // Out: pushes into the blank strip under the text until white fills the frame; the phone screen takes over.
        // Target: the empty right-hand margin beside the text lines (screen x ~1425 px, y ~670 px).
        const right=new THREE.Vector3().crossVectors(up,normal).normalize();
        const blank=center.clone().addScaledVector(right,.098).addScaledVector(up,-.031), tv=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
        const into=blank.clone().addScaledVector(normal,Math.min(.045/tv,.017/(tv*camera.aspect)));
        move=path([[0,match,center],[.24,mid,look],[.80,mid,look],[1,into,blank]]);
      }
      camera.fov=camera.aspect<.8?58:42;camera.near=.006;camera.updateProjectionMatrix();   // the exit push ends ~2.5 cm from the screen
      move(camera,t);
      const count=[.35,.49,.62].filter(a=>t>=a).length;
      if(last!==count){
        last=count;x.fillStyle='#fcfdff';x.fillRect(0,0,1600,1000);
        x.fillStyle='#1d3fae';x.fillRect(0,0,1600,32);x.fillRect(64,72,14,208);
        x.textBaseline='top';x.fillStyle='#172a42';
        if(count>0){x.font='700 100px '+FONT;x.fillText('学部の研究：',105,80,1410);x.fillText('ソフトウェアの部品表（SBOM）',105,200,1410);}
        x.strokeStyle='#cad4df';x.lineWidth=3;x.beginPath();x.moveTo(65,330);x.lineTo(1535,330);x.stroke();
        if(count>1){x.font='600 88px '+FONT;x.fillText('Pythonの703プロジェクトで、',74,365,1450);x.fillText('生成ツール4種を比較',74,468,1450);}
        if(count>2){x.font='600 88px '+FONT;x.fillText('2026年 電子情報通信学会',74,585,1450);x.fillText('総合大会で発表',74,688,1450);}
        cv.commit();
      }
      const k=ease(seg(t,.85,1));warm.intensity=k*.8;for(const m of materials)m.lightMapIntensity=4*Math.PI*(1-.45*k);
      const f=seg(t,.66,.72)*(1-seg(t,.80,.86));btn.setActive(f>.8,f);
    }};
  }
};
