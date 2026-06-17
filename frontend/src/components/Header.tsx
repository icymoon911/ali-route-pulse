import React from 'react'
import { RoleSwitcher } from './RoleSwitcher'
import { useAppStore } from '../store/appStore'
import type { User } from '../types'

interface HeaderProps {
  users: User[]
  currentUser: User | null
  onSwitchUser: (user: User) => void
}

export const Header: React.FC<HeaderProps> = ({
  users,
  currentUser,
  onSwitchUser,
}) => {
  const conflicts = useAppStore((state) => state.conflicts)
  const clearConflicts = useAppStore((state) => state.clearConflicts)

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-700 rounded-lg flex items-center justify-center">
          <svg
            className="w-6 h-6 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-800">路脉</h1>
          <p className="text-xs text-gray-500">物流调度实时协作平台</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {conflicts.length > 0 && (
          <div className="relative">
            <button
              className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 border border-yellow-200 text-yellow-700 rounded-lg text-sm hover:bg-yellow-100 transition-colors"
              onClick={clearConflicts}
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <span>{conflicts.length}个冲突</span>
            </button>
          </div>
        )}

        <div className="h-8 w-px bg-gray-200" />

        <RoleSwitcher
          users={users}
          currentUser={currentUser}
          onSwitch={onSwitchUser}
        />
      </div>
    </header>
  )
}
