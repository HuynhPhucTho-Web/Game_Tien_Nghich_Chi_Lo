import * as THREE from 'three';
import { eventBus } from './EventBus.js';
import { soundManager, SFXType } from './SoundManager.js';

const SPATIAL_SFX_PATHS: Partial<Record<SFXType, string>> = {
  attack_slash: '/models/sound/sfx/attack-slash.wav',
  hit_impact: '/models/sound/sfx/hit-impact.wav',
  monster_defeat: '/models/sound/sfx/monster-defeat.wav',
  skill_qi_blast: '/models/sound/sfx/skill-qi-blast.wav',
  skill_thunder: '/models/sound/sfx/skill-thunder.wav',
  divine_sense: '/models/sound/sfx/divine-sense.wav',
  flight_whoosh: '/models/sound/sfx/flight-whoosh.wav',
  sword_summon_flight: '/models/sound/sfx/sword_summon_flight.mp3?v=3',
  teleport_portal: '/models/sound/sfx/teleport-portal.wav',
};

/**
 * Three.js 3D Spatial Audio Manager using THREE.AudioListener & THREE.PositionalAudio.
 * Handles distance-attenuated combat/monster SFX and 3D ambient environmental loops.
 */
export class SpatialAudioManager {
  private static instance: SpatialAudioManager;

  public readonly listener = new THREE.AudioListener();
  private readonly audioLoader = new THREE.AudioLoader();
  private readonly bufferCache = new Map<string, AudioBuffer>();
  private readonly loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private scene: THREE.Scene | null = null;
  private ambientNodes: Array<{ anchor: THREE.Object3D; audio: THREE.PositionalAudio }> = [];
  private isAttached = false;

  private constructor() {
    this.syncVolume();
    eventBus.on('sound:settings_changed', () => this.syncVolume());
    eventBus.on('audio:play_3d', (payload: { type: SFXType; pos: THREE.Vector3; refDist?: number; maxDist?: number }) => {
      this.playAt(payload.type, payload.pos, payload.refDist, payload.maxDist);
    });
  }

  public static getInstance(): SpatialAudioManager {
    if (!SpatialAudioManager.instance) {
      SpatialAudioManager.instance = new SpatialAudioManager();
    }
    return SpatialAudioManager.instance;
  }

  public attachToCamera(camera: THREE.Camera, scene: THREE.Scene): void {
    this.scene = scene;
    if (!this.isAttached) {
      camera.add(this.listener);
      this.isAttached = true;
    }
    this.syncVolume();
  }

  private syncVolume(): void {
    this.listener.setMasterVolume(soundManager.getEffectiveSfxVolume());
  }

  private async getBuffer(path: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(path);
    if (cached) return cached;
    let promise = this.loadingPromises.get(path);
    if (!promise) {
      promise = new Promise<AudioBuffer | null>((resolve) => {
        this.audioLoader.load(
          path,
          (buffer) => {
            this.bufferCache.set(path, buffer);
            resolve(buffer);
          },
          undefined,
          () => resolve(null)
        );
      });
      this.loadingPromises.set(path, promise);
    }
    return promise;
  }

  /**
   * Plays a 3D positional SFX at a given world position with distance attenuation.
   */
  public playAt(type: SFXType, worldPos: THREE.Vector3, refDistance = 8, maxDistance = 42): void {
    if (soundManager.getEffectiveSfxVolume() <= 0.001 || !this.scene) return;
    if (this.listener.context.state === 'suspended') {
      this.listener.context.resume().catch(() => {});
    }

    const path = SPATIAL_SFX_PATHS[type];
    if (!path) {
      soundManager.playSFX(type);
      return;
    }

    this.getBuffer(path).then((buffer) => {
      if (!buffer || !this.scene) return;
      const anchor = new THREE.Object3D();
      anchor.position.copy(worldPos);
      this.scene.add(anchor);

      const sound = new THREE.PositionalAudio(this.listener);
      sound.setBuffer(buffer);
      sound.setRefDistance(refDistance);
      sound.setMaxDistance(maxDistance);
      sound.setRolloffFactor(1.4);
      sound.setVolume(1.0);
      anchor.add(sound);

      sound.onEnded = () => {
        anchor.remove(sound);
        anchor.parent?.remove(anchor);
      };
      sound.play();
    });
  }

  /**
   * Creates a looping procedural 3D ambient sound source (stream water, eerie forest wind, altar hum).
   */
  public addAmbientLoop(
    worldPos: THREE.Vector3,
    kind: 'stream' | 'eden_wind' | 'altar_hum',
    refDistance = 7,
    maxDistance = 32
  ): void {
    if (!this.scene) return;
    const ctx = this.listener.context;
    const sampleRate = ctx.sampleRate;
    const seconds = 3.0;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === 'stream') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.86 + white * 0.14;
        const mod = 0.75 + 0.25 * Math.sin((i / sampleRate) * Math.PI * 2 * 1.2);
        data[i] = last * 0.28 * mod;
      }
    } else if (kind === 'eden_wind') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.96 + white * 0.04;
        const swell = 0.55 + 0.45 * Math.sin((i / sampleRate) * Math.PI * 2 * 0.35);
        data[i] = last * 0.32 * swell;
      }
    } else {
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        const wave = Math.sin(t * Math.PI * 2 * 110) * 0.5 + Math.sin(t * Math.PI * 2 * 165) * 0.3;
        data[i] = wave * 0.07;
      }
    }

    const anchor = new THREE.Object3D();
    anchor.position.copy(worldPos);
    this.scene.add(anchor);

    const sound = new THREE.PositionalAudio(this.listener);
    sound.setBuffer(buffer);
    sound.setLoop(true);
    sound.setRefDistance(refDistance);
    sound.setMaxDistance(maxDistance);
    sound.setRolloffFactor(1.5);
    sound.setVolume(0.55);
    anchor.add(sound);

    if (ctx.state === 'running') {
      sound.play();
    } else {
      const startOnUnlock = () => {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (!sound.isPlaying && anchor.parent) sound.play();
        window.removeEventListener('pointerdown', startOnUnlock);
        window.removeEventListener('keydown', startOnUnlock);
      };
      window.addEventListener('pointerdown', startOnUnlock, { passive: true });
      window.addEventListener('keydown', startOnUnlock, { passive: true });
    }

    this.ambientNodes.push({ anchor, audio: sound });
  }

  public clearMapAmbience(): void {
    for (const node of this.ambientNodes) {
      if (node.audio.isPlaying) node.audio.stop();
      node.anchor.remove(node.audio);
      node.anchor.parent?.remove(node.anchor);
    }
    this.ambientNodes = [];
  }
}

export const spatialAudio = SpatialAudioManager.getInstance();
