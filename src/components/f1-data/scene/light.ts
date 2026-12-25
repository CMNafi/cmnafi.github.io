/**
 * Night-race light: a few long floodlights reflected in the paint, drawn here rather than loaded
 * from a photo, plus the lamps that light the scene itself.
 */
import {
  BackSide, BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PlaneGeometry,
  PMREMGenerator, Scene, type Texture, type WebGLRenderer
} from 'three';

export function buildReflections(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  const panel = (colour: string, strength: number, width: number, height: number, position: [number, number, number]) => {
    const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength) }));
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  room.add(new Mesh(new BoxGeometry(40, 24, 40), new MeshBasicMaterial({ color: new Color('#0a1836').multiplyScalar(0.55), side: BackSide })));
  panel('#dfeaff', 9, 22, 1.5, [0, 10, -9]);
  panel('#dfeaff', 9, 22, 1.5, [0, 10, 9]);
  panel('#bcd4ff', 5, 1.6, 12, [17, 4, -9]);
  panel('#bcd4ff', 3.4, 12, 1.4, [-16, 5, 10]);
  panel('#ffcf31', 3.2, 9, 0.7, [8, 1.4, 17]);
  panel('#ff2b46', 4.2, 9, 0.8, [-9, 1.6, -17]);
  panel('#2f7bff', 4, 14, 1.1, [4, 1.0, -18]);
  const maker = new PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.035).texture;
  maker.dispose();
  return map;
}

export function buildLamps(scene: Scene) {
  const sky = new HemisphereLight('#a9c4ff', '#0b1730', 0.8);
  const key = new DirectionalLight('#eaf1ff', 2.6);
  key.position.set(-30, 60, 40);
  const rim = new DirectionalLight('#6fa4ff', 1.6);
  rim.position.set(40, 26, -50);
  scene.add(sky, key, rim);
  return { sky, key, rim };
}
