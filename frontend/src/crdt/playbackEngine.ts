import type { Operation, RouteNode, Route } from '../types'
import { isConcurrent } from '../utils/vectorClock'

export interface PlaybackRouteState extends Partial<Route> {
  [key: string]: any
}

export interface PlaybackNodeState {
  [nodeId: string]: Partial<RouteNode>
}

export interface PlaybackSnapshot {
  routeState: PlaybackRouteState
  nodeStates: PlaybackNodeState
  appliedOpIndex: number
  timestamp: string
}

export interface PlaybackState {
  operations: Operation[]
  currentIndex: number
  isPlaying: boolean
  playbackSpeed: number
  routeState: PlaybackRouteState
  nodeStates: PlaybackNodeState
  snapshots: PlaybackSnapshot[]
  concurrentGroups: Operation[][]
  initialRouteState: PlaybackRouteState
  initialNodeStates: PlaybackNodeState
  lastAppliedOperation: Operation | null
}

type StateChangeCallback = (state: {
  routeState: PlaybackRouteState
  nodeStates: PlaybackNodeState
  currentIndex: number
  lastOperation: Operation | null
}) => void

export class PlaybackEngine {
  private state: PlaybackState
  private playTimer: number | null = null
  private listeners: Set<StateChangeCallback> = new Set()

  constructor() {
    this.state = {
      operations: [],
      currentIndex: -1,
      isPlaying: false,
      playbackSpeed: 1,
      routeState: {},
      nodeStates: {},
      snapshots: [],
      concurrentGroups: [],
      initialRouteState: {},
      initialNodeStates: {},
      lastAppliedOperation: null,
    }
  }

  loadData(
    operations: Operation[],
    initialRouteState: PlaybackRouteState,
    initialNodeStates: PlaybackNodeState,
    concurrentGroups: Operation[][] = []
  ) {
    this.stop()
    this.state = {
      operations,
      currentIndex: -1,
      isPlaying: false,
      playbackSpeed: this.state.playbackSpeed,
      routeState: { ...initialRouteState },
      nodeStates: this.deepCopyNodeStates(initialNodeStates),
      snapshots: [],
      concurrentGroups,
      initialRouteState: { ...initialRouteState },
      initialNodeStates: this.deepCopyNodeStates(initialNodeStates),
      lastAppliedOperation: null,
    }
    this.notifyListeners()
  }

  private deepCopyNodeStates(states: PlaybackNodeState): PlaybackNodeState {
    const result: PlaybackNodeState = {}
    for (const [id, state] of Object.entries(states)) {
      result[id] = {
        ...state,
        position: state.position ? { ...state.position } : undefined,
        metadata: state.metadata ? { ...state.metadata } : undefined,
      } as Partial<RouteNode>
    }
    return result
  }

  private applyOperation(op: Operation, isForward: boolean = true) {
    const value = isForward ? op.value : op.prevValue

    if (op.objectType === 'route') {
      if (value === undefined && !isForward) {
        delete this.state.routeState[op.field]
      } else {
        this.state.routeState[op.field] = value
      }
    } else if (op.objectType === 'node') {
      if (!this.state.nodeStates[op.objectId]) {
        this.state.nodeStates[op.objectId] = {}
      }
      if (value === undefined && !isForward) {
        delete this.state.nodeStates[op.objectId][op.field]
      } else {
        this.state.nodeStates[op.objectId] = {
          ...this.state.nodeStates[op.objectId],
          [op.field]: value,
        }
      }
    }

    this.state.lastAppliedOperation = op
  }

  stepForward(): Operation | null {
    if (this.state.currentIndex >= this.state.operations.length - 1) {
      return null
    }

    this.state.currentIndex++
    const op = this.state.operations[this.state.currentIndex]
    this.applyOperation(op, true)

    if (this.state.currentIndex % 10 === 0) {
      this.createSnapshot()
    }

    this.notifyListeners()
    return op
  }

  stepBackward(): Operation | null {
    if (this.state.currentIndex < 0) {
      return null
    }

    const op = this.state.operations[this.state.currentIndex]
    this.applyOperation(op, false)
    this.state.currentIndex--
    this.state.lastAppliedOperation =
      this.state.currentIndex >= 0
        ? this.state.operations[this.state.currentIndex]
        : null

    this.notifyListeners()
    return op
  }

  jumpToIndex(targetIndex: number) {
    if (targetIndex < -1 || targetIndex >= this.state.operations.length) {
      return
    }

    const snapshotIndex = this.findNearestSnapshot(targetIndex)
    if (snapshotIndex >= 0) {
      this.restoreFromSnapshot(snapshotIndex)
    } else {
      this.resetToInitial()
    }

    while (this.state.currentIndex < targetIndex) {
      this.state.currentIndex++
      const op = this.state.operations[this.state.currentIndex]
      this.applyOperation(op, true)
    }

    this.state.lastAppliedOperation =
      this.state.currentIndex >= 0
        ? this.state.operations[this.state.currentIndex]
        : null

    this.notifyListeners()
  }

  jumpToTimestamp(timestamp: string) {
    const targetTime = new Date(timestamp).getTime()

    let targetIndex = -1
    for (let i = 0; i < this.state.operations.length; i++) {
      if (new Date(this.state.operations[i].timestamp).getTime() <= targetTime) {
        targetIndex = i
      } else {
        break
      }
    }

    this.jumpToIndex(targetIndex)
  }

  play(speed: number = 1) {
    this.stop()
    this.state.isPlaying = true
    this.state.playbackSpeed = speed

    const step = () => {
      if (this.state.currentIndex >= this.state.operations.length - 1) {
        this.stop()
        return
      }

      this.stepForward()

      if (this.state.isPlaying) {
        this.playTimer = window.setTimeout(step, 500 / speed)
      }
    }

    this.playTimer = window.setTimeout(step, 500 / speed)
  }

  pause() {
    this.stop()
  }

  stop() {
    if (this.playTimer !== null) {
      clearTimeout(this.playTimer)
      this.playTimer = null
    }
    this.state.isPlaying = false
  }

  resetToInitial() {
    this.stop()
    this.state.currentIndex = -1
    this.state.routeState = { ...this.state.initialRouteState }
    this.state.nodeStates = this.deepCopyNodeStates(this.state.initialNodeStates)
    this.state.lastAppliedOperation = null
    this.notifyListeners()
  }

  goToEnd() {
    this.jumpToIndex(this.state.operations.length - 1)
  }

  private createSnapshot() {
    this.state.snapshots.push({
      routeState: JSON.parse(JSON.stringify(this.state.routeState)),
      nodeStates: JSON.parse(JSON.stringify(this.state.nodeStates)),
      appliedOpIndex: this.state.currentIndex,
      timestamp: this.state.lastAppliedOperation?.timestamp || new Date().toISOString(),
    })
  }

  private findNearestSnapshot(targetIndex: number): number {
    let nearest = -1
    for (let i = this.state.snapshots.length - 1; i >= 0; i--) {
      if (this.state.snapshots[i].appliedOpIndex <= targetIndex) {
        nearest = i
        break
      }
    }
    return nearest
  }

  private restoreFromSnapshot(snapshotIndex: number) {
    const snapshot = this.state.snapshots[snapshotIndex]
    this.state.routeState = JSON.parse(JSON.stringify(snapshot.routeState))
    this.state.nodeStates = JSON.parse(JSON.stringify(snapshot.nodeStates))
    this.state.currentIndex = snapshot.appliedOpIndex
  }

  isConcurrentOp(op: Operation): boolean {
    for (const group of this.state.concurrentGroups) {
      if (group.length > 1 && group.some((g) => g.id === op.id)) {
        return true
      }
    }

    for (const other of this.state.operations) {
      if (other.id !== op.id && isConcurrent(op.vectorClock, other.vectorClock)) {
        return true
      }
    }

    return false
  }

  getConcurrentGroup(op: Operation): Operation[] | null {
    for (const group of this.state.concurrentGroups) {
      if (group.some((g) => g.id === op.id)) {
        return group.length > 1 ? group : null
      }
    }
    return null
  }

  getOperations(): Operation[] {
    return this.state.operations
  }

  getCurrentIndex(): number {
    return this.state.currentIndex
  }

  getCurrentOperation(): Operation | null {
    return this.state.currentIndex >= 0
      ? this.state.operations[this.state.currentIndex]
      : null
  }

  getRouteState(): PlaybackRouteState {
    return { ...this.state.routeState }
  }

  getNodeStates(): PlaybackNodeState {
    return this.deepCopyNodeStates(this.state.nodeStates)
  }

  isAtStart(): boolean {
    return this.state.currentIndex < 0
  }

  isAtEnd(): boolean {
    return this.state.currentIndex >= this.state.operations.length - 1
  }

  isPlayingState(): boolean {
    return this.state.isPlaying
  }

  getPlaybackSpeed(): number {
    return this.state.playbackSpeed
  }

  setPlaybackSpeed(speed: number) {
    this.state.playbackSpeed = speed
    if (this.state.isPlaying) {
      this.play(speed)
    }
  }

  getTotalSteps(): number {
    return this.state.operations.length
  }

  subscribe(callback: StateChangeCallback): () => void {
    this.listeners.add(callback)
    return () => this.listeners.delete(callback)
  }

  private notifyListeners() {
    for (const listener of this.listeners) {
      listener({
        routeState: { ...this.state.routeState },
        nodeStates: this.deepCopyNodeStates(this.state.nodeStates),
        currentIndex: this.state.currentIndex,
        lastOperation: this.state.lastAppliedOperation,
      })
    }
  }
}
