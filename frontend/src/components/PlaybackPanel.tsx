import React, { useEffect, useRef, useState } from 'react'
import type { Operation } from '../types'
import { PlaybackEngine } from '../crdt/playbackEngine'

interface PlaybackPanelProps {
  engine: PlaybackEngine | null
  isPlaybackMode: boolean
  onTogglePlaybackMode: () => void
  onLoad: () => Promise<void>
  isLoading: boolean
  selectedRouteName?: string
}

const opTypeColors: Record<string, string> = {
  set: 'bg-blue-500',
  add: 'bg-green-500',
  remove: 'bg-red-500',
  insert: 'bg-purple-500',
  move: 'bg-orange-500',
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
  nodeIds: '节点',
  edges: '连线',
  metadata: '元数据',
}

export const PlaybackPanel: React.FC<PlaybackPanelProps> = ({
  engine,
  isPlaybackMode,
  onTogglePlaybackMode,
  onLoad,
  isLoading,
  selectedRouteName,
}) => {
  const [currentIndex, setCurrentIndex] = useState(-1)
  const [totalSteps, setTotalSteps] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [currentOp, setCurrentOp] = useState<Operation | null>(null)
  const [sliderValue, setSliderValue] = useState(0)
  const unsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!engine) {
      setCurrentIndex(-1)
      setTotalSteps(0)
      setIsPlaying(false)
      setCurrentOp(null)
      setSliderValue(0)
      return
    }

    setTotalSteps(engine.getTotalSteps())
    setCurrentIndex(engine.getCurrentIndex())
    setIsPlaying(engine.isPlayingState())
    setPlaybackSpeed(engine.getPlaybackSpeed())
    setCurrentOp(engine.getCurrentOperation())
    setSliderValue(engine.getCurrentIndex() + 1)

    unsubscribeRef.current = engine.subscribe((state) => {
      setCurrentIndex(state.currentIndex)
      setCurrentOp(state.lastOperation)
      setSliderValue(state.currentIndex + 1)
      setIsPlaying(engine.isPlayingState())
    })

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
      }
    }
  }, [engine])

  const formatValue = (value: any): string => {
    if (value === null || value === undefined) return '-'
    if (typeof value === 'object') {
      if (value.x !== undefined && value.y !== undefined) {
        return `(${value.x.toFixed(1)}, ${value.y.toFixed(1)})`
      }
      return JSON.stringify(value)
    }
    return String(value)
  }

  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('zh-CN', { hour12: false })
  }

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!engine) return
    const newIndex = parseInt(e.target.value, 10) - 1
    engine.jumpToIndex(newIndex)
  }

  const handlePlayPause = () => {
    if (!engine) return
    if (isPlaying) {
      engine.pause()
    } else {
      if (engine.isAtEnd()) {
        engine.resetToInitial()
      }
      engine.play(playbackSpeed)
    }
  }

  const handleStepBack = () => {
    if (!engine) return
    engine.pause()
    engine.stepBackward()
  }

  const handleStepForward = () => {
    if (!engine) return
    engine.pause()
    engine.stepForward()
  }

  const handleReset = () => {
    if (!engine) return
    engine.resetToInitial()
  }

  const handleGoToEnd = () => {
    if (!engine) return
    engine.goToEnd()
  }

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed)
    engine?.setPlaybackSpeed(speed)
  }

  const progress = totalSteps > 0 ? ((currentIndex + 1) / totalSteps) * 100 : 0

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg
            className="w-5 h-5 text-blue-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="font-semibold text-gray-800">操作回放</h3>
          {selectedRouteName && (
            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
              {selectedRouteName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
              isPlaybackMode
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            onClick={onTogglePlaybackMode}
          >
            {isPlaybackMode ? '退出回放' : '进入回放'}
          </button>

          {!engine && (
            <button
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                isLoading
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
              onClick={onLoad}
              disabled={isLoading}
            >
              {isLoading ? '加载中...' : '加载日志'}
            </button>
          )}
        </div>
      </div>

      {engine ? (
        <div className="p-4 space-y-4">
          <div className="relative">
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalSteps}
              value={sliderValue}
              onChange={handleSliderChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="flex justify-between mt-1 text-xs text-gray-500">
              <span>第 {currentIndex + 1} / {totalSteps} 步</span>
              <span>{progress.toFixed(1)}%</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                className="p-2 rounded hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={handleReset}
                disabled={currentIndex < 0}
                title="回到开始"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M4 4a1 1 0 011 1v3.586l3.707-3.707a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L9.586 11H15a1 1 0 110 2H8a2 2 0 01-2-2V5a1 1 0 011-1z" />
                </svg>
              </button>

              <button
                className="p-2 rounded hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={handleStepBack}
                disabled={currentIndex < 0}
                title="后退一步"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M8.445 14.832A1 1 0 0010 14v-2.798l5.445 3.63A1 1 0 0017 14V6a1 1 0 00-1.555-.832L10 8.798V6a1 1 0 00-1.555-.832l-6 4a1 1 0 000 1.664l6 4z" />
                </svg>
              </button>

              <button
                className={`p-3 rounded-full transition-colors ${
                  isPlaying
                    ? 'bg-orange-500 text-white hover:bg-orange-600'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                } disabled:opacity-40 disabled:cursor-not-allowed`}
                onClick={handlePlayPause}
                disabled={totalSteps === 0}
                title={isPlaying ? '暂停' : '播放'}
              >
                {isPlaying ? (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </button>

              <button
                className="p-2 rounded hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={handleStepForward}
                disabled={currentIndex >= totalSteps - 1}
                title="前进一步"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M4.555 5.168A1 1 0 003 6v8a1 1 0 001.555.832L10 11.202V14a1 1 0 001.555.832l6-4a1 1 0 000-1.664l-6-4A1 1 0 0010 6v2.798L4.555 5.168z" />
                </svg>
              </button>

              <button
                className="p-2 rounded hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={handleGoToEnd}
                disabled={currentIndex >= totalSteps - 1}
                title="跳到末尾"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M16 4a1 1 0 011 1v10a1 1 0 11-2 0v-3.586l-3.707 3.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L15 8.586V5a1 1 0 011-1z" />
                </svg>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-500 mr-2">速度:</span>
              {[0.5, 1, 2, 4].map((speed) => (
                <button
                  key={speed}
                  className={`px-2 py-1 text-xs rounded transition-colors ${
                    playbackSpeed === speed
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                  onClick={() => handleSpeedChange(speed)}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>

          {currentOp ? (
            <div className="p-3 bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-100 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      opTypeColors[currentOp.type] || 'bg-gray-400'
                    }`}
                  />
                  <span className="text-xs font-medium text-gray-600">
                    {opTypeLabels[currentOp.type] || currentOp.type}
                  </span>
                  <span className="text-xs text-gray-400">
                    {currentOp.objectType === 'route' ? '线路' : '节点'}
                  </span>
                  {engine.isConcurrentOp(currentOp) && (
                    <span className="text-xs px-1.5 py-0.5 bg-yellow-200 text-yellow-800 rounded font-medium">
                      并发
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400">
                  {formatTime(currentOp.timestamp)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-500 text-xs">字段:</span>
                  <span className="ml-1 font-medium text-gray-800">
                    {fieldLabels[currentOp.field] || currentOp.field}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 text-xs">用户:</span>
                  <span className="ml-1 font-medium text-gray-800">
                    {currentOp.userId.slice(-4)}
                  </span>
                </div>
              </div>

              <div className="mt-2 text-sm">
                <div className="flex items-center gap-2">
                  {currentOp.prevValue !== undefined && (
                    <>
                      <span className="text-gray-500 text-xs">旧值:</span>
                      <span className="font-mono text-gray-600 bg-gray-100 px-2 py-0.5 rounded text-xs line-through">
                        {formatValue(currentOp.prevValue)}
                      </span>
                      <span className="text-gray-400">→</span>
                    </>
                  )}
                  <span className="text-gray-500 text-xs">新值:</span>
                  <span className="font-mono text-gray-800 bg-green-100 px-2 py-0.5 rounded text-xs font-medium">
                    {formatValue(currentOp.value)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-lg">
              {totalSteps === 0
                ? '暂无操作记录'
                : '点击播放按钮或拖动滑块开始回放'}
            </div>
          )}

          {totalSteps > 0 && (
            <div className="border-t border-gray-100 pt-3">
              <div className="text-xs text-gray-500 mb-2">操作时间轴</div>
              <div className="flex gap-1 overflow-x-auto pb-2">
                {Array.from({ length: Math.min(totalSteps, 50) }).map((_, idx) => {
                  const actualIdx =
                    totalSteps > 50
                      ? Math.floor((idx / 50) * totalSteps)
                      : idx
                  const op = engine.getOperations()[actualIdx]
                  const isActive = actualIdx <= currentIndex
                  const isCurrent = actualIdx === currentIndex
                  const isConcurrent = op ? engine.isConcurrentOp(op) : false

                  return (
                    <button
                      key={idx}
                      className={`flex-shrink-0 w-8 h-8 rounded transition-all ${
                        isCurrent
                          ? 'ring-2 ring-blue-500 ring-offset-2 scale-110'
                          : ''
                      } ${
                        isActive
                          ? opTypeColors[op?.type || 'set'] || 'bg-gray-400'
                          : 'bg-gray-200'
                      } ${isConcurrent ? 'border-2 border-yellow-400' : ''}`}
                      onClick={() => engine.jumpToIndex(actualIdx)}
                      title={`${op ? fieldLabels[op.field] || op.field : ''} - Step ${actualIdx + 1}`}
                    />
                  )
                })}
                {totalSteps > 50 && (
                  <span className="text-xs text-gray-400 self-center ml-2">
                    +{totalSteps - 50} 步
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-6 text-center text-gray-400">
          <svg
            className="w-12 h-12 mx-auto mb-2 text-gray-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-sm">选择线路后点击"加载日志"开始回放</p>
        </div>
      )}
    </div>
  )
}
