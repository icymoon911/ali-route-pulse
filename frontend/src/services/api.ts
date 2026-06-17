import type {
  Route,
  RouteNode,
  User,
  Operation,
} from '../types'

const API_BASE = '/api/v1'

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const userId = localStorage.getItem('userId') || 'user-1'

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-User-ID': userId,
      ...options.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  }

  const data = await response.json()
  return data.data as T
}

export const api = {
  getCurrentUser(): Promise<User> {
    return request<User>('/user/current')
  },

  getUsers(): Promise<User[]> {
    return request<User[]>('/users')
  },

  getRoutes(): Promise<Route[]> {
    return request<Route[]>('/routes')
  },

  getRoute(id: string): Promise<Route> {
    return request<Route>(`/routes/${id}`)
  },

  createRoute(data: Partial<Route>): Promise<Route> {
    return request<Route>('/routes', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  updateRoute(id: string, data: Record<string, any>): Promise<Route> {
    return request<Route>(`/routes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  getRouteDAG(id: string): Promise<{
    hasCycle: boolean
    cyclePath: string[]
    topoOrder: string[]
    nodeCount: number
    edgeCount: number
  }> {
    return request<any>(`/routes/${id}/dag`)
  },

  getNodes(): Promise<RouteNode[]> {
    return request<RouteNode[]>('/nodes')
  },

  getNode(id: string): Promise<RouteNode> {
    return request<RouteNode>(`/nodes/${id}`)
  },

  createNode(data: Partial<RouteNode>): Promise<RouteNode> {
    return request<RouteNode>('/nodes', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  updateNode(id: string, data: Record<string, any>): Promise<RouteNode> {
    return request<RouteNode>(`/nodes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  },

  getOperationLogs(
    objectId?: string,
    limit = 50,
    offset = 0
  ): Promise<Operation[]> {
    const params = new URLSearchParams()
    if (objectId) params.set('objectId', objectId)
    params.set('limit', String(limit))
    params.set('offset', String(offset))
    return request<Operation[]>(`/operation-logs?${params.toString()}`)
  },

  getPlaybackOperations(routeId: string): Promise<{
    operations: Operation[]
    concurrentGroups: Operation[][]
    total: number
  }> {
    return request<any>(`/routes/${routeId}/playback/operations`)
  },

  getPlaybackInitialState(routeId: string): Promise<{
    routeState: Record<string, any>
    nodeStates: Record<string, Record<string, any>>
  }> {
    return request<any>(`/routes/${routeId}/playback/initial-state`)
  },
}
