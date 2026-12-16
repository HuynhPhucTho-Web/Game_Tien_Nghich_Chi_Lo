import * as THREE from 'three';
import { PortalDef } from '../contracts/MapTypes.js';
import { ResourceScope } from '../../resources/ResourceScope.js';
import { PortalEntity } from './PortalEntity.js';
import { eventBus } from '../../core/EventBus.js';

export interface PortalTriggerContext {
  playerPos: THREE.Vector3;
  playerRealmIndex: number;
  onEnterPortal: (portal: PortalDef) => void;
}

/**
 * Manages active portals in the loaded map, checks proximity & realm requirements,
 * and triggers map transitions either automatically or on [E] interaction.
 */
export class PortalSystem {
  public portals: PortalEntity[] = [];
  public nearbyPortal: PortalDef | null = null;
  private cooldownUntil = 0;

  public spawnPortals(defs: PortalDef[], scene: THREE.Scene, scope: ResourceScope): void {
    this.clear();
    for (let i = 0; i < defs.length; i++) {
      this.portals.push(new PortalEntity(defs[i], scene, scope));
    }
  }

  public clear(): void {
    this.portals = [];
    if (this.nearbyPortal) {
      this.nearbyPortal = null;
      eventBus.emit('portal:nearby_changed', null);
    }
  }

  public restorePortals(portals: PortalEntity[]): void {
    this.clear();
    this.portals = portals;
  }

  public setTransitionCooldown(ms = 2500): void {
    this.cooldownUntil = performance.now() + ms;
  }

  public update(elapsed: number, ctx: PortalTriggerContext): void {
    let closest: PortalDef | null = null;
    let closestDist = Infinity;

    for (let i = 0; i < this.portals.length; i++) {
      const entity = this.portals[i];
      const d = Math.hypot(
        ctx.playerPos.x - entity.def.x,
        ctx.playerPos.z - entity.def.z
      );
      const dy = Math.abs(ctx.playerPos.y - entity.def.y);
      const inside = d <= entity.def.radius && dy <= 4.5;

      entity.update(elapsed, inside);

      if (inside && d < closestDist) {
        closest = entity.def;
        closestDist = d;
      }
    }

    if (closest?.id !== this.nearbyPortal?.id) {
      this.nearbyPortal = closest;
      eventBus.emit('portal:nearby_changed', closest);
    }

    if (
      closest &&
      closest.triggerMode === 'auto' &&
      performance.now() >= this.cooldownUntil
    ) {
      this.tryActivatePortal(closest, ctx.playerRealmIndex, ctx.onEnterPortal);
    }
  }

  public interactNearby(playerRealmIndex: number, onEnterPortal: (portal: PortalDef) => void): boolean {
    if (!this.nearbyPortal || performance.now() < this.cooldownUntil) {
      return false;
    }
    return this.tryActivatePortal(this.nearbyPortal, playerRealmIndex, onEnterPortal);
  }

  private tryActivatePortal(
    portal: PortalDef,
    playerRealmIndex: number,
    onEnterPortal: (portal: PortalDef) => void
  ): boolean {
    if (
      portal.requireRealmIndex !== undefined &&
      playerRealmIndex < portal.requireRealmIndex
    ) {
      this.setTransitionCooldown(1500);
      eventBus.emit(
        'ui:banner',
        `⚠️ Cần đạt cảnh giới tầng ${portal.requireRealmIndex} để bước vào [${portal.name}]!`
      );
      return false;
    }
    this.setTransitionCooldown(3000);
    onEnterPortal(portal);
    return true;
  }
}
