import React, { useState } from 'react'
import type { Role } from '../types'
import { roleLabels } from '../utils/permissions'

const permissionMatrix = {
  admin: {
    route: {
      name: '可写',
      carrier: '可写',
      status: '可写',
      nodeIds: '可写',
      edges: '可写',
      region: '可写',
    },
    node: {
      name: '可写',
      position: '可写',
      type: '可写',
      region: '可写',
      metadata: '可写',
    },
  },
  regional_dispatcher: {
    route: {
      name: '可写',
      carrier: '只读',
      status: '可写',
      nodeIds: '可写',
      edges: '可写',
      region: '只读',
    },
    node: {
      name: '可写',
      position: '可写',
      type: '可写',
      region: '只读',
      metadata: '可写',
    },
  },
  cross_region_coordinator: {
    route: {
      name: '只读',
      carrier: '可写',
      status: '只读',
      nodeIds: '只读',
      edges: '只读',
      region: '只读',
    },
    node: {
      name: '只读',
      position: '只读',
      type: '只读',
      region: '只读',
      metadata: '只读',
    },
  },
  viewer: {
    route: {
      name: '只读',
      carrier: '只读',
      status: '只读',
      nodeIds: '只读',
      edges: '只读',
      region: '只读',
    },
    node: {
      name: '只读',
      position: '只读',
      type: '只读',
      region: '只读',
      metadata: '只读',
    },
  },
}

const fieldLabels: Record<string, string> = {
  name: '名称',
  carrier: '承运商',
  status: '状态',
  nodeIds: '节点列表',
  edges: '边列表',
  region: '区域',
  position: '位置',
  type: '类型',
  metadata: '元数据',
}

export const PermissionMatrixPanel: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false)

  const getPermStyle = (perm: string) => {
    if (perm === '可写') {
      return 'bg-green-100 text-green-700 border-green-200'
    }
    if (perm === '只读') {
      return 'bg-blue-100 text-blue-700 border-blue-200'
    }
    return 'bg-gray-100 text-gray-500 border-gray-200'
  }

  const roles: Role[] = [
    'admin',
    'regional_dispatcher',
    'cross_region_coordinator',
    'viewer',
  ]

  return (
    <div className="bg-white border border-gray-200 rounded-lg">
      <button
        className="w-full px-4 py-3 border-b border-gray-200 flex items-center justify-between hover:bg-gray-50"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <svg
            className="w-4 h-4 text-gray-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <span className="font-semibold text-gray-800">权限矩阵说明</span>
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${
            isExpanded ? 'rotate-180' : ''
          }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isExpanded && (
        <div className="p-4 overflow-x-auto">
          <div className="mb-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">运输线路 (route)</h4>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500">字段</th>
                  {roles.map((role) => (
                    <th
                      key={role}
                      className="px-2 py-1.5 text-center text-xs font-medium text-gray-500"
                    >
                      {roleLabels[role]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {Object.keys(fieldLabels)
                  .filter((f) => permissionMatrix.admin.route[f as keyof typeof permissionMatrix.admin.route])
                  .map((field) => (
                    <tr key={field}>
                      <td className="px-2 py-1.5 text-gray-700">{fieldLabels[field]}</td>
                      {roles.map((role) => (
                        <td key={role} className="px-2 py-1.5 text-center">
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded border ${getPermStyle(
                              (permissionMatrix[role] as any).route[field] || '无'
                            )}`}
                          >
                            {(permissionMatrix[role] as any).route[field] || '无'}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">节点 (node)</h4>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-2 py-1.5 text-left text-xs font-medium text-gray-500">字段</th>
                  {roles.map((role) => (
                    <th
                      key={role}
                      className="px-2 py-1.5 text-center text-xs font-medium text-gray-500"
                    >
                      {roleLabels[role]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {Object.keys(fieldLabels)
                  .filter((f) => permissionMatrix.admin.node[f as keyof typeof permissionMatrix.admin.node])
                  .map((field) => (
                    <tr key={field}>
                      <td className="px-2 py-1.5 text-gray-700">{fieldLabels[field]}</td>
                      {roles.map((role) => (
                        <td key={role} className="px-2 py-1.5 text-center">
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded border ${getPermStyle(
                              (permissionMatrix[role] as any).node[field] || '无'
                            )}`}
                          >
                            {(permissionMatrix[role] as any).node[field] || '无'}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 p-3 bg-gray-50 rounded-lg text-xs text-gray-600">
            <p className="font-medium text-gray-700 mb-1">区域权限规则：</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>管理员、跨区域协调员、观察员：可查看所有区域</li>
              <li>区域调度员：只能查看和修改本区域的线路和节点</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}
