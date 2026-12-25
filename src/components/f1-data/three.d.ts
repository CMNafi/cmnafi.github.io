/**
 * three.js does not come with types, and its full set is a large extra install. This is the short
 * version: the names that this page and Explore use, with nothing said about what they are.
 * If `npm run check` says that 'three' has no exported member, add the name here.
 */
declare module 'three' {
  export const ACESFilmicToneMapping: any, AdditiveBlending: any, BackSide: any, Box3: any, BoxGeometry: any,
    BufferAttribute: any, BufferGeometry: any, CanvasTexture: any, CatmullRomCurve3: any, CircleGeometry: any,
    Color: any, ConeGeometry: any, CylinderGeometry: any, DirectionalLight: any, DoubleSide: any, FogExp2: any,
    FrontSide: any, Group: any, HemisphereLight: any, InstancedMesh: any, LatheGeometry: any, LineBasicMaterial: any,
    LineSegments: any, MathUtils: any, Matrix4: any, Mesh: any, MeshBasicMaterial: any, MeshStandardMaterial: any,
    NearestFilter: any, NormalBlending: any, Object3D: any, PMREMGenerator: any, PerspectiveCamera: any,
    PlaneGeometry: any, Points: any, QuadraticBezierCurve3: any, RepeatWrapping: any, RingGeometry: any,
    SRGBColorSpace: any, Scene: any, ShaderMaterial: any, SphereGeometry: any, Texture: any, TorusGeometry: any,
    TubeGeometry: any, UniformsLib: any, UniformsUtils: any, Vector2: any, Vector3: any, VideoTexture: any,
    WebGLRenderer: any;
  export type Box3 = any; export type BufferGeometry = any; export type Color = any; export type Group = any;
  export type Matrix4 = any; export type MeshBasicMaterial = any; export type MeshStandardMaterial = any;
  export type Object3D = any; export type Scene = any; export type Texture = any; export type Vector3 = any;
  export type VideoTexture = any; export type WebGLRenderer = any;
}
declare module 'three/addons/utils/BufferGeometryUtils.js' {
  export const mergeGeometries: any;
}
