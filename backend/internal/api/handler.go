package api

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"lupulse/internal/auth"
	"lupulse/internal/crdt"
	"lupulse/internal/dag"
	"lupulse/internal/models"
	"lupulse/internal/store"
	"lupulse/internal/ws"
)

type Handler struct {
	store        *store.Store
	permMatrix   *auth.PermissionMatrix
	regionCheck  *auth.RegionChecker
	crdtEngine   *crdt.CRDTEngine
	hub          *ws.Hub
	upgrader     websocket.Upgrader
}

func NewHandler(store *store.Store, permMatrix *auth.PermissionMatrix, regionCheck *auth.RegionChecker, crdtEngine *crdt.CRDTEngine, hub *ws.Hub) *Handler {
	return &Handler{
		store:       store,
		permMatrix:  permMatrix,
		regionCheck: regionCheck,
		crdtEngine:  crdtEngine,
		hub:         hub,
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				return true
			},
		},
	}
}

func (h *Handler) AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetHeader("X-User-ID")
		if userID == "" {
			userID = c.Query("userId")
		}
		if userID == "" {
			userID = "user-1"
		}

		user, ok := h.store.GetUser(userID)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "user not found"})
			c.Abort()
			return
		}

		c.Set("user", user)
		c.Next()
	}
}

func getUser(c *gin.Context) *models.User {
	user, _ := c.Get("user")
	return user.(*models.User)
}

func (h *Handler) GetRoutes(c *gin.Context) {
	user := getUser(c)
	routes := h.store.GetRoutes()

	result := make([]map[string]interface{}, 0)
	for _, route := range routes {
		if !h.regionCheck.CanAccessRoute(user, route) {
			continue
		}
		filtered := h.permMatrix.FilterRoute(user.Role, route)
		result = append(result, filtered)
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

func (h *Handler) GetRoute(c *gin.Context) {
	user := getUser(c)
	id := c.Param("id")

	route, ok := h.store.GetRoute(id)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "route not found"})
		return
	}

	if !h.regionCheck.CanAccessRoute(user, route) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission to access this route"})
		return
	}

	filtered := h.permMatrix.FilterRoute(user.Role, route)
	c.JSON(http.StatusOK, gin.H{"data": filtered})
}

func (h *Handler) CreateRoute(c *gin.Context) {
	user := getUser(c)

	if !h.permMatrix.CanWrite(user.Role, "route", "name") {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission to create route"})
		return
	}

	var req struct {
		Name    string            `json:"name"`
		Status  models.RouteStatus `json:"status"`
		Carrier string            `json:"carrier"`
		Region  string            `json:"region"`
		NodeIDs []string          `json:"nodeIds"`
		Edges   []models.RouteEdge `json:"edges"`
	}

	if err := c.BindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	nodes := make([]*models.RouteNode, 0)
	for _, nodeID := range req.NodeIDs {
		if node, ok := h.store.GetNode(nodeID); ok {
			nodes = append(nodes, node)
		}
	}

	tempRoute := &models.Route{
		ID:      "temp",
		NodeIDs: req.NodeIDs,
		Edges:   req.Edges,
	}

	graph, err := dag.BuildRouteGraph(tempRoute, nodes)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if hasCycle, cyclePath := graph.HasCycle(); hasCycle {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":     "route has cycle",
			"cyclePath": cyclePath,
		})
		return
	}

	route := &models.Route{
		Name:    req.Name,
		Status:  req.Status,
		Carrier: req.Carrier,
		Region:  req.Region,
		NodeIDs: req.NodeIDs,
		Edges:   req.Edges,
	}

	if user.Role == models.RoleRegionalDispatcher {
		route.Region = user.Region
	}

	created := h.store.CreateRoute(route)

	doc := h.crdtEngine.CreateDocument(created.ID, "route")
	doc.Data["id"] = created.ID
	doc.Data["name"] = created.Name
	doc.Data["status"] = created.Status
	doc.Data["carrier"] = created.Carrier
	doc.Data["region"] = created.Region
	doc.Data["nodeIds"] = created.NodeIDs
	doc.Data["edges"] = created.Edges

	filtered := h.permMatrix.FilterRoute(user.Role, created)
	c.JSON(http.StatusCreated, gin.H{"data": filtered})
}

func (h *Handler) UpdateRoute(c *gin.Context) {
	user := getUser(c)
	id := c.Param("id")

	route, ok := h.store.GetRoute(id)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "route not found"})
		return
	}

	if !h.regionCheck.CanAccessRoute(user, route) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	var updates map[string]interface{}
	if err := c.BindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	for field := range updates {
		if !h.permMatrix.CanWrite(user.Role, "route", field) {
			c.JSON(http.StatusForbidden, gin.H{"error": "no permission to modify field: " + field})
			return
		}
	}

	updated, ok := h.store.UpdateRoute(id, updates)
	if !ok {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update failed"})
		return
	}

	for field, value := range updates {
		op := h.crdtEngine.CreateSetOperation(id, "route", field, value, user.ID)
		h.crdtEngine.ApplyOperation(op)
		h.store.AddOperationLog(op)
	}

	filtered := h.permMatrix.FilterRoute(user.Role, updated)
	c.JSON(http.StatusOK, gin.H{"data": filtered})
}

func (h *Handler) GetNodes(c *gin.Context) {
	user := getUser(c)
	nodes := h.store.GetNodes()

	result := make([]map[string]interface{}, 0)
	for _, node := range nodes {
		if !h.regionCheck.CanAccessNode(user, node) {
			continue
		}
		filtered := h.permMatrix.FilterNode(user.Role, node)
		result = append(result, filtered)
	}

	c.JSON(http.StatusOK, gin.H{"data": result})
}

func (h *Handler) GetNode(c *gin.Context) {
	user := getUser(c)
	id := c.Param("id")

	node, ok := h.store.GetNode(id)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "node not found"})
		return
	}

	if !h.regionCheck.CanAccessNode(user, node) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	filtered := h.permMatrix.FilterNode(user.Role, node)
	c.JSON(http.StatusOK, gin.H{"data": filtered})
}

func (h *Handler) CreateNode(c *gin.Context) {
	user := getUser(c)

	if !h.permMatrix.CanWrite(user.Role, "node", "name") {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	var req models.RouteNode
	if err := c.BindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if user.Role == models.RoleRegionalDispatcher {
		req.Region = user.Region
	}

	created := h.store.CreateNode(&req)

	doc := h.crdtEngine.CreateDocument(created.ID, "node")
	doc.Data["id"] = created.ID
	doc.Data["name"] = created.Name
	doc.Data["type"] = created.Type
	doc.Data["position"] = created.Position
	doc.Data["region"] = created.Region
	doc.Data["metadata"] = created.Metadata

	filtered := h.permMatrix.FilterNode(user.Role, created)
	c.JSON(http.StatusCreated, gin.H{"data": filtered})
}

func (h *Handler) UpdateNode(c *gin.Context) {
	user := getUser(c)
	id := c.Param("id")

	node, ok := h.store.GetNode(id)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "node not found"})
		return
	}

	if !h.regionCheck.CanAccessNode(user, node) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	var updates map[string]interface{}
	if err := c.BindJSON(&updates); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	for field := range updates {
		if !h.permMatrix.CanWrite(user.Role, "node", field) {
			c.JSON(http.StatusForbidden, gin.H{"error": "no permission to modify field: " + field})
			return
		}
	}

	updated, ok := h.store.UpdateNode(id, updates)
	if !ok {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "update failed"})
		return
	}

	for field, value := range updates {
		op := h.crdtEngine.CreateSetOperation(id, "node", field, value, user.ID)
		h.crdtEngine.ApplyOperation(op)
		h.store.AddOperationLog(op)
	}

	filtered := h.permMatrix.FilterNode(user.Role, updated)
	c.JSON(http.StatusOK, gin.H{"data": filtered})
}

func (h *Handler) ValidateRouteDAG(c *gin.Context) {
	user := getUser(c)
	id := c.Param("id")

	route, ok := h.store.GetRoute(id)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "route not found"})
		return
	}

	if !h.regionCheck.CanAccessRoute(user, route) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	nodes := make([]*models.RouteNode, 0)
	for _, nodeID := range route.NodeIDs {
		if node, ok := h.store.GetNode(nodeID); ok {
			nodes = append(nodes, node)
		}
	}

	graph, err := dag.BuildRouteGraph(route, nodes)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	hasCycle, cyclePath := graph.HasCycle()
	topoOrder, _ := graph.TopologicalSort()

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"hasCycle":   hasCycle,
			"cyclePath":  cyclePath,
			"topoOrder":  topoOrder,
			"nodeCount":  len(route.NodeIDs),
			"edgeCount":  len(route.Edges),
		},
	})
}

func (h *Handler) GetOperationLogs(c *gin.Context) {
	user := getUser(c)
	objectID := c.Query("objectId")
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	offset, _ := strconv.Atoi(c.DefaultQuery("offset", "0"))

	logs := h.store.GetOperationLogs(objectID, limit, offset)

	filteredLogs := make([]*models.Operation, 0)
	for _, log := range logs {
		if objectID != "" {
			if route, ok := h.store.GetRoute(objectID); ok {
				if !h.regionCheck.CanAccessRoute(user, route) {
					continue
				}
			}
			if node, ok := h.store.GetNode(objectID); ok {
				if !h.regionCheck.CanAccessNode(user, node) {
					continue
				}
			}
		}
		if h.permMatrix.CanRead(user.Role, log.ObjectType, log.Field) {
			filteredLogs = append(filteredLogs, log)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"data":  filteredLogs,
		"total": len(filteredLogs),
	})
}

func (h *Handler) GetCurrentUser(c *gin.Context) {
	user := getUser(c)
	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"id":     user.ID,
			"name":   user.Name,
			"role":   user.Role,
			"region": user.Region,
		},
	})
}

func (h *Handler) GetUsers(c *gin.Context) {
	users := h.store.GetUsers()
	c.JSON(http.StatusOK, gin.H{"data": users})
}

func (h *Handler) GetPlaybackOperations(c *gin.Context) {
	user := getUser(c)
	routeID := c.Param("id")

	route, ok := h.store.GetRoute(routeID)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "route not found"})
		return
	}

	if !h.regionCheck.CanAccessRoute(user, route) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	routeOps := h.store.GetOperationLogsForPlayback(routeID)

	relatedObjectIDs := make([]string, 0)
	relatedObjectIDs = append(relatedObjectIDs, route.NodeIDs...)

	for _, nodeID := range route.NodeIDs {
		nodeOps := h.store.GetOperationLogsForPlayback(nodeID)
		routeOps = append(routeOps, nodeOps...)
	}

	allOps := make([]*models.Operation, 0, len(routeOps))
	seenIDs := make(map[string]bool)
	for _, op := range routeOps {
		if seenIDs[op.ID] {
			continue
		}
		if h.permMatrix.CanRead(user.Role, op.ObjectType, op.Field) {
			allOps = append(allOps, op)
			seenIDs[op.ID] = true
		}
	}

	allOps = models.SortOperationsTopological(allOps)

	concurrentGroups := models.DetectConcurrentGroups(allOps)

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"operations":      allOps,
			"concurrentGroups": concurrentGroups,
			"total":           len(allOps),
		},
	})
}

func (h *Handler) GetPlaybackInitialState(c *gin.Context) {
	user := getUser(c)
	routeID := c.Param("id")

	route, ok := h.store.GetRoute(routeID)
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "route not found"})
		return
	}

	if !h.regionCheck.CanAccessRoute(user, route) {
		c.JSON(http.StatusForbidden, gin.H{"error": "no permission"})
		return
	}

	routeState, nodeStates := h.store.GetInitialStateForPlayback(routeID)

	filteredRouteState := h.permMatrix.FilterFields(user.Role, "route", routeState)
	filteredNodeStates := make(map[string]map[string]interface{})
	for nodeID, state := range nodeStates {
		filteredNodeStates[nodeID] = h.permMatrix.FilterFields(user.Role, "node", state)
	}

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"routeState": filteredRouteState,
			"nodeStates": filteredNodeStates,
		},
	})
}

func (h *Handler) WebSocketHandler(c *gin.Context) {
	conn, err := h.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	clientID := uuid.New().String()
	client := &ws.Client{
		ID:       clientID,
		Conn:     conn,
		Send:     make(chan *ws.WebSocketMessage, 256),
		LastSeen: time.Now(),
	}

	h.hub.RegisterClient(client)

	go client.WritePump()
	go client.ReadPump(h.hub)
}
