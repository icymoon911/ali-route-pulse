import React, { useState, useEffect } from 'react'
import type { Operation } from '../types'
import { useAppStore } from '../store/appStore'

interface OperationLogPanelProps {
  objectId?: string
}

const opTypeLabels: Record<string, string> = {
  set: '修改',
  add: '添加',
  remove: '删除',
  insert: '插入',
  move: '移动',
}

const fieldLabels: Record<string, string> = {
  name: '名称',
  status: '状态',
  carrier: '承运商',
  position: '位置',
  type: '类型',
  region: '区域',
  nodeIds: '节点列表',
  edges: '边列表',
  metadata: '元数据',
}

export const OperationLogPanel: React.FC<OperationLogPanelProps> = ({ objectId }) => {
  const [logs, setLogs] = useState<Operation[]>([])
  const [isExpanded, setIsExpanded] = useState(true)
  const loadOperations = useAppStore((state) => state.loadOperations)
  const operations = useAppStore((state) => state.operations)

  useEffect(() => {
    loadOperations(objectId)
  }, [objectId, loadOperations])

  useEffect(() => {
    setLogs(operations)
  }, [operations])

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('zh-CN', { hour12: false })
  }

  const formatValue = (value: any) => {
    if (value === null || value === undefined) return '-'
    if (typeof value === 'object') {
      if (value.x !== undefined && value.y !== undefined) {
        return `(${value.x.toFixed(1)}, ${value.y.toFixed(1)})`
      }
      return JSON.stringify(value)
    }
    return String(value)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
      <div
        className="px-4 py-3 border-b border-gray-200 flex items-center justify-between cursor-pointer hover:bg-gray-50"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <svg
            className={`w-4 h-4 text-gray-500 transition-transform ${
              isExpanded ? 'rotate-90' : ''
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
          <h3 className="font-semibold text-gray-800">操作日志</h3>
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {logs.length}条
          </span>
        </div>
        <button
          className="text-xs text-blue-600 hover:text-blue-800"
          onClick={(e) => {
            e.stopPropagation()
            loadOperations(objectId)
          }}
        >
          刷新
        </button>
      </div>

      {isExpanded && (
        <div className="max-h-64 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              暂无操作记录
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {logs.map((log, index) => (
                <div
                  key={log.id + '-' + index}
                  className="px-4 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                          log.type === 'set'
                            ? 'bg-blue-100 text-blue-700'
                            : log.type === 'add'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {opTypeLabels[log.type] || log.type}
                      </span>
                      <span className="text-gray-600">
                        {fieldLabels[log.field] || log.field}
                      </span>
                    </div>
                    <span className="text-gray-400">{formatTime(log.timestamp)}</span>
                  </div>
                  <div className="mt-1 text-sm text-gray-500">
                    <span className="text-gray-400">用户{log.userId.slice(-2)}:</span>
                    {' → '}
                    <span className="font-mono text-gray-700">
                      {formatValue(log.value)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-gray-400">
                    对象: {log.objectType} - {log.objectId.slice(0, 8)}...
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
