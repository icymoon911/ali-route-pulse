import React from 'react'
import type { Route, RouteNode } from '../types'
import { roleLabels, canWrite, canRead } from '../utils/permissions'
import { useAppStore } from '../store/appStore'

interface SidebarProps {
  routes: Route[]
  nodes: RouteNode[]
  selectedRouteId: string | null
  selectedNodeId: string | null
  onSelectRoute: (id: string) => void
  onSelectNode: (id: string) => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  routes,
  nodes,
  selectedRouteId,
  selectedNodeId,
  onSelectRoute,
  onSelectNode,
}) => {
  const currentUser = useAppStore((state) => state.currentUser)
  const updateRouteField = useAppStore((state) => state.updateRouteField)
  const updateNodeField = useAppStore((state) => state.updateNodeField)

  const selectedRoute = routes.find((r) => r.id === selectedRouteId)
  const selectedNode = nodes.find((n) => n.id === selectedNodeId)

  if (!currentUser) return null

  const canEditRouteField = (field: string) =>
    canWrite(currentUser.role, 'route', field)
  const canReadRouteField = (field: string) =>
    canRead(currentUser.role, 'route', field)
  const canEditNodeField = (field: string) =>
    canWrite(currentUser.role, 'node', field)
  const canReadNodeField = (field: string) =>
    canRead(currentUser.role, 'node', field)

  const statusColors = {
    active: 'bg-green-100 text-green-700',
    inactive: 'bg-gray-100 text-gray-600',
    planning: 'bg-yellow-100 text-yellow-700',
  }

  const statusLabels = {
    active: '运行中',
    inactive: '已停用',
    planning: '规划中',
  }

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-bold text-gray-800">运输线路</h2>
        <p className="text-xs text-gray-500 mt-1">
          当前角色: {roleLabels[currentUser.role]}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="p-4">
          <h3 className="text-sm font-semibold text-gray-600 mb-2">线路列表</h3>
          <div className="space-y-2">
            {routes.map((route) => (
              <div
                key={route.id}
                className={`p-3 rounded-lg border cursor-pointer transition-all ${
                  selectedRouteId === route.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => onSelectRoute(route.id)}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-800">{route.name}</span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      statusColors[route.status]
                    }`}
                  >
                    {statusLabels[route.status]}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  承运商: {canReadRouteField('carrier') ? route.carrier : '***'}
                </div>
                <div className="text-xs text-gray-500">
                  区域: {route.region} | {route.nodeIds.length}个节点
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-gray-100">
          <h3 className="text-sm font-semibold text-gray-600 mb-2">节点列表</h3>
          <div className="space-y-1">
            {nodes.map((node) => (
              <div
                key={node.id}
                className={`p-2 rounded border cursor-pointer text-sm ${
                  selectedNodeId === node.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
                onClick={() => onSelectNode(node.id)}
              >
                <span className="font-medium">{node.name}</span>
                <span className="text-gray-400 text-xs ml-2">
                  {node.type === 'warehouse' && '仓库'}
                  {node.type === 'hub' && '转运'}
                  {node.type === 'stop' && '配送'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {selectedRoute && (
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <h3 className="font-semibold text-gray-800 mb-3">线路详情</h3>
          <div className="space-y-3">
            {canReadRouteField('name') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">线路名称</label>
                {canEditRouteField('name') ? (
                  <input
                    type="text"
                    value={selectedRoute.name}
                    onChange={(e) =>
                      updateRouteField(selectedRoute.id, 'name', e.target.value)
                    }
                    className="w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <p className="text-sm text-gray-700">{selectedRoute.name}</p>
                )}
              </div>
            )}

            {canReadRouteField('carrier') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">承运商</label>
                {canEditRouteField('carrier') ? (
                  <input
                    type="text"
                    value={selectedRoute.carrier}
                    onChange={(e) =>
                      updateRouteField(selectedRoute.id, 'carrier', e.target.value)
                    }
                    className="w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <p className="text-sm text-gray-700">{selectedRoute.carrier}</p>
                )}
              </div>
            )}

            {canReadRouteField('status') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">状态</label>
                {canEditRouteField('status') ? (
                  <select
                    value={selectedRoute.status}
                    onChange={(e) =>
                      updateRouteField(selectedRoute.id, 'status', e.target.value)
                    }
                    className="w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:border-blue-500"
                  >
                    <option value="active">运行中</option>
                    <option value="inactive">已停用</option>
                    <option value="planning">规划中</option>
                  </select>
                ) : (
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      statusColors[selectedRoute.status]
                    }`}
                  >
                    {statusLabels[selectedRoute.status]}
                  </span>
                )}
              </div>
            )}

            {canReadRouteField('nodeIds') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">
                  节点 ({selectedRoute.nodeIds.length})
                </label>
                <div className="flex flex-wrap gap-1">
                  {selectedRoute.nodeIds.map((nodeId) => {
                    const node = nodes.find((n) => n.id === nodeId)
                    return (
                      <span
                        key={nodeId}
                        className="text-xs px-2 py-0.5 bg-gray-200 rounded"
                      >
                        {node?.name || nodeId}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedNode && (
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <h3 className="font-semibold text-gray-800 mb-3">节点详情</h3>
          <div className="space-y-3">
            {canReadNodeField('name') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">节点名称</label>
                {canEditNodeField('name') ? (
                  <input
                    type="text"
                    value={selectedNode.name}
                    onChange={(e) =>
                      updateNodeField(selectedNode.id, 'name', e.target.value)
                    }
                    className="w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:border-blue-500"
                  />
                ) : (
                  <p className="text-sm text-gray-700">{selectedNode.name}</p>
                )}
              </div>
            )}

            {canReadNodeField('type') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">节点类型</label>
                {canEditNodeField('type') ? (
                  <select
                    value={selectedNode.type}
                    onChange={(e) =>
                      updateNodeField(selectedNode.id, 'type', e.target.value)
                    }
                    className="w-full px-2 py-1.5 border rounded text-sm focus:outline-none focus:border-blue-500"
                  >
                    <option value="warehouse">仓库</option>
                    <option value="hub">转运中心</option>
                    <option value="stop">配送站</option>
                  </select>
                ) : (
                  <p className="text-sm text-gray-700">
                    {selectedNode.type === 'warehouse' && '仓库'}
                    {selectedNode.type === 'hub' && '转运中心'}
                    {selectedNode.type === 'stop' && '配送站'}
                  </p>
                )}
              </div>
            )}

            {canReadNodeField('position') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">位置</label>
                <p className="text-sm text-gray-600 font-mono">
                  ({selectedNode.position.x.toFixed(1)}, {selectedNode.position.y.toFixed(1)})
                </p>
                {canEditNodeField('position') && (
                  <p className="text-xs text-gray-400 mt-1">在画布上拖拽调整</p>
                )}
              </div>
            )}

            {canReadNodeField('region') && (
              <div>
                <label className="text-xs text-gray-500 block mb-1">所属区域</label>
                <p className="text-sm text-gray-700">{selectedNode.region}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
