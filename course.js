import * as T from 'three';
import {tower,goldStar} from './sky.js';

const pitch=.215, height=-4.22, depth=10;
const laneWidth = aspect => Math.min(3.55,aspect*2.83);

export function createCourse(scene,sky) {
  const track=new T.Group();
  scene.add(track);
  track.rotation.x=pitch;

  // Pool a fixed set of objects so a long run never builds up discarded meshes.
  const star=goldStar();
  const roofs=[0xff4569,0x8852f4,0xff713f].map(tower);
  function copy(template){
    const object=template.clone();
    track.add(object);
    return object;
  }
  const rows=Array.from({length:18},(_,i)=>({
    star:copy(star), towers:[copy(roofs[Math.floor(i/3)%3]),copy(roofs[(Math.floor(i/3)+1)%3])]
  }));

  const letterTextures = new Map();
  function letterTexture(letter) {
    if (letterTextures.has(letter)) return letterTextures.get(letter);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#a45ad5';
    ctx.beginPath();
    ctx.roundRect(9, 17, 238, 232, 44);
    ctx.fill();
    ctx.fillStyle = '#fff9de';
    ctx.beginPath();
    ctx.roundRect(9, 4, 238, 227, 44);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#c38ae9';
    ctx.stroke();
    ctx.font = '700 166px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#47347e';
    ctx.fillText(letter, 128, 110, 183);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    letterTextures.set(letter, texture);
    return texture;
  }
  const letterTiles = Array.from({ length: 3 }, () => {
    const tile = new T.Sprite(new T.SpriteMaterial({ fog: false }));
    track.add(tile);
    return tile;
  });

  const islands=Array.from({length:6},(_,i)=>copy(i%2?sky.right:sky.left));
  const clouds=Array.from({length:48},()=>copy(sky.clouds));
  const dots = new T.InstancedMesh(new T.SphereGeometry(1,8,5),
    new T.MeshBasicMaterial({color:0xffffff,opacity:.69,transparent:true,depthWrite:false}),4*27);
  dots.frustumCulled=false;
  track.add(dots);
  const transform=new T.Object3D();

  function update(game,aspect,t,progress) {
    track.visible=progress>0;
    if(!track.visible) return;
    const w=laneWidth(aspect);
    const scale=w/3.55;
    const spacing=.53+.47*scale;
    track.position.y=-14*(1-progress);
    const distance=game.distance;
    for(let i=0;i<rows.length;i++){
      const {star,towers}=rows[i];
      const row=game.rows[i];
      if (!row || row.tiles) {
        star.visible = false;
        towers.forEach(tower => tower.visible = false);
        continue;
      }
      const z=-depth-row.z*spacing;
      const visible = z<-2 && row.z<78;
      star.visible=visible && row.star!==null && !row.passed;
      if(star.visible){
        star.scale.setScalar(.59*scale);
        star.position.set(w*row.star,height+Math.sin(t*4+row.z*.24)*.092*scale,z);
        star.rotation.y=.45*Math.sin(t*3.8+row.z*.2);
        star.rotation.z=.12*Math.cos(t*2.83+row.z*.18);
      }
      towers.forEach((mesh,j)=>{
        mesh.visible=visible && row.blocked[j]!==undefined;
        if(mesh.visible){
          mesh.position.set(w*row.blocked[j],height-.12*scale,z);
          mesh.scale.set(scale,scale,scale);
        }
      });
    }
    const letters = game.rows[0];
    letterTiles.forEach((tile, i) => {
      tile.visible = Boolean(letters?.tiles);
      if (!tile.visible) return;
      const map = letterTexture(letters.tiles[i]);
      if (tile.material.map !== map) {
        tile.material.map = map;
        tile.material.needsUpdate = true;
      }
      tile.position.set(w * (i - 1), height + 0.95 * scale, -depth - letters.z * spacing);
      tile.scale.setScalar(w * 0.83);
    });

    for(let i=0;i<dots.count;i++){
      const x=(i%4-1.5)*w;
      const z=(Math.floor(i/4)*2.6-distance%2.6)*spacing;
      transform.position.set(x,height-1.32*scale, -depth+4*spacing-z);
      transform.scale.set(.062*scale,.044*scale,.35*spacing);
      transform.updateMatrix();
      dots.setMatrixAt(i,transform.matrix);
    }
    dots.instanceMatrix.needsUpdate=true;

    for(let i=0;i<clouds.length;i++){
      const mesh=clouds[i];
      const d=(i*17.3-distance%80+80)%80;
      const s=(4.1+2*Math.sin(i*1.78)) * (.7+.3*scale);
      const side = i%2 ? -1 : 1;
      const below = i%3===0;
      mesh.scale.set(s*1.45,s*.77,s*1.42);
      mesh.position.set(below?Math.cos(i)*5:side*(2.1*w+s*1.28+Math.abs(Math.sin(i))*6),
        below?height-3.2-s:height-1.9+Math.sin(i*4.8)*2.4,-d);
    }
    for(let i=0;i<islands.length;i++){
      const mesh=islands[i],d=(i*17+8-distance%102+102)%102;
      const s=(i%3===1?1.65:1.19)*(.7+.3*scale);
      mesh.scale.setScalar(s);
      mesh.position.set((i%2?-1:1)*(2.45*w+3*s),height+Math.sin(i*5+t*.45)*1.6,-d);
      if(mesh.children[0])mesh.children[0].rotation.z=-t*.88;
    }
  }
  function pose(aspect,x){
    const width=laneWidth(aspect);
    return {
      x:width*x,
      y:height*Math.cos(pitch)+depth*Math.sin(pitch),
      z:height*Math.sin(pitch)-depth*Math.cos(pitch),
      size:width*.147
    };
  }
  const projected = new T.Vector3();
  function pickLetterLane(camera, clientX, width) {
    let nearest = null, distance = Infinity;
    letterTiles.forEach((tile, i) => {
      if (!track.visible || !tile.visible) return;
      tile.getWorldPosition(projected).project(camera);
      const gap = Math.abs(clientX - (projected.x + 1) * width / 2);
      if (gap < distance) {
        nearest = i - 1;
        distance = gap;
      }
    });
    return nearest;
  }
  return {update,pose,pickLetterLane};
}
