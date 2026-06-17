import React, { useState, useEffect } from 'react'
import { api } from '../services/api'
import { useAppStore } from '../store/appStore'

interface DAGPanelProps {
  routeId: string | null
}

export const DAGPanel: React.FC<DAGPanelProps> = ({ routeId }) => {
  const [dagInfo, setDagInfo] = useState<{
    hasCycle: boolean
    cyclePath: string[]
    topoOrder: string[]
    nodeCount: number
    edgeCount: number
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const nodes = useAppStore((state) => state.nodes)

  useEffect(() => {
    if (!routeId) {
      setDagInfo(null)
      return
    }

    let mounted = true
    setLoading(true)

    api
      .getRouteDAG(routeId)
      .then((data) => {
        if (mounted) {
          setDagInfo(data)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [routeId])

  if (!routeId) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <h3 className="font-semibold text-gray-800 mb-2">DAG 拓扑验证</h3>
        <p className="text-sm text-gray-400">请选择一条线路查看拓扑结构</p>
      </div>
    )
  }

  const getNodeName = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    return node?.name || nodeId
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg">
      <div className="px-4 py-3 border-b border-gray-200">
        <h3 className="font-semibold text-gray-800">DAG 拓扑验证</h3>
        <p className="text-xs text-gray-500 mt-0.5">
          检测运输线路是否有环，验证 DAG 结构
        </p>
      </div>

      {loading ? (
        <div className="p-8 text-center text-gray-400">
          <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-sm mt-2">加载中...</p>
        </div>
      ) : dagInfo ? (
        <div className="p-4 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                dagInfo.hasCycle
                  ? 'bg-red-100 text-red-600'
                  : 'bg-green-100 text-green-600'
              }`}
            >
              {dagInfo.hasCycle ? (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </div>
            <div>
              <p
                className={`font-medium ${
                  dagInfo.hasCycle ? 'text-red-700' : 'text-green-700'
                }`}
              >
                {dagInfo.hasCycle ? '检测到循环' : '拓扑结构有效'}
              </p>
              <p className="text-xs text-gray-500">
                {dagInfo.hasCycle
                  ? '线路中存在循环依赖，需要修复'
                  : '线路为有效的有向无环图'}
              </p>
            </div>
          </div>

          {dagInfo.hasCycle && dagInfo.cyclePath.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-sm font-medium text-red-700 mb-2">循环路径</p>
              <div className="flex flex-wrap items-center gap-1">
                {dagInfo.cyclePath.map((nodeId, idx) => (
                  <React.Fragment key={nodeId + idx}>
                    <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded">
                      {getNodeName(nodeId)}
                    </span>
                    {idx < dagInfo.cyclePath.length - 1 && (
                      <span className="text-red-400">→</span>
                    )}
                  </React.Fragment>
                ))}
                <span className="text-red-400">→</span>
                <span className="text-xs px-2 py-1 bg-red-200 text-red-800 rounded">
                  {getNodeName(dagInfo.cyclePath[0])}
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="text-center p-2 bg-gray-50 rounded">
              <p className="text-lg font-bold text-gray-800">{dagInfo.nodeCount}</p>
              <p className="text-xs text-gray-500">节点数</p>
            </div>
            <div className="text-center p-2 bg-gray-50 rounded">
              <p className="text-lg font-bold text-gray-800">{dagInfo.edgeCount}</p>
              <p className="text-xs text-gray-500">边数</p>
            </div>
            <div className="text-center p-2 bg-gray-50 rounded">
              <p className="text-lg font-bold text-gray-800">
                {dagInfo.nodeCount - dagInfo.edgeCount}
              </p>
              <p className="text-xs text-gray-500">连通度</p>
            </div>
          </div>

          {dagInfo.topoOrder.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">拓扑排序</p>
              <div className="flex flex-wrap items-center gap-1">
                {dagInfo.topoOrder.map((nodeId, idx) => (
                  <React.Fragment key={nodeId}>
                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                      {idx + 1}. {getNodeName(nodeId)}
                    </span>
                    {idx < dagInfo.topoOrder.length - 1 && (
                      <span className="text-gray-300">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
