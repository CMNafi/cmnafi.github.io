/**
 * three.js does not come with types, and its full set is a large extra install. This is the short
 * version: the names that the 3D pages use, with nothing said about what they are.
 * If `npm run check` says that 'three' has no exported member, add the name here.
 */
declare module 'three' {
  /** Anything goes, except that what traverse() hands over is known to be a thing too. */
  interface Loose { traverse(each: (thing: any) => void): void; [name: string]: any }
  export const ACESFilmicToneMapping: any, AdditiveBlending: any, BackSide: any, Box3: any, BoxGeometry: any, CapsuleGeometry: any,
    BufferAttribute: any, BufferGeometry: any, CanvasTexture: any, CatmullRomCurve3: any, CircleGeometry: any,
    Color: any, ConeGeometry: any, CylinderGeometry: any, DirectionalLight: any, DoubleSide: any, Euler: any, ExtrudeGeometry: any, FogExp2: any,
    FrontSide: any, Group: new (...parts: any[]) => Loose, HemisphereLight: any, IcosahedronGeometry: any, InstancedBufferAttribute: any, InstancedMesh: any, LatheGeometry: any, LineBasicMaterial: any,
    LineSegments: any, LinearFilter: any, MathUtils: any, Matrix4: any, Mesh: any, MeshBasicMaterial: any, MeshStandardMaterial: any,
    NearestFilter: any, NeutralToneMapping: any, NormalBlending: any, Object3D: any, PCFShadowMap: any, PMREMGenerator: any, PerspectiveCamera: any,
    PlaneGeometry: any, PointLight: any, Points: any, QuadraticBezierCurve3: any, Quaternion: any, RepeatWrapping: any, RingGeometry: any,
    SRGBColorSpace: any, Scene: any, ShaderMaterial: any, Shape: any, SphereGeometry: any, SpotLight: any, Sprite: any, SpriteMaterial: any, Texture: any, TorusGeometry: any,
    TubeGeometry: any, UniformsLib: any, UniformsUtils: any, Vector2: any, Vector3: any, VideoTexture: any,
    WebGLRenderer: any;
  export type Box3 = any; export type BufferGeometry = any; export type Color = any; export type Group = any;
  export type Matrix4 = any; export type Mesh = any; export type MeshBasicMaterial = any; export type MeshStandardMaterial = any;
  export type Object3D = any; export type Quaternion = any; export type Scene = any; export type Texture = any; export type Vector3 = any;
  export type VideoTexture = any; export type WebGLRenderer = any; export type CatmullRomCurve3 = any; export type Curve<T = any> = any; export type Material = any;
}
declare module 'three/addons/geometries/RoundedBoxGeometry.js' {
  export const RoundedBoxGeometry: any;
}
declare module 'three/addons/utils/BufferGeometryUtils.js' {
  export const mergeGeometries: any;
}
