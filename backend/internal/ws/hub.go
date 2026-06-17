package ws

import (
	"encoding/json"
	"fmt"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"lupulse/internal/crdt"
	"lupulse/internal/models"
)

type Client struct {
	ID       string
	UserID   string
	Conn     *websocket.Conn
	Send     chan *WebSocketMessage
	RoomID   string
	LastSeen time.Time
}

type WebSocketMessage struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

type OperationMessage struct {
	Operation *models.Operation `json:"operation"`
	RoomID    string            `json:"roomId"`
}

type SyncMessage struct {
	RoomID      string              `json:"roomId"`
	VectorClock models.VectorClock `json:"vectorClock"`
	Operations  []*models.Operation `json:"operations"`
}

type JoinMessage struct {
	RoomID string `json:"roomId"`
	UserID string `json:"userId"`
}

type CursorMessage struct {
	UserID   string         `json:"userId"`
	Position models.Position `json:"position"`
	ObjectID string         `json:"objectId"`
}

type Hub struct {
	clients    map[string]*Client
	rooms      map[string]map[string]*Client
	broadcast  chan *WebSocketMessage
	register   chan *Client
	unregister chan *Client
	mu         sync.RWMutex
	crdtEngine *crdt.CRDTEngine
}

func NewHub(crdtEngine *crdt.CRDTEngine) *Hub {
	h := &Hub{
		clients:    make(map[string]*Client),
		rooms:      make(map[string]map[string]*Client),
		broadcast:  make(chan *WebSocketMessage, 256),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		crdtEngine: crdtEngine,
	}
	go h.run()
	return h
}

func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			h.clients[client.ID] = client
			h.mu.Unlock()

		case client := <-h.unregister:
			h.mu.Lock()
			if _, ok := h.clients[client.ID]; ok {
				delete(h.clients, client.ID)
				close(client.Send)
				if client.RoomID != "" {
					if room, ok := h.rooms[client.RoomID]; ok {
						delete(room, client.ID)
					}
				}
			}
			h.mu.Unlock()

		case message := <-h.broadcast:
			h.mu.RLock()
			for _, client := range h.clients {
				select {
				case client.Send <- message:
				default:
					close(client.Send)
					delete(h.clients, client.ID)
				}
			}
			h.mu.RUnlock()
		}
	}
}

func (h *Hub) RegisterClient(client *Client) {
	h.register <- client
}

func (h *Hub) UnregisterClient(client *Client) {
	h.unregister <- client
}

func (h *Hub) BroadcastToRoom(roomID string, message *WebSocketMessage, excludeClientID string) {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if room, ok := h.rooms[roomID]; ok {
		for id, client := range room {
			if id == excludeClientID {
				continue
			}
			select {
			case client.Send <- message:
			default:
			}
		}
	}
}

func (h *Hub) JoinRoom(client *Client, roomID string) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if client.RoomID != "" {
		if oldRoom, ok := h.rooms[client.RoomID]; ok {
			delete(oldRoom, client.ID)
		}
	}

	client.RoomID = roomID

	if _, ok := h.rooms[roomID]; !ok {
		h.rooms[roomID] = make(map[string]*Client)
	}
	h.rooms[roomID][client.ID] = client
}

func (h *Hub) GetRoomClients(roomID string) []*Client {
	h.mu.RLock()
	defer h.mu.RUnlock()

	clients := make([]*Client, 0)
	if room, ok := h.rooms[roomID]; ok {
		for _, c := range room {
			clients = append(clients, c)
		}
	}
	return clients
}

func (c *Client) ReadPump(hub *Hub) {
	defer func() {
		hub.UnregisterClient(c)
		c.Conn.Close()
	}()

	c.Conn.SetReadLimit(65536)
	c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.Conn.SetPongHandler(func(string) error {
		c.Conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		c.LastSeen = time.Now()
		return nil
	})

	for {
		_, rawMessage, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				fmt.Printf("ws error: %v\n", err)
			}
			break
		}

		var msg WebSocketMessage
		if err := json.Unmarshal(rawMessage, &msg); err != nil {
			fmt.Printf("ws unmarshal error: %v\n", err)
			continue
		}

		c.handleMessage(hub, &msg)
	}
}

func (c *Client) handleMessage(hub *Hub, msg *WebSocketMessage) {
	switch msg.Type {
	case "join":
		var joinMsg JoinMessage
		if payloadBytes, ok := msg.Payload.(map[string]interface{}); ok {
			if roomID, ok := payloadBytes["roomId"].(string); ok {
				joinMsg.RoomID = roomID
			}
			if userID, ok := payloadBytes["userId"].(string); ok {
				joinMsg.UserID = userID
			}
		}
		if joinMsg.RoomID != "" {
			hub.JoinRoom(c, joinMsg.RoomID)
			c.UserID = joinMsg.UserID
			c.sendSync(hub, joinMsg.RoomID)
		}

	case "operation":
		var opMsg OperationMessage
		payloadBytes, _ := json.Marshal(msg.Payload)
		json.Unmarshal(payloadBytes, &opMsg)

		if opMsg.Operation != nil && opMsg.RoomID != "" {
			hub.crdtEngine.ApplyOperation(opMsg.Operation)
			hub.BroadcastToRoom(opMsg.RoomID, &WebSocketMessage{
				Type:    "operation",
				Payload: opMsg,
			}, c.ID)
		}

	case "sync":
		var syncMsg SyncMessage
		payloadBytes, _ := json.Marshal(msg.Payload)
		json.Unmarshal(payloadBytes, &syncMsg)

		if syncMsg.RoomID != "" {
			c.sendOperationsSince(hub, syncMsg.RoomID, syncMsg.VectorClock)
		}

	case "cursor":
		var cursorMsg CursorMessage
		payloadBytes, _ := json.Marshal(msg.Payload)
		json.Unmarshal(payloadBytes, &cursorMsg)

		if c.RoomID != "" {
			hub.BroadcastToRoom(c.RoomID, &WebSocketMessage{
				Type:    "cursor",
				Payload: cursorMsg,
			}, c.ID)
		}

	case "ping":
		c.Send <- &WebSocketMessage{
			Type:    "pong",
			Payload: time.Now().Unix(),
		}
	}
}

func (c *Client) sendSync(hub *Hub, roomID string) {
	doc, ok := hub.crdtEngine.GetDocument(roomID)
	if !ok {
		return
	}

	syncMsg := SyncMessage{
		RoomID:      roomID,
		VectorClock: doc.VectorClock,
		Operations:  convertOps(doc.Operations),
	}

	c.Send <- &WebSocketMessage{
		Type:    "sync",
		Payload: syncMsg,
	}
}

func (c *Client) sendOperationsSince(hub *Hub, roomID string, since models.VectorClock) {
	ops, err := hub.crdtEngine.GetOperationsSince(roomID, since)
	if err != nil {
		return
	}

	syncMsg := SyncMessage{
		RoomID:      roomID,
		VectorClock: since,
		Operations:  ops,
	}

	c.Send <- &WebSocketMessage{
		Type:    "sync",
		Payload: syncMsg,
	}
}

func convertOps(ops []models.Operation) []*models.Operation {
	result := make([]*models.Operation, len(ops))
	for i := range ops {
		result[i] = &ops[i]
	}
	return result
}

func (c *Client) WritePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			data, err := json.Marshal(message)
			if err != nil {
				continue
			}

			if err := c.Conn.WriteMessage(websocket.TextMessage, data); err != nil {
				return
			}

		case <-ticker.C:
			c.Conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
