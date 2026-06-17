import React, { useRef, useState, useEffect, useCallback } from 'react'
import type { RouteNode, Route, Position } from '../types'
import { canWrite } from '../utils/permissions'
import { useAppStore } from '../store/appStore'

interface MapCanvasProps {
  nodes: RouteNode[]
  routes: Route[]
  selectedNodeId: string | null
  selectedRouteId: string | null
  onSelectNode: (id: string) => void
  onSelectRoute: (id: string) => void
  onUpdateNodePosition: (nodeId: string, position: Position) => void
  readOnly?: boolean
}

const nodeColors = {
  warehouse: '#ef4444',
  hub: '#3b82f6',
  stop: '#22c55e',
}

const nodeIcons = {
  warehouse: '仓',
  hub: '转',
  stop: '配',
}

export const MapCanvas: React.FC<MapCanvasProps> = ({
  nodes,
  routes,
  selectedNodeId,
  selectedRouteId,
  onSelectNode,
  onSelectRoute,
  onUpdateNodePosition,
  readOnly = false,
}) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState<Position>({ x: 0, y: 0 })
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, width: 800, height: 600 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState<Position>({ x: 0, y: 0 })
  const currentUser = useAppStore((state) => state.currentUser)
  const cursors = useAppStore((state) => state.cursors)
  const sendCursor = useAppStore((state) => state.sendCursor)
  const isPlaybackMode = useAppStore((state) => state.isPlaybackMode)
  const selectedRoute = routes.find((r) => r.id === selectedRouteId)

  const getSvgPoint = useCallback((clientX: number, clientY: number): Position => {
    if (!svgRef.current) return { x: 0, y: 0 }
    const rect = svgRef.current.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * viewBox.width + viewBox.x
    const y = ((clientY - rect.top) / rect.height) * viewBox.height + viewBox.y
    return { x, y }
  }, [viewBox])

  const handleNodeMouseDown = (e: React.MouseEvent, node: RouteNode) => {
    e.stopPropagation()
    onSelectNode(node.id)

    if (!currentUser || !canWrite(currentUser.role, 'node', 'position') || readOnly) {
      return
    }

    const point = getSvgPoint(e.clientX, e.clientY)
    setDraggingNodeId(node.id)
    setDragOffset({
      x: point.x - node.position.x,
      y: point.y - node.position.y,
    })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    const point = getSvgPoint(e.clientX, e.clientY)

    if (selectedRouteId) {
      sendCursor(point, selectedRouteId)
    }

    if (draggingNodeId) {
      const newPosition = {
        x: point.x - dragOffset.x,
        y: point.y - dragOffset.y,
      }
      onUpdateNodePosition(draggingNodeId, newPosition)
      return
    }

    if (isPanning) {
      const dx = e.clientX - panStart.x
      const dy = e.clientY - panStart.y
      const scale = viewBox.width / 800
      setViewBox((prev) => ({
        ...prev,
        x: prev.x - dx * scale,
        y: prev.y - dy * scale,
      }))
      setPanStart({ x: e.clientX, y: e.clientY })
    }
  }

  const handleMouseUp = () => {
    setDraggingNodeId(null)
    setIsPanning(false)
  }

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button === 1 || e.shiftKey) {
      setIsPanning(true)
      setPanStart({ x: e.clientX, y: e.clientY })
    }
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const scale = e.deltaY > 0 ? 1.1 : 0.9
    const point = getSvgPoint(e.clientX, e.clientY)

    setViewBox((prev) => {
      const newWidth = prev.width * scale
      const newHeight = prev.height * scale
      const newX = point.x - (point.x - prev.x) * scale
      const newY = point.y - (point.y - prev.y) * scale
      return { x: newX, y: newY, width: newWidth, height: newHeight }
    })
  }

  const handleRouteClick = (e: React.MouseEvent, routeId: string) => {
    e.stopPropagation()
    onSelectRoute(routeId)
  }

  const renderEdges = (route: Route, isSelected: boolean) => {
    return route.edges.map((edge, idx) => {
      const fromNode = nodes.find((n) => n.id === edge.from)
      const toNode = nodes.find((n) => n.id === edge.to)
      if (!fromNode || !toNode) return null

      return (
        <g key={`${route.id}-edge-${idx}`}>
          <line
            x1={fromNode.position.x}
            y1={fromNode.position.y}
            x2={toNode.position.x}
            y2={toNode.position.y}
            stroke={isSelected ? '#3b82f6' : '#94a3b8'}
            strokeWidth={isSelected ? 3 : 2}
            strokeDasharray={isSelected ? '' : '5,5'}
            className="cursor-pointer transition-all hover:stroke-blue-500"
            onClick={(e) => handleRouteClick(e, route.id)}
          />
          <circle
            cx={(fromNode.position.x + toNode.position.x) / 2}
            cy={(fromNode.position.y + toNode.position.y) / 2}
            r={8}
            fill={isSelected ? '#3b82f6' : '#cbd5e1'}
            className="cursor-pointer"
            onClick={(e) => handleRouteClick(e, route.id)}
          />
        </g>
      )
    })
  }

  const renderNode = (node: RouteNode) => {
    const isSelected = node.id === selectedNodeId
    const canEdit = currentUser && canWrite(currentUser.role, 'node', 'position') && !readOnly

    return (
      <g
        key={node.id}
        transform={`translate(${node.position.x}, ${node.position.y})`}
        className={`${canEdit ? 'cursor-move' : 'cursor-pointer'} group`}
        onMouseDown={(e) => handleNodeMouseDown(e, node)}
      >
        <circle
          r={isSelected ? 28 : 24}
          fill={nodeColors[node.type]}
          stroke={isSelected ? '#fbbf24' : 'white'}
          strokeWidth={isSelected ? 3 : 2}
          className="transition-all"
        />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fill="white"
          fontSize="14"
          fontWeight="bold"
          style={{ pointerEvents: 'none' }}
        >
          {nodeIcons[node.type]}
        </text>
        <g transform="translate(0, 36)">
          <rect
            x={-node.name.length * 6 - 8}
            y={-10}
            width={node.name.length * 12 + 16}
            height={20}
            rx={4}
            fill="rgba(255,255,255,0.9)"
            className="opacity-0 group-hover:opacity-100 transition-opacity"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fill="#1e293b"
            fontSize="12"
            className="opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ pointerEvents: 'none' }}
          >
            {node.name}
          </text>
        </g>
      </g>
    )
  }

  const renderCursors = () => {
    if (!currentUser) return null

    return Object.entries(cursors)
      .filter(([userId]) => userId !== currentUser.id)
      .map(([userId, cursor]) => (
        <g
          key={userId}
          transform={`translate(${cursor.position.x}, ${cursor.position.y})`}
        >
          <path
            d="M0,0 L12,10 L7,12 L5,18 Z"
            fill="#f59e0b"
            stroke="white"
            strokeWidth="1"
          />
          <text
            x={14}
            y={14}
            fill="#f59e0b"
            fontSize="11"
            fontWeight="bold"
          >
            用户{userId.slice(-2)}
          </text>
        </g>
      ))
  }

  return (
    <div className="relative w-full h-full bg-slate-100 rounded-lg overflow-hidden">
      <svg
        ref={svgRef}
        className="w-full h-full"
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onMouseDown={handleCanvasMouseDown}
        onWheel={handleWheel}
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="0.5"
            />
          </pattern>
        </defs>
        <rect
          x={viewBox.x - 1000}
          y={viewBox.y - 1000}
          width={viewBox.width + 2000}
          height={viewBox.height + 2000}
          fill="url(#grid)"
        />

        {routes.map((route) => (
          <g key={route.id}>{renderEdges(route, route.id === selectedRouteId)}</g>
        ))}

        {nodes.map(renderNode)}

        {renderCursors()}
      </svg>

      <div className="absolute bottom-4 left-4 flex gap-2">
        <button
          className="px-3 py-1.5 bg-white rounded shadow text-sm hover:bg-gray-50"
          onClick={() => setViewBox({ x: 0, y: 0, width: 800, height: 600 })}
        >
          重置视图
        </button>
      </div>

      <div className="absolute bottom-4 right-4 text-xs text-gray-500 bg-white/80 px-2 py-1 rounded">
        滚轮缩放 | Shift+拖动平移
      </div>
    </div>
  )
}
