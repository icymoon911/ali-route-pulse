import { useEffect } from 'react'
import { Header } from '../components/Header'
import { Sidebar } from '../components/Sidebar'
import { MapCanvas } from '../components/MapCanvas'
import { OperationLogPanel } from '../components/OperationLogPanel'
import { DAGPanel } from '../components/DAGPanel'
import { PermissionMatrixPanel } from '../components/PermissionMatrixPanel'
import { useAppStore } from '../store/appStore'
import type { User } from '../types'

export function MapPage() {
  const currentUser = useAppStore((state) => state.currentUser)
  const users = useAppStore((state) => state.users)
  const routes = useAppStore((state) => state.routes)
  const nodes = useAppStore((state) => state.nodes)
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
    if (selectedRouteId && currentUser) {
      joinRoom(selectedRouteId)
    }
  }, [selectedRouteId, currentUser, joinRoom])

  const handleSwitchUser = (user: User) => {
    setCurrentUser(user)
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <Header
        users={users}
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          routes={routes}
          nodes={nodes}
          selectedRouteId={selectedRouteId}
          selectedNodeId={selectedNodeId}
          onSelectRoute={selectRoute}
          onSelectNode={selectNode}
        />

        <div className="flex-1 p-4 flex flex-col overflow-hidden">
          <div className="flex-1 mb-4">
            <MapCanvas
              nodes={nodes}
              routes={routes}
              selectedNodeId={selectedNodeId}
              selectedRouteId={selectedRouteId}
              onSelectNode={selectNode}
              onSelectRoute={selectRoute}
              onUpdateNodePosition={updateNodePosition}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <OperationLogPanel objectId={selectedRouteId || undefined} />
            <DAGPanel routeId={selectedRouteId} />
            <PermissionMatrixPanel />
          </div>
        </div>
      </div>
    </div>
  )
}
