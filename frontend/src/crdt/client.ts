import { v4 as uuidv4 } from 'uuid'
import type {
  Operation,
  OpType,
  VectorClock,
} from '../types'
import {
  incrementClock,
  mergeClocks,
  shouldApplyOperation,
  happensBefore,
} from '../utils/vectorClock'

export class CRDTClient {
  private nodeId: string
  private vectorClock: VectorClock
  private data: Record<string, any>
  private operations: Operation[]
  private pendingOps: Operation[]
  private listeners: Set<() => void>

  constructor(nodeId: string) {
    this.nodeId = nodeId
    this.vectorClock = {}
    this.data = {}
    this.operations = []
    this.pendingOps = []
    this.listeners = new Set()
  }

  getData(): Record<string, any> {
    return { ...this.data }
  }

  getVectorClock(): VectorClock {
    return { ...this.vectorClock }
  }

  getOperations(): Operation[] {
    return [...this.operations]
  }

  getPendingOps(): Operation[] {
    return [...this.pendingOps]
  }

  clearPendingOps() {
    this.pendingOps = []
  }

  createSetOperation(
    objectId: string,
    objectType: string,
    field: string,
    value: any,
    userId: string
  ): Operation {
    const op: Operation = {
      id: uuidv4(),
      type: 'set',
      objectId,
      objectType,
      field,
      value,
      vectorClock: incrementClock(this.vectorClock, this.nodeId),
      userId,
      timestamp: new Date().toISOString(),
    }
    return op
  }

  createAddOperation(
    objectId: string,
    objectType: string,
    field: string,
    value: any,
    userId: string
  ): Operation {
    const op: Operation = {
      id: uuidv4(),
      type: 'add',
      objectId,
      objectType,
      field,
      value,
      vectorClock: incrementClock(this.vectorClock, this.nodeId),
      userId,
      timestamp: new Date().toISOString(),
    }
    return op
  }

  applyOperation(op: Operation): boolean {
    if (!shouldApplyOperation(op.vectorClock, this.vectorClock)) {
      return false
    }

    switch (op.type) {
      case 'set':
        this.data[op.field] = op.value
        break
      case 'add':
        if (!Array.isArray(this.data[op.field])) {
          this.data[op.field] = []
        }
        this.data[op.field] = [...this.data[op.field], op.value]
        break
      case 'remove':
        if (Array.isArray(this.data[op.field])) {
          this.data[op.field] = this.data[op.field].filter(
            (item: any) => JSON.stringify(item) !== JSON.stringify(op.value)
          )
        }
        break
      case 'insert':
        if (!Array.isArray(this.data[op.field])) {
          this.data[op.field] = []
        }
        const { index, value } = op.value
        const arr = [...this.data[op.field]]
        arr.splice(index, 0, value)
        this.data[op.field] = arr
        break
    }

    this.vectorClock = mergeClocks(this.vectorClock, op.vectorClock)
    this.operations.push(op)
    this.notifyListeners()

    return true
  }

  applyOperations(ops: Operation[]): Operation[] {
    const applied: Operation[] = []
    for (const op of ops) {
      if (this.applyOperation(op)) {
        applied.push(op)
      }
    }
    return applied
  }

  addPendingOp(op: Operation) {
    this.pendingOps.push(op)
  }

  mergeRemoteOperations(remoteOps: Operation[]): {
    applied: Operation[]
    conflicts: ConflictInfo[]
  } {
    const conflicts: ConflictInfo[] = []
    const applied: Operation[] = []

    const localOpsByField = new Map<string, Operation[]>()
    for (const op of this.operations) {
      if (!localOpsByField.has(op.field)) {
        localOpsByField.set(op.field, [])
      }
      localOpsByField.get(op.field)!.push(op)
    }

    for (const remoteOp of remoteOps) {
      const localFieldOps = localOpsByField.get(remoteOp.field) || []

      for (const localOp of localFieldOps) {
        if (
          localOp.id !== remoteOp.id &&
          happensBefore(localOp.vectorClock, remoteOp.vectorClock) === false &&
          happensBefore(remoteOp.vectorClock, localOp.vectorClock) === false
        ) {
          const localTime = new Date(localOp.timestamp).getTime()
          const remoteTime = new Date(remoteOp.timestamp).getTime()
          const winner = remoteTime >= localTime ? remoteOp : localOp

          conflicts.push({
            field: remoteOp.field,
            localValue: localOp.value,
            remoteValue: remoteOp.value,
            winnerValue: winner.value,
            winnerUserId: winner.userId,
            reason: 'last-writer-wins',
          })
        }
      }

      if (this.applyOperation(remoteOp)) {
        applied.push(remoteOp)
      }
    }

    return { applied, conflicts }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      listener()
    }
  }

  setData(data: Record<string, any>) {
    this.data = { ...data }
    this.notifyListeners()
  }

  setVectorClock(vc: VectorClock) {
    this.vectorClock = { ...vc }
  }
}

export interface ConflictInfo {
  field: string
  localValue: any
  remoteValue: any
  winnerValue: any
  winnerUserId: string
  reason: string
}
