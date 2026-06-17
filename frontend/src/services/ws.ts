import type {
  WSMessage,
  JoinMessage,
  OperationMessage,
  SyncMessage,
  Operation,
  Position,
} from '../types'

export class WSClient {
  private ws: WebSocket | null = null
  private url: string
  private reconnectAttempts = 0
  private maxReconnectAttempts = 10
  private reconnectDelay = 1000
  private isManualClose = false
  private messageHandlers: Map<string, Set<(payload: any) => void>> = new Map()
  private connectionListeners: Set<(connected: boolean) => void> = new Set()

  constructor(url: string) {
    this.url = url
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url)
        this.isManualClose = false

        this.ws.onopen = () => {
          console.log('[WS] 连接已建立')
          this.reconnectAttempts = 0
          this.notifyConnectionListeners(true)
          resolve()
        }

        this.ws.onmessage = (event) => {
          try {
            const message: WSMessage = JSON.parse(event.data)
            this.handleMessage(message)
          } catch (e) {
            console.error('[WS] 消息解析失败:', e)
          }
        }

        this.ws.onerror = (error) => {
          console.error('[WS] 连接错误:', error)
          reject(error)
        }

        this.ws.onclose = (event) => {
          console.log('[WS] 连接关闭:', event.code, event.reason)
          this.notifyConnectionListeners(false)

          if (!this.isManualClose) {
            this.scheduleReconnect()
          }
        }
      } catch (e) {
        reject(e)
      }
    })
  }

  disconnect() {
    this.isManualClose = true
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[WS] 达到最大重连次数')
      return
    }

    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1)

    console.log(`[WS] ${delay / 1000}秒后尝试第${this.reconnectAttempts}次重连...`)

    setTimeout(() => {
      if (!this.isManualClose) {
        this.connect().catch(() => {})
      }
    }, delay)
  }

  private handleMessage(message: WSMessage) {
    const handlers = this.messageHandlers.get(message.type)
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(message.payload)
        } catch (e) {
          console.error(`[WS] 处理${message.type}消息失败:`, e)
        }
      }
    }
  }

  send(type: string, payload: any) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[WS] 连接未就绪，消息已丢弃')
      return false
    }

    const message: WSMessage = { type, payload }
    this.ws.send(JSON.stringify(message))
    return true
  }

  joinRoom(roomId: string, userId: string) {
    const payload: JoinMessage = { roomId, userId }
    this.send('join', payload)
  }

  sendOperation(roomId: string, operation: Operation) {
    const payload: OperationMessage = { operation, roomId }
    this.send('operation', payload)
  }

  requestSync(roomId: string, vectorClock: Record<string, number>) {
    const payload: SyncMessage = {
      roomId,
      vectorClock,
      operations: [],
    }
    this.send('sync', payload)
  }

  sendCursor(position: Position, objectId: string, userId: string) {
    this.send('cursor', {
      userId,
      position,
      objectId,
    })
  }

  on(type: string, handler: (payload: any) => void): () => void {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, new Set())
    }
    this.messageHandlers.get(type)!.add(handler)

    return () => {
      this.messageHandlers.get(type)?.delete(handler)
    }
  }

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.connectionListeners.add(listener)
    return () => this.connectionListeners.delete(listener)
  }

  private notifyConnectionListeners(connected: boolean) {
    for (const listener of this.connectionListeners) {
      listener(connected)
    }
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN
  }
}
