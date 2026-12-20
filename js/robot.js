
const textureLoader = new THREE.TextureLoader();
const texturaMetal = textureLoader.load('images/metal.jpg');
const texturaOro = textureLoader.load('images/oro.jpg');

const entorno = new THREE.CubeTextureLoader()
  .setPath('images/cubemap/')
  .load([
    'px.jpg', 'nx.jpg',
    'py.jpg', 'ny.jpg',
    'pz.jpg', 'nz.jpg'
  ]);

function crearRobot() {
  const robot = new THREE.Group(); robot.name = 'robot';
    const materiales = {
    metal: new THREE.MeshLambertMaterial({map: texturaMetal}),
    juntas: new THREE.MeshPhongMaterial({map: texturaOro, shininess: 100, specular: 0x888888}),
    pinza: new THREE.MeshPhongMaterial({map: texturaMetal, shininess: 80}),
    rotula: new THREE.MeshPhongMaterial({
      color: 0xffffff,
      envMap: entorno,
      combine: THREE.MixOperation,
      reflectivity: 0.8,
      shininess: 100
    }),
  };

  function pieza(nombre, geometria, material, padre, x=0, y=0, z=0) {
    const m = new THREE.Mesh(geometria, material);
    m.name = nombre; m.position.set(x,y,z);
    m.castShadow = true; m.receiveShadow = true; padre.add(m); return m;
  }

  const base = pieza('base', new THREE.CylinderGeometry(50,50,15,40), materiales.metal, robot,0,7.5,0);
  const brazo = new THREE.Group(); brazo.name='brazo';
  brazo.position.y=27.5; base.add(brazo);
  brazo.rotation.z=Math.PI/8;
  const eje=pieza('eje',new THREE.CylinderGeometry(20,20,18,32),materiales.juntas,brazo);
  eje.rotation.x=Math.PI/2;
  pieza('esparrago',new THREE.BoxGeometry(18,120,12),materiales.metal,brazo,0,60,0);
  pieza('rotula',new THREE.SphereGeometry(20,32,24),materiales.rotula,brazo,0,120,0);
  const antebrazo=new THREE.Group(); antebrazo.name='antebrazo';
  antebrazo.position.y=120; brazo.add(antebrazo);
  antebrazo.rotation.z=-Math.PI/4;
  pieza('disco',new THREE.CylinderGeometry(22,22,6,32),materiales.metal,antebrazo,0,3,0);
  const nervios=new THREE.Group(); nervios.name='nervios'; antebrazo.add(nervios);
  for(const x of [-8,8]) for(const z of [-8,8])
    pieza(`nervio_${x}_${z}`,new THREE.BoxGeometry(4,80,4),materiales.metal,nervios,x,46,z);
  const mano=pieza('mano',new THREE.CylinderGeometry(15,15,40,32),materiales.juntas,antebrazo,0,86,0);
  mano.geometry.rotateX(Math.PI/2);

  const dedo=new THREE.Group(); dedo.name='pinzaIz';
  pieza('soporte',new THREE.BoxGeometry(19,20,4),materiales.pinza,dedo,9.5,0,0);
  pieza('cuna',crearCuna(),materiales.pinza,dedo);
  dedo.position.set(8,0,12); mano.add(dedo);
  const otro=dedo.clone(); otro.name='pinzaDe'; otro.position.z=-12;
  dedo.rotation.x=Math.PI; mano.add(otro);
  return { robot, base, brazo, antebrazo, mano, materiales };
}

function crearCuna() {
  const v=[
    [19,-10,-2],[19,10,-2],[19,10,2],[19,-10,2],
    [38,-5,0],[38,5,0],[38,5,2],[38,-5,2]
  ];
  const caras=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[1,2,6,5],[0,4,7,3]];
  const posiciones=[],normales=[],uvs=[];
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  for(const cara of caras) {
    const a=new THREE.Vector3(...v[cara[0]]), b=new THREE.Vector3(...v[cara[1]]), c=new THREE.Vector3(...v[cara[2]]);
    const n=new THREE.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize();
    for(const i of [0,1,2,0,2,3]) {
      posiciones.push(...v[cara[i]]); normales.push(n.x,n.y,n.z); uvs.push(...uv[i]);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(posiciones,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normales,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
