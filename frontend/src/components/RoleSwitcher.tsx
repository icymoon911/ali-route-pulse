import React, { useState } from 'react'
import type { Role, User } from '../types'
import { roleLabels, roleDescriptions } from '../utils/permissions'
import { useAppStore } from '../store/appStore'

interface RoleSwitcherProps {
  users: User[]
  currentUser: User | null
  onSwitch: (user: User) => void
}

export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  users,
  currentUser,
  onSwitch,
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const isOfflineMode = useAppStore((state) => state.isOfflineMode)
  const toggleOfflineMode = useAppStore((state) => state.toggleOfflineMode)
  const isConnected = useAppStore((state) => state.isConnected)
  const pendingOps = useAppStore((state) => state.pendingOps)
  const syncOfflineOps = useAppStore((state) => state.syncOfflineOps)

  const roleColors: Record<Role, string> = {
    admin: 'bg-purple-500',
    regional_dispatcher: 'bg-blue-500',
    cross_region_coordinator: 'bg-orange-500',
    viewer: 'bg-gray-500',
  }

  return (
    <div className="relative">
      <button
        className="flex items-center gap-3 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div
          className={`w-2 h-2 rounded-full ${roleColors[currentUser?.role || 'viewer']}`}
        />
        <div className="text-left">
          <div className="text-sm font-medium text-gray-800">
            {currentUser?.name || '未登录'}
          </div>
          <div className="text-xs text-gray-500">
            {currentUser ? roleLabels[currentUser.role] : ''}
          </div>
        </div>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50">
          <div className="p-3 border-b border-gray-100">
            <h4 className="text-sm font-semibold text-gray-700">切换角色演示</h4>
            <p className="text-xs text-gray-400 mt-1">
              点击切换当前用户角色，体验不同权限
            </p>
          </div>

          <div className="p-2 max-h-64 overflow-y-auto">
            {users.map((user) => (
              <button
                key={user.id}
                className={`w-full p-3 rounded-lg text-left transition-colors ${
                  currentUser?.id === user.id
                    ? 'bg-blue-50 border border-blue-200'
                    : 'hover:bg-gray-50'
                }`}
                onClick={() => {
                  onSwitch(user)
                  setIsOpen(false)
                }}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2 h-2 rounded-full ${roleColors[user.role]}`}
                  />
                  <span className="font-medium text-gray-800">{user.name}</span>
                  {currentUser?.id === user.id && (
                    <span className="text-xs text-blue-600 ml-auto">当前</span>
                  )}
                </div>
                <div className="text-xs text-gray-500 mt-1 ml-4">
                  {roleLabels[user.role]}
                </div>
                <div className="text-xs text-gray-400 mt-1 ml-4">
                  {roleDescriptions[user.role]}
                </div>
              </button>
            ))}
          </div>

          <div className="p-3 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">离线模式</span>
              <button
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  isOfflineMode ? 'bg-blue-500' : 'bg-gray-300'
                }`}
                onClick={toggleOfflineMode}
              >
                <span
                  className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    isOfflineMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <p className="text-xs text-gray-400">
              {isOfflineMode
                ? `离线中，已缓存 ${pendingOps.length} 条操作`
                : '在线模式，操作实时同步'}
            </p>
            {isOfflineMode && pendingOps.length > 0 && (
              <button
                className="mt-2 w-full py-1.5 bg-blue-500 text-white text-sm rounded hover:bg-blue-600 transition-colors"
                onClick={syncOfflineOps}
              >
                同步离线操作
              </button>
            )}
          </div>

          <div className="p-3 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isConnected ? 'bg-green-500' : 'bg-red-500'
                }`}
              />
              <span className="text-xs text-gray-500">
                {isConnected ? 'WebSocket 已连接' : 'WebSocket 未连接'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
