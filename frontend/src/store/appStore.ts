import { create } from 'zustand'
import type {
  User,
  Route,
  RouteNode,
  Operation,
  CursorInfo,
  Position,
} from '../types'
import { api } from '../services/api'
import { WSClient } from '../services/ws'
import { CRDTClient, ConflictInfo } from '../crdt/client'
import { PlaybackEngine, PlaybackRouteState, PlaybackNodeState } from '../crdt/playbackEngine'
import { v4 as uuidv4 } from 'uuid'

interface AppState {
  currentUser: User | null
  users: User[]
  routes: Route[]
  nodes: RouteNode[]
  selectedRouteId: string | null
  selectedNodeId: string | null
  operations: Operation[]
  cursors: Record<string, CursorInfo>
  isConnected: boolean
  wsClient: WSClient | null
  crdtClient: CRDTClient | null
  conflicts: ConflictInfo[]
  isOfflineMode: boolean
  pendingOps: Operation[]

  isPlaybackMode: boolean
  playbackEngine: PlaybackEngine | null
  playbackRouteState: PlaybackRouteState | null
  playbackNodeStates: PlaybackNodeState | null
  playbackLoading: boolean

  setCurrentUser: (user: User) => void
  loadUsers: () => Promise<void>
  loadRoutes: () => Promise<void>
  loadNodes: () => Promise<void>
  loadOperations: (objectId?: string) => Promise<void>

  selectRoute: (id: string | null) => void
  selectNode: (id: string | null) => void

  updateNodePosition: (nodeId: string, position: Position) => void
  updateRouteField: (routeId: string, field: string, value: any) => void
  updateNodeField: (nodeId: string, field: string, value: any) => void

  initWS: () => void
  joinRoom: (roomId: string) => void
  sendCursor: (position: Position, objectId: string) => void

  toggleOfflineMode: () => void
  syncOfflineOps: () => Promise<void>

  clearConflicts: () => void

  togglePlaybackMode: () => void
  loadPlaybackData: (routeId: string) => Promise<void>
  getEffectiveNodes: () => RouteNode[]
  getEffectiveRoutes: () => Route[]
}

export const useAppStore = create<AppState>((set, get) => ({
  currentUser: null,
  users: [],
  routes: [],
  nodes: [],
  selectedRouteId: null,
  selectedNodeId: null,
  operations: [],
  cursors: {},
  isConnected: false,
  wsClient: null,
  crdtClient: null,
  conflicts: [],
  isOfflineMode: false,
  pendingOps: [],

  isPlaybackMode: false,
  playbackEngine: null,
  playbackRouteState: null,
  playbackNodeStates: null,
  playbackLoading: false,

  setCurrentUser: (user) => {
    localStorage.setItem('userId', user.id)
    set({ currentUser: user })
  },

  loadUsers: async () => {
    const users = await api.getUsers()
    set({ users })
  },

  loadRoutes: async () => {
    const routes = await api.getRoutes()
    set({ routes })
  },

  loadNodes: async () => {
    const nodes = await api.getNodes()
    set({ nodes })
  },

  loadOperations: async (objectId) => {
    const ops = await api.getOperationLogs(objectId)
    set({ operations: ops })
  },

  selectRoute: (id) => set({ selectedRouteId: id, selectedNodeId: null }),
  selectNode: (id) => set({ selectedNodeId: id, selectedRouteId: null }),

  updateNodePosition: (nodeId, position) => {
    const { currentUser, wsClient, crdtClient, isOfflineMode, nodes } = get()
    if (!currentUser) return

    if (crdtClient) {
      const op = crdtClient.createSetOperation(
        nodeId,
        'node',
        'position',
        position,
        currentUser.id
      )
      crdtClient.applyOperation(op)

      if (isOfflineMode) {
        get().pendingOps.push(op)
      } else if (wsClient?.isConnected()) {
        wsClient.sendOperation(nodeId, op)
      }
    }

    set({
      nodes: nodes.map((n) =>
        n.id === nodeId ? { ...n, position } : n
      ),
    })
  },

  updateRouteField: (routeId, field, value) => {
    const { currentUser, wsClient, crdtClient, isOfflineMode, routes } = get()
    if (!currentUser) return

    if (crdtClient) {
      const op = crdtClient.createSetOperation(
        routeId,
        'route',
        field,
        value,
        currentUser.id
      )
      crdtClient.applyOperation(op)

      if (isOfflineMode) {
        get().pendingOps.push(op)
      } else if (wsClient?.isConnected()) {
        wsClient.sendOperation(routeId, op)
      }
    }

    set({
      routes: routes.map((r) =>
        r.id === routeId ? { ...r, [field]: value } : r
      ),
    })
  },

  updateNodeField: (nodeId, field, value) => {
    const { currentUser, wsClient, crdtClient, isOfflineMode, nodes } = get()
    if (!currentUser) return

    if (crdtClient) {
      const op = crdtClient.createSetOperation(
        nodeId,
        'node',
        field,
        value,
        currentUser.id
      )
      crdtClient.applyOperation(op)

      if (isOfflineMode) {
        get().pendingOps.push(op)
      } else if (wsClient?.isConnected()) {
        wsClient.sendOperation(nodeId, op)
      }
    }

    set({
      nodes: nodes.map((n) =>
        n.id === nodeId ? { ...n, [field]: value } : n
      ),
    })
  },

  initWS: () => {
    const wsClient = new WSClient('ws://localhost:8080/ws')
    const crdtClient = new CRDTClient(uuidv4())

    wsClient.onConnectionChange((connected) => {
      set({ isConnected: connected })

      if (connected) {
        const { selectedRouteId, currentUser, pendingOps } = get()
        if (selectedRouteId && currentUser) {
          wsClient.joinRoom(selectedRouteId, currentUser.id)
        }

        if (pendingOps.length > 0) {
          get().syncOfflineOps()
        }
      }
    })

    wsClient.on('operation', (payload: any) => {
      const { operation, roomId } = payload
      const { crdtClient: crdt, routes, nodes } = get()
      if (!crdt) return

      const applied = crdt.applyOperation(operation)
      if (applied) {
        if (operation.objectType === 'route') {
          set({
            routes: routes.map((r) =>
              r.id === operation.objectId
                ? { ...r, [operation.field]: operation.value }
                : r
            ),
          })
        } else if (operation.objectType === 'node') {
          set({
            nodes: nodes.map((n) =>
              n.id === operation.objectId
                ? { ...n, [operation.field]: operation.value }
                : n
            ),
          })
        }
      }
    })

    wsClient.on('sync', (payload: any) => {
      const { operations, vectorClock } = payload
      const { crdtClient: crdt } = get()
      if (!crdt) return

      const { applied, conflicts } = crdt.mergeRemoteOperations(operations)

      if (conflicts.length > 0) {
        set({ conflicts: [...get().conflicts, ...conflicts] })
      }
    })

    wsClient.on('cursor', (payload: CursorInfo) => {
      const { cursors } = get()
      set({
        cursors: {
          ...cursors,
          [payload.userId]: payload,
        },
      })
    })

    wsClient.connect().catch(console.error)

    set({ wsClient, crdtClient })
  },

  joinRoom: (roomId) => {
    const { wsClient, currentUser } = get()
    if (wsClient && currentUser) {
      wsClient.joinRoom(roomId, currentUser.id)
    }
  },

  sendCursor: (position, objectId) => {
    const { wsClient, currentUser } = get()
    if (wsClient && currentUser) {
      wsClient.sendCursor(position, objectId, currentUser.id)
    }
  },

  toggleOfflineMode: () => {
    const { isOfflineMode, wsClient } = get()
    set({ isOfflineMode: !isOfflineMode })

    if (!isOfflineMode && wsClient) {
      wsClient.disconnect()
    } else if (isOfflineMode && wsClient) {
      wsClient.connect().catch(console.error)
    }
  },

  syncOfflineOps: async () => {
    const { wsClient, pendingOps, selectedRouteId, crdtClient } = get()
    if (!wsClient || !crdtClient) return

    for (const op of pendingOps) {
      wsClient.sendOperation(selectedRouteId || op.objectId, op)
    }

    set({ pendingOps: [] })

    if (selectedRouteId) {
      wsClient.requestSync(selectedRouteId, crdtClient.getVectorClock())
    }
  },

  clearConflicts: () => set({ conflicts: [] }),

  togglePlaybackMode: () => {
    const { isPlaybackMode, playbackEngine } = get()
    if (isPlaybackMode && playbackEngine) {
      playbackEngine.stop()
    }
    set({
      isPlaybackMode: !isPlaybackMode,
      playbackRouteState: !isPlaybackMode ? null : undefined,
      playbackNodeStates: !isPlaybackMode ? null : undefined,
    })
  },

  loadPlaybackData: async (routeId: string) => {
    set({ playbackLoading: true })
    try {
      const [opsData, stateData] = await Promise.all([
        api.getPlaybackOperations(routeId),
        api.getPlaybackInitialState(routeId),
      ])

      const engine = new PlaybackEngine()
      engine.loadData(
        opsData.operations,
        stateData.routeState,
        stateData.nodeStates,
        opsData.concurrentGroups
      )

      const unsub = engine.subscribe((state) => {
        set({
          playbackRouteState: state.routeState,
          playbackNodeStates: state.nodeStates,
        })
      })

      const oldEngine = get().playbackEngine
      if (oldEngine) {
        oldEngine.stop()
      }

      set({
        playbackEngine: engine,
        playbackRouteState: engine.getRouteState(),
        playbackNodeStates: engine.getNodeStates(),
        playbackLoading: false,
      })
    } catch (error) {
      console.error('Failed to load playback data:', error)
      set({ playbackLoading: false })
    }
  },

  getEffectiveNodes: (): RouteNode[] => {
    const { nodes, isPlaybackMode, playbackNodeStates } = get()
    if (!isPlaybackMode || !playbackNodeStates) return nodes

    return nodes.map((n) => {
      const playbackState = playbackNodeStates[n.id]
      if (!playbackState) return n
      return {
        ...n,
        ...playbackState,
        position: playbackState.position
          ? { ...playbackState.position }
          : n.position,
      } as RouteNode
    })
  },

  getEffectiveRoutes: (): Route[] => {
    const { routes, isPlaybackMode, playbackRouteState, selectedRouteId } = get()
    if (!isPlaybackMode || !playbackRouteState) return routes

    return routes.map((r) => {
      if (r.id !== selectedRouteId) return r
      return {
        ...r,
        ...playbackRouteState,
      } as Route
    })
  },
}))
