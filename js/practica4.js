(function () {
  const contenedor=document.querySelector('#escena');
  try {
    const escena=new THREE.Scene();
    escena.background=new THREE.Color(0x101c2c);
    const camara=new THREE.PerspectiveCamera(45,1,1,5000);
    camara.position.set(330,260,380);
    const renderer=new THREE.WebGLRenderer({antialias:true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    contenedor.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label','Robot');
    const controles=new THREE.OrbitControls(camara,renderer.domElement);
    controles.target.set(0,128,0); controles.enableDamping=true;
    controles.minDistance=150; controles.maxDistance=1200; controles.maxPolarAngle=Math.PI/2-0.02;
    controles.update();

    const camaraCenital = new THREE.OrthographicCamera(
    -260, 260,
    260, -260, 
    1, 5000
    );

    let anchoVista, altoVista, ladoMiniatura;

    camaraCenital.position.set(0, 600, 0);

    
    
    camaraCenital.up.set(0, 0, -1);
    camaraCenital.lookAt(0, 0, 0);

    
    const textureLoader = new THREE.TextureLoader();
    const texturaSuelo = textureLoader.load('images/ground.jpg');
    texturaSuelo.wrapS = THREE.RepeatWrapping;
    texturaSuelo.wrapT = THREE.RepeatWrapping;
    texturaSuelo.repeat.set(20, 20);

    const suelo=new THREE.Mesh(
      new THREE.PlaneGeometry(1000,1000),
      new THREE.MeshLambertMaterial({map: texturaSuelo}),
      );
    suelo.name='suelo'; suelo.rotation.x=-Math.PI/2; suelo.receiveShadow=true; escena.add(suelo);
    const {robot, base, brazo, antebrazo, mano, materiales} = crearRobot();
    escena.add(robot);
    const izquierda = mano.getObjectByName('pinzaIz');
    const derecha = mano.getObjectByName('pinzaDe');
    const grados = THREE.MathUtils.degToRad;
    const boton = document.querySelector('#animar');
    let animacion = null;

    function parar() {
      animacion = null;
      boton.textContent = 'Animar';
    }

    function barra(nombre, min, max, inicial, aplicar, unidad = '°') {
      const etiqueta = document.createElement('label');
      const valor = document.createElement('output');
      const entrada = document.createElement('input');
      Object.assign(entrada, {type:'range', min, max, step:0.1});
      etiqueta.append(nombre, valor, entrada);
      document.querySelector('#giros').append(etiqueta);

      function cambiar(n) {
        entrada.value = n;
        valor.textContent = entrada.value + unidad;
        aplicar(entrada.valueAsNumber);
      }

      entrada.oninput = () => {
        parar();
        cambiar(entrada.valueAsNumber);
      };
      cambiar(inicial);
      return {entrada, cambiar};
    }

    const barras = [
      barra('Base Y', -180, 180, 0, v => base.rotation.y = grados(v)),
      barra('Brazo Z', -45, 45, 22.5, v => brazo.rotation.z = grados(v)),
      barra('Antebrazo Y', -180, 180, 0, v => antebrazo.rotation.y = grados(v)),
      barra('Antebrazo Z', -90, 90, -45, v => antebrazo.rotation.z = grados(v)),
      barra('Pinza Z', -40, 220, 0, v => mano.rotation.z = grados(v)),
      barra('Apertura', 0, 15, 10, v => {
        izquierda.position.z = 2 + v;
        derecha.position.z = -2 - v;
      }, '')
    ];

    document.querySelector('#alambrico').onchange = e => {
      for (const material of Object.values(materiales)) {
        material.wireframe = e.target.checked;
      }
    };

    boton.onclick = () => {
      if (animacion) return parar();
      const inicio = barras.map(b => b.entrada.valueAsNumber);
      animacion = {
        tiempo: performance.now(),
        poses: [
          inicio,
          [35, -35, 0, -70, 25, 15],
          [35, -35, 0, -70, 25, 0],
          [35, 0, 15, -45, 45, 0],
          [-70, 0, -15, -45, 45, 0],
          [-70, -35, 0, -70, 25, 0],
          [-70, -35, 0, -70, 25, 15],
          inicio
        ]
      };
      boton.textContent = 'Detener';
    };

    function animar(t) {
      if (!animacion) return;
      const {tiempo, poses} = animacion;
      const paso = Math.max(0, (t - tiempo) / 900);
      const i = Math.floor(paso);
      if (i >= poses.length - 1) {
        barras.forEach((b,j) => b.cambiar(poses[0][j]));
        parar();
        return;
      }
      const f = (1 - Math.cos(Math.PI * (paso - i))) / 2;
      barras.forEach((b,j) => b.cambiar(THREE.MathUtils.lerp(poses[i][j], poses[i+1][j], f)));
    }

    const teclas = new Set();
    window.addEventListener('keydown', e => {
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      teclas.add(e.key);
    });
    window.addEventListener('keyup', e => teclas.delete(e.key));
    window.addEventListener('blur', () => teclas.clear());

    const avance = new THREE.Vector3();
    const anterior = new THREE.Vector3();
    const reloj = new THREE.Clock();

    function mover() {
      const dt = Math.min(reloj.getDelta(), 0.1);
      avance.set(teclas.has('ArrowRight') - teclas.has('ArrowLeft'), 0,
                 teclas.has('ArrowDown') - teclas.has('ArrowUp'));
      if (!avance.lengthSq()) return;
      anterior.copy(robot.position);
      robot.position.addScaledVector(avance.normalize(), 110 * dt).clampScalar(-450, 450);
      avance.subVectors(robot.position, anterior);
      camara.position.add(avance);
      controles.target.add(avance);
      camaraCenital.position.add(avance);
      for (const luz of [luzDireccional, luzFocal]) {
        luz.position.add(avance);
        luz.target.position.add(avance);
      }
    }


    
    
    const luzAmbiental = new THREE.AmbientLight(0xffffff, 0.4); 
    escena.add(luzAmbiental);
    
    const luzDireccional = new THREE.DirectionalLight(0xffffff, 1.0);
    luzDireccional.position.set(180, 200, 220);
    luzDireccional.target.position.set(0, 0, 0);
    luzDireccional.castShadow = true;
    
    const tamanyoSombra = 600;
    
    luzDireccional.shadow.mapSize.width = 1024;
    luzDireccional.shadow.mapSize.height = 1024;
    luzDireccional.shadow.camera.left = -tamanyoSombra;
    luzDireccional.shadow.camera.right = tamanyoSombra;
    luzDireccional.shadow.camera.top = tamanyoSombra;
    luzDireccional.shadow.camera.bottom = -tamanyoSombra;
    luzDireccional.shadow.camera.near = 1;
    luzDireccional.shadow.camera.far = tamanyoSombra*2;
    escena.add(luzDireccional);
    escena.add(luzDireccional.target);
    
    const luzFocal = new THREE.SpotLight(0xffffff, 1);
    luzFocal.position.set(-200, 300, 150);
    luzFocal.target.position.set(0, 0, 0);
    luzFocal.castShadow = true;
    luzFocal.shadow.mapSize.width = 1024;
    luzFocal.shadow.mapSize.height = 1024;
    luzFocal.shadow.camera.left = -tamanyoSombra;
    luzFocal.shadow.camera.right = tamanyoSombra;
    luzFocal.shadow.camera.top = tamanyoSombra;
    luzFocal.shadow.camera.bottom = -tamanyoSombra;
    luzFocal.shadow.camera.near = 1;
    luzFocal.shadow.camera.far = tamanyoSombra*2;
    escena.add(luzFocal);
    escena.add(luzFocal.target);
    
    
    
    

    
    
    const materialesHabitacion = [
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/px.jpg'),
        side: THREE.BackSide
      }),
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/nx.jpg'),
        side: THREE.BackSide
      }),
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/py.jpg'),
        side: THREE.BackSide
      }),
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/ny.jpg'),
        side: THREE.BackSide
      }),
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/pz.jpg'),
        side: THREE.BackSide
      }),
      new THREE.MeshBasicMaterial({
        map: textureLoader.load('images/cubemap/nz.jpg'),
        side: THREE.BackSide
      })
    ];

    const habitacion = new THREE.Mesh(
      new THREE.BoxGeometry(4000, 4000, 4000),
      materialesHabitacion
    );
    habitacion.position.y = 200;
    escena.add(habitacion);

    
    
    function ajustar(){
      anchoVista = Math.max(1, contenedor.clientWidth);
      altoVista = Math.max(1, contenedor.clientHeight);

      renderer.setSize(anchoVista,altoVista); 

      camara.aspect = anchoVista / altoVista;
      camara.updateProjectionMatrix();

      ladoMiniatura = Math.min(anchoVista, altoVista) / 4;
    }

    function dibujar(t) {
      mover();
      animar(t);
      controles.update(); 

      
      renderer.setViewport(0, 0, anchoVista, altoVista);
      renderer.setScissorTest(false);
      renderer.clear();
      renderer.render(escena, camara);

      
      const x = 0;
      const y = altoVista - ladoMiniatura;
      renderer.setViewport(
        x, y, ladoMiniatura, ladoMiniatura
      );
      renderer.setScissor(x, y, ladoMiniatura, ladoMiniatura);
      
      renderer.setScissorTest(true);
      renderer.clear();
      renderer.render(escena, camaraCenital);
      renderer.setScissorTest(false);

    }

    renderer.setAnimationLoop(dibujar);

    window.addEventListener('resize', ajustar);

    ajustar();
    } catch(e) {
      console.error(e);
    }

  })();
