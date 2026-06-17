export type NodeType = 'warehouse' | 'hub' | 'stop'

export type RouteStatus = 'active' | 'inactive' | 'planning'

export interface Position {
  x: number
  y: number
}

export interface NodeMeta {
  capacity?: number
  description?: string
}

export interface RouteNode {
  id: string
  name: string
  type: NodeType
  position: Position
  region: string
  metadata: NodeMeta
}

export interface RouteEdge {
  from: string
  to: string
  distance: number
  duration: number
}

export interface Route {
  id: string
  name: string
  status: RouteStatus
  carrier: string
  region: string
  nodeIds: string[]
  edges: RouteEdge[]
  createdAt: string
  updatedAt: string
  version: number
}

export type Role = 'admin' | 'regional_dispatcher' | 'cross_region_coordinator' | 'viewer'

export interface User {
  id: string
  name: string
  role: Role
  region: string
}

export type OpType = 'set' | 'add' | 'remove' | 'insert' | 'move'

export type VectorClock = Record<string, number>

export interface Operation {
  id: string
  type: OpType
  objectId: string
  objectType: string
  field: string
  value: any
  prevValue?: any
  vectorClock: VectorClock
  userId: string
  timestamp: string
  causality?: string
}

export type FieldPermission = 'read' | 'write' | 'none'

export interface CursorInfo {
  userId: string
  position: Position
  objectId: string
}

export interface WSMessage {
  type: string
  payload: any
}

export interface JoinMessage {
  roomId: string
  userId: string
}

export interface OperationMessage {
  operation: Operation
  roomId: string
}

export interface SyncMessage {
  roomId: string
  vectorClock: VectorClock
  operations: Operation[]
}
