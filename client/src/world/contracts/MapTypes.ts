import * as THREE from 'three';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { MaterialPack } from '../../resources/MaterialLibrary.js';
import { ITerrainSampler } from './TerrainSampler.js';
import { NPCDef } from '../../data/npcData.js';

export interface IslandDef {
  id: string;
  name: string;
  desc: string;
  x: number;
  z: number;
  r: number;
  y: number;
  depth: number;
  paved: boolean;
  teleX?: number;
  teleZ?: number;
  seed?: number;
  asymX?: number;
  asymZ?: number;
  rot?: number;
  isSub?: boolean;
  isWild?: boolean;
  hasWildLake?: boolean;
}

export interface BridgeDef {
  x1: number;
  z1: number;
  y1: number;
  x2: number;
  z2: number;
  y2: number;
  halfWidth: number;
  archHeight: number;
  isStairs: boolean;
  hasTorii: boolean;
}

export interface PlatformDef {
  x: number;
  z: number;
  rx: number;
  rz: number;
  y: number;
}

export interface GoldenArrayDef {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ChestDef {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  openedUntil: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  modelType?: 'golem' | 'nine_tailed_fox' | 'frost_colossus' | 'blood_demon';
}

export interface TeaSeatDef {
  id: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  label?: string;
}

export interface SpawnPointDef {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface PortalDef {
  id: string;
  name: string;
  subtitle?: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  targetMapId: string;
  targetSpawnId: string;
  requireRealmIndex?: number;
  colorHex?: number;
  triggerMode: 'auto' | 'interact';
  style?: 'classic' | 'spirit_altar';
  rotY?: number;
}

export interface MapChunk {
  id: string;
  name: string;
  center: THREE.Vector3;
  radius: number;
  group: THREE.Group;
  colliders?: THREE.Object3D[];
}

export interface MapEnvironmentConfig {
  fogColor?: number;
  fogNear?: number;
  fogFar?: number;
  cloudOpacity?: number;
  ambientTint?: number;
  hasCloudSea?: boolean;
}

export interface MapBuildContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sunLight: THREE.DirectionalLight;
  lanternMatRef: THREE.MeshStandardMaterial;
  materials: MaterialPack;
  scope: ResourceScope;
  cloudOpacity: number;
}

export interface MapBuildResult {
  chunks: MapChunk[];
  rotatingObjects: Array<{ object: THREE.Object3D; speedY: number }>;
  updaters: Array<
    (
      dt: number,
      elapsed: number,
      cameraPos: THREE.Vector3,
      targetPos: THREE.Vector3,
      targetVel?: THREE.Vector3,
      maxViewDistance?: number
    ) => void
  >;
  colliders?: THREE.Object3D[];
}

export interface IMapDefinition {
  id: string;
  name: string;
  subtitle: string;
  defaultSpawnId: string;
  spawns: Record<string, SpawnPointDef>;
  portals: PortalDef[];
  goldenArrays: GoldenArrayDef[];
  teaSeats: TeaSeatDef[];
  monsters: MonsterDef[];
  chests: ChestDef[];
  npcs: NPCDef[];
  environment: MapEnvironmentConfig;
  terrainSampler: ITerrainSampler;
  preloadAssets?: string[];
  build(ctx: MapBuildContext, onProgress?: (percent: number, msg: string) => void): Promise<MapBuildResult>;
}
