import { THREE, canvas, ease } from '../kit.js';

const random = i => {
  const n = Math.sin(i * 127.1 + 19.3) * 43758.5453;
  return n - Math.floor(n);
};

// A camera-facing layer sized in viewport units, independent of the scene's lens.
export function viewLayer(scene, tex) {
  const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false; mesh.renderOrder = 100; scene.add(mesh);
  return (camera, opacity) => {
    mesh.visible = opacity > 0; material.opacity = opacity;
    const h = 2 * Math.tan(camera.fov * Math.PI / 360);
    mesh.scale.set(h * camera.aspect, h, 1);
    if (tex.userData.keepAspect) {
      const ratio = tex.image.width / tex.image.height;
      tex.repeat.set(Math.min(1,camera.aspect/ratio),Math.min(1,ratio/camera.aspect));
      tex.offset.set((1-tex.repeat.x)/2,(1-tex.repeat.y)/2);
    }
    mesh.quaternion.copy(camera.quaternion);
    mesh.position.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
  };
}

export function skyArt(kind) {
  const cv = canvas(1024, 768), x = cv.x;
  const gradient = x.createLinearGradient(0, 0, 0, 768);
  const stops = kind === 'snow' ? ['#dbe5ef', '#f5f8fb', '#e4edf5']
    : kind === 'dawn' ? ['#537da8', '#d99fb5', '#ffce93'] : ['#75b3df', '#b9dcf2', '#e8f4fc'];
  stops.forEach((c,i) => gradient.addColorStop(i / 2, c));
  x.fillStyle = gradient; x.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 85; i++) {
    const xx = random(i + 20) * 1120 - 48, yy = (kind === 'snow' ? random(i + 190) : .24 + random(i + 190) * .65) * 768;
    const r = 35 + random(i + 310) * 110;
    x.save(); x.translate(xx, yy); x.scale(1, .40);
    const g = x.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0, kind === 'dawn' ? 'rgba(255,226,207,.30)' : 'rgba(255,255,255,.70)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(-r,-r,r*2,r*2); x.restore();
  }
  if (kind === 'dawn') {
    const g = x.createRadialGradient(620,485,3,620,485,190);
    g.addColorStop(0,'#fff4ca'); g.addColorStop(.12,'#ffe5ab'); g.addColorStop(1,'rgba(255,184,108,0)');
    x.fillStyle=g; x.fillRect(0,0,1024,768);
  }
  cv.tex.flipY = true; cv.tex.userData.keepAspect = true; cv.commit(); return cv.tex;
}

// Reuse the existing photographed spring sky, cropped above its horizon.
export async function daySkyArt() {
  const source=await new THREE.TextureLoader().loadAsync(new URL('../../assets/gate_sky.webp',import.meta.url).href);
  const cv=canvas(1024,576);
  cv.x.filter='brightness(1.38) saturate(1.23)';
  cv.x.drawImage(source.image,520,30,900,430,0,0,1024,576);
  source.dispose();
  cv.tex.flipY=true;cv.tex.userData.keepAspect=true;cv.commit();return cv.tex;
}

// The same petal curtain on both sides, advancing continuously through the seam.
export function petalCurtain(scene) {
  const cv = canvas(1280, 720), x = cv.x, layer = viewLayer(scene, cv.tex);
  cv.tex.flipY = true;
  const sprites=['#ed9ebb','#f7c7d8','#e9a2bd'].map(color=>{
    const c=document.createElement('canvas');c.width=c.height=128;
    const s=c.getContext('2d');s.translate(64,64);
    const g=s.createLinearGradient(0,-62,0,62);g.addColorStop(0,'#fff2f6');g.addColorStop(1,color);
    s.fillStyle=g;s.beginPath();s.moveTo(0,-62);s.bezierCurveTo(12,-38,52,-62,43,0);
    s.bezierCurveTo(28,42,0,62,-16,32);s.bezierCurveTo(-52,0,-38,-44,0,-62);s.fill();
    return c;
  });
  let key='';
  return (camera, progress) => {
    const density = 1 - Math.abs(progress * 2 - 1);
    if (density <= 0) { layer(camera, 0); return; }
    const W=Math.round(720*camera.aspect), H=720, next=W+':'+progress.toFixed(3);
    if(key!==next){
      key=next;if(cv.c.width!==W)cv.c.width=W;
      x.clearRect(0,0,W,H);
      const cell=Math.min(44,W/11),cols=Math.ceil(W/cell),rows=Math.ceil(H/cell);
      const offset=(progress-.5)*W*1.65;
      for(let i=0;i<(cols+2)*(rows+2)*2;i++){
        const j=i%((cols+2)*(rows+2)), pass=Math.floor(i/((cols+2)*(rows+2)));
        const xx=(j%(cols+2)-.5+random(i+20)*.55+pass*.45)*cell;
        const yy=(Math.floor(j/(cols+2))-.5+random(i+220)*.55+pass*.45)*cell;
        const size=cell*(1.7+random(i+420)*1.1);
        x.save();x.translate(xx+offset,yy+Math.sin(i)*offset*.10);
        x.rotate(random(i+820)*6.28+progress*2);x.globalAlpha=ease(density);
        x.drawImage(sprites[i%3],-size/2,-size/2,size,size);x.restore();
      }
      cv.commit();
    }
    layer(camera, 1);
  };
}
