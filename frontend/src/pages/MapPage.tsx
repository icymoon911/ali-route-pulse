import { useEffect, useMemo } from 'react'
import { Header } from '../components/Header'
import { Sidebar } from '../components/Sidebar'
import { MapCanvas } from '../components/MapCanvas'
import { OperationLogPanel } from '../components/OperationLogPanel'
import { DAGPanel } from '../components/DAGPanel'
import { PermissionMatrixPanel } from '../components/PermissionMatrixPanel'
import { PlaybackPanel } from '../components/PlaybackPanel'
import { useAppStore } from '../store/appStore'
import type { User } from '../types'

export function MapPage() {
  const currentUser = useAppStore((state) => state.currentUser)
  const users = useAppStore((state) => state.users)
  const selectedRouteId = useAppStore((state) => state.selectedRouteId)
  const selectedNodeId = useAppStore((state) => state.selectedNodeId)
  const selectRoute = useAppStore((state) => state.selectRoute)
  const selectNode = useAppStore((state) => state.selectNode)
  const updateNodePosition = useAppStore((state) => state.updateNodePosition)
  const loadUsers = useAppStore((state) => state.loadUsers)
  const loadRoutes = useAppStore((state) => state.loadRoutes)
  const loadNodes = useAppStore((state) => state.loadNodes)
  const setCurrentUser = useAppStore((state) => state.setCurrentUser)
  const initWS = useAppStore((state) => state.initWS)
  const joinRoom = useAppStore((state) => state.joinRoom)
  const getEffectiveNodes = useAppStore((state) => state.getEffectiveNodes)
  const getEffectiveRoutes = useAppStore((state) => state.getEffectiveRoutes)
  const isPlaybackMode = useAppStore((state) => state.isPlaybackMode)
  const playbackEngine = useAppStore((state) => state.playbackEngine)
  const playbackLoading = useAppStore((state) => state.playbackLoading)
  const togglePlaybackMode = useAppStore((state) => state.togglePlaybackMode)
  const loadPlaybackData = useAppStore((state) => state.loadPlaybackData)
  const routes = useAppStore((state) => state.routes)
  const nodes = useAppStore((state) => state.nodes)

  const effectiveNodes = useMemo(() => getEffectiveNodes(), [getEffectiveNodes, isPlaybackMode, selectedRouteId, nodes])
  const effectiveRoutes = useMemo(() => getEffectiveRoutes(), [getEffectiveRoutes, isPlaybackMode, selectedRouteId, routes])

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId),
    [routes, selectedRouteId]
  )

  useEffect(() => {
    const init = async () => {
      try {
        await loadUsers()
        await loadRoutes()
        await loadNodes()
      } catch (e) {
        console.error('加载数据失败:', e)
      }
    }
    init()
    initWS()
  }, [])

  useEffect(() => {
    if (users.length > 0 && !currentUser) {
      const savedUserId = localStorage.getItem('userId')
      const user = users.find((u) => u.id === savedUserId) || users[0]
      setCurrentUser(user)
    }
  }, [users, currentUser, setCurrentUser])

  useEffect(() => {
    if (selectedRouteId && currentUser && !isPlaybackMode) {
      joinRoom(selectedRouteId)
    }
  }, [selectedRouteId, currentUser, joinRoom, isPlaybackMode])

  const handleSwitchUser = (user: User) => {
    setCurrentUser(user)
  }

  const handleLoadPlayback = async () => {
    if (selectedRouteId) {
      await loadPlaybackData(selectedRouteId)
    }
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <Header
        users={users}
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
      />

      {isPlaybackMode && (
        <div className="bg-gradient-to-r from-amber-100 to-yellow-100 border-b border-yellow-300 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-amber-700 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="text-sm font-medium text-amber-800">回放模式 - 实时协作已暂停</span>
          </div>
          <span className="text-xs text-amber-700">地图只读，正在展示历史状态</span>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          routes={effectiveRoutes}
          nodes={effectiveNodes}
          selectedRouteId={selectedRouteId}
          selectedNodeId={selectedNodeId}
          onSelectRoute={selectRoute}
          onSelectNode={selectNode}
        />

        <div className="flex-1 p-4 flex flex-col overflow-hidden gap-4">
          <div className="flex-1">
            <MapCanvas
              nodes={effectiveNodes}
              routes={effectiveRoutes}
              selectedNodeId={selectedNodeId}
              selectedRouteId={selectedRouteId}
              onSelectNode={isPlaybackMode ? () => {} : selectNode}
              onSelectRoute={isPlaybackMode ? () => {} : selectRoute}
              onUpdateNodePosition={isPlaybackMode ? async () => {} : updateNodePosition}
              readOnly={isPlaybackMode}
            />
          </div>

          <div className="grid grid-cols-3 gap-4 flex-shrink-0">
            <OperationLogPanel objectId={selectedRouteId || undefined} />
            <DAGPanel routeId={selectedRouteId} />
            <PlaybackPanel
              engine={playbackEngine}
              isPlaybackMode={isPlaybackMode}
              onTogglePlaybackMode={togglePlaybackMode}
              onLoad={handleLoadPlayback}
              isLoading={playbackLoading}
              selectedRouteName={selectedRoute?.name}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
