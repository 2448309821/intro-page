// Graduate research lab: an opening door, rolling suitcase, blinking rack, and the research monitor.
import { THREE,B,loadBaked,crispCanvas,canvas,FONT,MONO,path,propCamera,surfaceButton,seg,ease,lensFor,fitDistance } from '../kit.js';

const meta = {
  "id": "lab",
  "title": "大学院の研究",
  "screens": 2.8,
  "text": [
    "✓ パッチの適用",
    "✓ 報告された入力",
    "✓ 既存のテスト",
    "✓ 長い入力の処理時間",
    "✓ 普段の動作",
    "本当に完了？",
    "生成AIが作ったパッチを、仕組みが確かめる研究"
  ],
  "links": [
    {
      "label": "体験してみる（約5分）",
      "href": "projects/vex-play.html"
    },
    {
      "label": "研究の詳しい内容",
      "href": "projects/vex.html"
    }
  ],
  "flashOut": "#f4f6f8", xIn: .07, xOut: .07
};

export default {
  ...meta,
  async load(api) {
    const baked=await loadBaked('lab'),scene=new THREE.Scene();
    scene.background=new THREE.Color('#e4e9ee');scene.environment=api.env;scene.environmentIntensity=.20;scene.add(baked.root);
    const fill=new THREE.DirectionalLight('#e5ecff',.42);fill.position.set(3,4,0);scene.add(fill);
    const door=baked.objects.DOOR,sc=baked.objects.SUITCASE,leds=baked.objects.LEDS;
    const home=sc.position.clone(),doorAngle=door.rotation.y;
    const shadowCv=canvas(128,128),sx=shadowCv.x,radial=sx.createRadialGradient(64,64,8,64,64,64);
    radial.addColorStop(0,'rgba(26,20,16,.50)');radial.addColorStop(.55,'rgba(26,20,16,.26)');radial.addColorStop(1,'rgba(26,20,16,0)');
    sx.fillStyle=radial;sx.fillRect(0,0,128,128);shadowCv.tex.flipY=true;shadowCv.commit();
    const shadow=new THREE.Mesh(new THREE.PlaneGeometry(.57,.40),new THREE.MeshBasicMaterial({map:shadowCv.tex,transparent:true,depthWrite:false,toneMapped:false}));
    shadow.rotation.x=-Math.PI/2;scene.add(shadow);
    const lm=[];leds.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))lm.push(m);});
    const center=B(.80,1.55,1.15),n=B(0,-1,0),cv=canvas(1600,1050),x=cv.x;
    crispCanvas(baked,'TEXT_monitor',cv.tex);
    baked.root.traverse(o=>{if(o.isMesh&&o.name==='lab_window')o.material=new THREE.MeshBasicMaterial({color:'#dae9fb',toneMapped:false});});
    const btns=[
      surfaceButton(scene,meta.links[0],center.clone().add(B(-.148,-.002,-.174)),.285,.047),
      surfaceButton(scene,meta.links[1],center.clone().add(B(.148,-.002,-.174)),.285,.047,null,'#38506b')
    ];
    let move,aspect=0,last=-1;
    return {scene,buttons:btns,update(t,{camera}){
      if(aspect!==camera.aspect){
        aspect=camera.aspect;const close=propCamera(camera,center,n,.32,.21,camera.aspect<.8?1.08:1.20);
        lensFor(camera,62,78);
        const caseCenter=B(-1.5,-2.46,.46),caseView=caseCenter.clone().add(B(0,-fitDistance(camera,.22,.46,1.22),0));
        move=path([[0,caseView,caseCenter],[.025,caseView,caseCenter],[.12,B(-1.55,-3.36,1.0),B(-1.5,-2.43,.50)],[.21,B(-1.55,-1.2,1.65),B(-1.10,-.2,.65)],[.26,B(-.65,-1.0,1.65),B(-1.0,1.35,1.06)],[.30,B(-.6,-.42,1.6),B(.7,1.5,1.05)],[.42,close,center],[.92,close,center],[.96,B(.8,.55,2.1),B(.7,1.3,.75)],[1,B(.8,.9,2.73),B(.8,1.25,.65)]]);
      }
      const wide=1-ease(seg(t,.28,.42))+ease(seg(t,.92,1));
      camera.fov=(camera.aspect<.8?58:42)+wide*(camera.aspect<.8?8:10)+(1-ease(seg(t,.15,.23)))*(camera.aspect<.8?12:10)+ease(seg(t,.92,1))*(camera.aspect<.8?42:7);
      camera.updateProjectionMatrix();
      move(camera,t);
      door.rotation.y=doorAngle+ease(seg(t,.08,.17))*Math.PI*.52;
      const travel=ease(seg(t,.12,.30));sc.position.copy(home).add(B(travel*.95,travel*2.7,0));sc.rotation.z=Math.sin(travel*13)*.035*Math.sin(travel*Math.PI);
      shadow.position.set(sc.position.x,.006,sc.position.z);
      const follow=ease(seg(t,.12,.16))*(1-ease(seg(t,.21,.26)));
      if(follow>0){
        const roomView=camera.quaternion.clone();
        camera.lookAt(sc.position.clone().add(B(0,0,.49)));
        camera.quaternion.slerp(roomView,1-follow);
      }
      lm.forEach((m,i)=>{m.emissiveIntensity=.55+1.45*(Math.sin(performance.now()*.003+i*2)>0?1:0);});
      const count=[.42,.49,.55,.61,.68,.74,.80].filter(a=>t>=a).length;
      if(last!==count){
        last=count;x.fillStyle='#0d1117';x.fillRect(0,0,1600,1050);x.fillStyle='#1e2933';x.fillRect(0,0,1600,56);
        ['#ff7777','#e8c46f','#67d7a4'].forEach((col,i)=>{x.fillStyle=col;x.beginPath();x.arc(30+i*40,28,10,0,Math.PI*2);x.fill();});
        x.textBaseline='top';x.font='500 55px '+MONO+', '+FONT;
        meta.text.slice(0,5).forEach((line,i)=>{if(count>i){x.fillStyle='#54e69b';x.fillText('✓',75,85+i*66);x.fillStyle='#d4e9df';x.fillText(line.slice(2),146,85+i*66,1370);}});
        if(count>5){x.font='700 77px '+FONT;x.fillStyle='#ff737a';x.fillText(meta.text[5],76,430);}
        if(count>6){x.font='700 119px '+FONT;x.fillStyle='#ffffff';x.fillText('生成AIが作ったパッチを、',76,545,1450);x.fillText('仕組みが確かめる研究',76,689,1450);}
        cv.commit();
      }
      const f=seg(t,.84,.88)*(1-seg(t,.93,.99));btns.forEach(b=>b.setActive(f>.8,f));
    }};
  }
};
