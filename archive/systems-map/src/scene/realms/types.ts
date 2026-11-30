import type { Group, Vector3 } from 'three';
import type { Mats } from '../materials';
import type { Shared } from '../kit/conduit';
import type { Piece } from '../kit/blocks';
import type { LayoutEntry } from './layout';
import type { Tier } from '../../capabilities';

/** A label pinned to the scene. `part` shows the same number as the matching card line. */
export interface TagDef { label: string; at: Vector3; minor?: boolean; part?: number; align?: 'start' | 'end' }

/** A numbered part of a diagram, matching data-part on the card. */
export interface RealmPart { id: number; caseId?: string; pieces: Piece[] }

export interface RealmCtx {
  mats: Mats;
  shared: Shared;
  tier: Tier;
  layout: LayoutEntry;
  /** Camera azimuth in radians, so flat panels can face the viewer. */
  az: number;
}

export interface Realm {
  group: Group;
  /** Positions are local to `group`. */
  tags: TagDef[];
  parts: RealmPart[];
  assemble(a: number): void;
  update(time: number, dt: number): void;
}
