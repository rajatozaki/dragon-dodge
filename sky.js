import * as T from 'three';

const clay = new T.MeshPhongMaterial({ vertexColors: true, shininess: 16, specular: 0x15131c });
const PI = Math.PI;
const sphere = new T.SphereGeometry(1, 18, 12);
const cube = new T.BoxGeometry();


// Bake each little landscape into a single colored mesh. Repeated scenery shares geometry.
function model() {
  const positions = [], normals = [], colors = [], indices = [];
  function add(geometry, color, x, y, z, width = 1, height = 1, depth = 1, angle = 0) {
    const start = positions.length / 3;
    const transformed = geometry.clone().scale(width,height,depth).rotateZ(angle).translate(x,y,z);
    const c = new T.Color(color);
    const {position,normal} = transformed.attributes;
    for (let i=0; i<position.count; i++) {
      positions.push(position.getX(i),position.getY(i),position.getZ(i));
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      colors.push(c.r,c.g,c.b);
    }
    if (geometry.index) for (const i of geometry.index.array) indices.push(i+start);
    else for (let i=0; i<position.count; i++) indices.push(start+i);
  }
  const ball = (...args) => add(sphere, ...args);
  const box = (...args) => add(cube, ...args);
  const tube = (color,x,y,z,top,base,h,sides=24) =>
    add(new T.CylinderGeometry(top,base,h,sides),color,x,y,z);
  function mesh(material = clay) {
    const shape = new T.BufferGeometry();
    shape.setIndex(indices);
    shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    shape.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    return new T.Mesh(shape,material);
  }
  return {add,ball,box,tube,mesh};
}

function turret(p,x,y,z,r,h,roof,flag = true) {
  const top = y+h;
  p.tube(0xffefd2,x,y+h/2,z,r,r*1.06,h);
  p.tube(0xffba82,x,top-r*.29,z,1.1*r,r,.23*r);
  p.tube(0xfff1dc,x,top-.11*r,z,1.12*r,r*1.12,r*.21);
  p.tube(roof,x,top+.83*r,z,.055*r,1.38*r,1.86*r);
  p.ball(roof,x,top-.05*r,z,1.38*r,.16*r,1.38*r);
  p.ball(0xffc633,x,top+1.79*r,z,.16*r,.16*r,.16*r);
  if (flag) {
    p.tube(0xe9914d,x,top+2.22*r,z,.041*r,.048*r,r,10);
    p.add(new T.ConeGeometry(.34,1.12,12),0xff4060,x+.53*r,top+2.5*r,z,r,r,r*.19,-PI/2+.09);
    p.ball(0xffcb49,x,top+2.78*r,z,.09*r,.09*r,.09*r);
  }
  for (const s of [0,-.8,.8]) {
    p.ball(0x685283,x+r*Math.sin(s),top-r*1.01,z+r*Math.cos(s),.18*r,.35*r,.18*r);
  }
}
function tree(p,x,y,z,s,c) {
  p.tube(0xb66550,x,y+s*.36,z,.06*s,.11*s,.81*s,10);
  p.ball(c,x,y+s,z,.41*s,.71*s,.42*s,.02*x);
  p.ball(0xe6ff95,x-.13*s,y+1.35*s,z+.295*s,.065*s,.124*s,.06*s,-.24);
}
function isle(castle) {
  const p = model();
  p.tube(0xbb7390,0,-.99,0,2.31,.45,2.02,11);
  p.ball(0x46bb8b,0,-.19,0,2.55,.64,1.99);
  p.ball(0x9be445,0,.07,0,2.47,.51,2);
  for(let i=0;i<10;i++){
    const x = Math.cos(i*2.4);
    p.ball(i%2?0xd88675:0x9a6490,x*(1.16+i%3*.19),-.76-i%2*.19,Math.sin(i*2.4)*1.17,.69,.96-i%3*.1,.53);
  }
  if(castle) {
    turret(p,-.23,.35,-.46,.62,2.64,0x9363ea);
    p.box(0xffdfbc,-.24,1,.09,2.11,1.34,1);
    for(let i=-2;i<=2;i++)p.box(0xfff3db,i*.41-.24,1.73,.1,.25,.3,1);
    turret(p,-1.18,.31,.18,.436,1.52,0xff5183);
    turret(p,.76,.36,.15,.47,1.69,0xff5183);
    p.ball(0xb76256,-.24,.64,.57,.32,.53,.14);
    p.ball(0x703b79,-.24,1.44,.56,.123,.14,.11);
    tree(p,1.68,.27,.01,.8,0x1fd690);
    tree(p,-1.89,.22,.18,.6,0x4bcfa0);
  } else {
    p.tube(0xffe1ba,.29,1.26,0,.47,.83,1.88);
    p.tube(0xff5361,.29,2.55,0,.07,.85,.97);
    p.ball(0xfe5c77,.29,2.12,0,.854,.096,.854);
    p.ball(0x86516b,.29,.74,.75,.185,.33,.088);
    tree(p,-1.04,.35,.21,1.22,0x21c49c);
    tree(p,-1.71,.31,.03,.83,0x4edb53);
    tree(p,1.49,.31,.04,1.44,0xff8bab);
    tree(p,1.91,.21,.42,.73,0x28ce87);
  }
  for(let i=0;i<12;i++){
    const x=Math.sin(i*4.83)*2.04, z=1.53*Math.sqrt(1-x*x/5);
    const size=.22+i%4*.057;
    p.ball([0x67d536,0x3bce94,0xb1ed47][i%3],x,.32,z,size,size*.87,size);
    if(i%2)p.ball(i%4===1?0xff75a1:0xffeb88,x,.35+size*.51,z+size*.76,.09,.09,.09);
  }
  const island = p.mesh();
  if(!castle) {
    const sails=model();
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      sails.box(0xbf754c,-Math.sin(a)*.73,Math.cos(a)*.73,0,.08,1.48,.08,a);
      sails.box(0xfff9de,-Math.sin(a)*.95,Math.cos(a)*.95,.03,.32,1.03,.08,a);
    }
    sails.ball(0xffac23,0,0,.1,.21,.21,.17);
    const rotor=sails.mesh();
    rotor.position.set(.29,1.93,.86);
    island.add(rotor);
  }
  return island;
}

function balloon(c) {
  const p=model();
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    p.ball(i%2?0xfff4d9:c,Math.cos(a)*.61,0,Math.sin(a)*.61,.37,1.12,.37);
  }
  p.ball(c,0,0,0,.85,1.147,.85);
  p.tube(0xffab4f,0,-.93,0,.56,.29,.57);
  for(const s of [-1,1])p.box(0x95677b,s*.23,-1.46,0,.046,.68,.044,-s*.1);
  p.tube(0xd8814a,0,-1.85,0,.34,.28,.47,12);
  p.tube(0xffb439,0,-1.64,0,.39,.39,.12,12);
  return p.mesh();
}
function cloud() {
  const p=model();
  p.ball(0xfffeff,-.87,.02,0,.68,.57,.63);
  p.ball(0xfffeff,-.21,.32,-.1,.93,.87,.81);
  p.ball(0xfdfcff,.61,.15,0,.72,.68,.61);
  p.ball(0xfffeff,1.14,-.05,0,.46,.43,.54);
  p.ball(0xffffff,.06,-.08,.4,1.16,.47,.61);
  const puff=p.mesh(new T.MeshBasicMaterial({vertexColors:true}));
  const {color,normal}=puff.geometry.attributes;
  const shade=new T.Color(0xb3d7f8), bright=new T.Color(0xfffffd);
  for(let i=0;i<color.count;i++){
    const lit=T.MathUtils.smoothstep(normal.getY(i)-.27*normal.getX(i),-.98,.42);
    const c=shade.clone().lerp(bright,lit);
    color.setXYZ(i,c.r,c.g,c.b);
  }
  return puff;
}

export function createSky(scene) {
  const backdrop = new T.Group();
  scene.add(backdrop);
  const clouds=cloud(), left=isle(true), right=isle(false);
  const objects=[];
  // Normalized positions keep the islands framing the dragon at different screen shapes.
  function place(mesh,x,y,size,d,sway=0) {
    backdrop.add(mesh);
    objects.push({mesh,x,y,size,d,sway,phase:objects.length*1.83});
  }
  place(left,.121,.63,.073,19,.012);
  place(right,.88,.65,.068,17,.014);
  place(balloon(0xff568a),.858,.33,.047,21,.024);
  place(balloon(0xff873e),.228,.331,.026,28,.026);
  place(clouds.clone(),.033,.258,.082,24,.02);
  place(clouds.clone(),.979,.204,.097,27,.024);
  place(clouds.clone(),.31,.532,.027,36,.018);
  place(clouds.clone(),.733,.479,.041,32,.018);
  place(clouds.clone(),.027,.785,.065,14,.013);
  place(clouds.clone(),.962,.791,.057,14,.018);

  // Faraway cotton clouds and a bank of bigger puffs sweeping across the foreground.
  for(let i=0;i<16;i++){
    const f=i/15;
    place(clouds.clone(),f,.667+Math.sin(i*2.4)*.046,.082+Math.sin(i*4)*.029,48+i%3*5,.009);
  }
  for(let i=0;i<13;i++){
    const f=i/12;
    place(clouds.clone(),f,.892-.125*Math.pow(f*2-1,2)+.025*Math.cos(i*5.23),.136+.021*Math.sin(i*3.7),31+i%3*3,.012);
  }
  for(let i=0;i<9;i++){
    const f=i/8;
    place(clouds.clone(),f,1.115-.14*Math.pow(f*2-1,2),.166+.02*Math.sin(i*2.7),12+i%2*2,.016);
  }
  function update(t,aspect,flight) {
    backdrop.visible = flight<1;
    if (!backdrop.visible) return;
    const narrow = Math.min(1,aspect/1.53);
    for (const o of objects) {
      const {mesh,x,y,size,d,sway,phase}=o;
      const height = .849*d;
      const wide = mesh===left||mesh===right;
      const stretch = !wide && d>=31 ? Math.max(1,aspect/1.7) : 1;
      const drift = Math.sin(phase + t*.47);
      const u=(x-.5)*(1+flight*.92+(wide?(1-narrow)*.093:0));
      const py=y + (wide ? (1-narrow)*.12 : 0) + drift*sway;
      mesh.position.set((u*aspect+Math.cos(phase+t*.3)*sway*narrow)*height,
        (.5-py+(.5-y)*flight*.9)*height,-d);
      mesh.scale.setScalar(size*height*(d>=31||d<=13 ? 1 : narrow*.86+.14)*(1+flight*.23));
      mesh.scale.x*=stretch;
      mesh.rotation.z=drift*(wide?.02:.036);
      mesh.rotation.y=wide?Math.sin(t*.35+phase)*.133:Math.cos(t*.51+phase)*.24;
      if(wide) mesh.rotation.x=.155;
      if(aspect<1.45 && (d===21||d===28))mesh.position.y-=height*.049;
    }
    right.children[0].rotation.z=-t*.68;
  }
  return {update,clouds,left,right};
}

export function tower(color) {
  const p=model();
  turret(p,0,-6,0,.82,6.2,color);
  for(let i=1;i<5;i++)p.tube(0xffce9b,0,-i*1.14,0,.88,.88,.12);
  return p.mesh();
}

export function goldStar() {
  const shape=new T.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    const radius=i%2?.47:.87;
    const x=Math.sin(a)*radius,y=Math.cos(a)*radius;
    if(!i)shape.moveTo(x,y);
    else shape.lineTo(x,y);
  }
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.17,bevelThickness:.14,bevelSize:.13,bevelSegments:4});
  const mesh=new T.Mesh(geo,[
    new T.MeshBasicMaterial({color:0xffe439}),
    new T.MeshPhongMaterial({color:0xff9c0c,shininess:55})
  ]);
  const glint = new T.Mesh(sphere,new T.MeshBasicMaterial({color:0xfffaba}));
  glint.scale.set(.056,.15,.04);
  glint.position.set(-.166,.225,.318);
  glint.rotation.z=-.5;
  mesh.add(glint);
  return mesh;
}
