package store

import (
	"sync"
	"time"

	"github.com/google/uuid"
	"lupulse/internal/models"
)

type Store struct {
	mu        sync.RWMutex
	routes    map[string]*models.Route
	nodes     map[string]*models.RouteNode
	users     map[string]*models.User
	opLogs    []*models.Operation
}

func NewStore() *Store {
	s := &Store{
		routes:  make(map[string]*models.Route),
		nodes:   make(map[string]*models.RouteNode),
		users:   make(map[string]*models.User),
		opLogs:  make([]*models.Operation, 0),
	}
	s.seedData()
	return s
}

func (s *Store) seedData() {
	now := time.Now()

	node1 := &models.RouteNode{
		ID:     "node-1",
		Name:   "北京仓库",
		Type:   models.NodeTypeWarehouse,
		Position: models.Position{X: 120, Y: 100},
		Region: "north",
		Metadata: models.NodeMeta{
			Capacity:    1000,
			Description: "华北区域中心仓库",
		},
	}
	node2 := &models.RouteNode{
		ID:     "node-2",
		Name:   "天津转运中心",
		Type:   models.NodeTypeHub,
		Position: models.Position{X: 280, Y: 150},
		Region: "north",
		Metadata: models.NodeMeta{
			Capacity:    500,
			Description: "天津分拨中心",
		},
	}
	node3 := &models.RouteNode{
		ID:     "node-3",
		Name:   "济南配送站",
		Type:   models.NodeTypeStop,
		Position: models.Position{X: 400, Y: 220},
		Region: "north",
		Metadata: models.NodeMeta{
			Capacity:    200,
			Description: "济南末端配送站",
		},
	}
	node4 := &models.RouteNode{
		ID:     "node-4",
		Name:   "上海仓库",
		Type:   models.NodeTypeWarehouse,
		Position: models.Position{X: 520, Y: 280},
		Region: "east",
		Metadata: models.NodeMeta{
			Capacity:    1200,
			Description: "华东区域中心仓库",
		},
	}
	node5 := &models.RouteNode{
		ID:     "node-5",
		Name:   "杭州转运中心",
		Type:   models.NodeTypeHub,
		Position: models.Position{X: 600, Y: 350},
		Region: "east",
		Metadata: models.NodeMeta{
			Capacity:    600,
			Description: "杭州分拨中心",
		},
	}
	node6 := &models.RouteNode{
		ID:     "node-6",
		Name:   "南京配送站",
		Type:   models.NodeTypeStop,
		Position: models.Position{X: 460, Y: 380},
		Region: "east",
		Metadata: models.NodeMeta{
			Capacity:    250,
			Description: "南京末端配送站",
		},
	}

	s.nodes[node1.ID] = node1
	s.nodes[node2.ID] = node2
	s.nodes[node3.ID] = node3
	s.nodes[node4.ID] = node4
	s.nodes[node5.ID] = node5
	s.nodes[node6.ID] = node6

	route1 := &models.Route{
		ID:      "route-1",
		Name:    "华北干线A线",
		Status:  models.RouteStatusActive,
		Carrier: "顺丰速运",
		Region:  "north",
		NodeIDs: []string{"node-1", "node-2", "node-3"},
		Edges: []models.RouteEdge{
			{From: "node-1", To: "node-2", Distance: 120, Duration: 2.5},
			{From: "node-2", To: "node-3", Distance: 180, Duration: 3.0},
		},
		CreatedAt: now,
		UpdatedAt: now,
		Version:   1,
	}
	route2 := &models.Route{
		ID:      "route-2",
		Name:    "华东干线B线",
		Status:  models.RouteStatusActive,
		Carrier: "中通快递",
		Region:  "east",
		NodeIDs: []string{"node-4", "node-5", "node-6"},
		Edges: []models.RouteEdge{
			{From: "node-4", To: "node-5", Distance: 150, Duration: 2.0},
			{From: "node-5", To: "node-6", Distance: 280, Duration: 3.5},
		},
		CreatedAt: now,
		UpdatedAt: now,
		Version:   1,
	}

	s.routes[route1.ID] = route1
	s.routes[route2.ID] = route2

	user1 := &models.User{
		ID:     "user-1",
		Name:   "张管理员",
		Role:   models.RoleAdmin,
		Region: "all",
	}
	user2 := &models.User{
		ID:     "user-2",
		Name:   "李调度员",
		Role:   models.RoleRegionalDispatcher,
		Region: "north",
	}
	user3 := &models.User{
		ID:     "user-3",
		Name:   "王协调员",
		Role:   models.RoleCrossRegionCoordinator,
		Region: "all",
	}
	user4 := &models.User{
		ID:     "user-4",
		Name:   "赵观察员",
		Role:   models.RoleViewer,
		Region: "all",
	}

	s.users[user1.ID] = user1
	s.users[user2.ID] = user2
	s.users[user3.ID] = user3
	s.users[user4.ID] = user4

	s.seedOperationLogs(now, node1, node2, node3, node4, node5, node6, route1, route2, user1, user2, user3)
}

func (s *Store) seedOperationLogs(
	baseNow time.Time,
	node1, node2, node3, node4, node5, node6 *models.RouteNode,
	route1, route2 *models.Route,
	user1, user2, user3 *models.User,
) {
	opTime := baseNow.Add(-2 * time.Hour)
	addOp := func(op *models.Operation) {
		op.ID = uuid.New().String()
		op.Timestamp = opTime
		s.opLogs = append(s.opLogs, op)
		opTime = opTime.Add(45 * time.Second)
	}

	makeVC := func(clocks map[string]int64) models.VectorClock {
		vc := make(models.VectorClock)
		for k, v := range clocks {
			vc[k] = v
		}
		return vc
	}

	nodeIDs := []interface{}{node1.ID, node2.ID, node3.ID}
	s1Edges := []interface{}{
		map[string]interface{}{
			"from": node1.ID, "to": node2.ID,
			"distance": 120.0, "duration": 2.5,
		},
	}
	s1NodeIDs := []interface{}{node1.ID, node2.ID}

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "name",
		Value:       "华北干线A线",
		PrevValue:   "",
		VectorClock: makeVC(map[string]int64{user2.ID: 1}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "nodeIds",
		Value:       s1NodeIDs,
		PrevValue:   []interface{}{},
		VectorClock: makeVC(map[string]int64{user2.ID: 2}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "edges",
		Value:       s1Edges,
		PrevValue:   []interface{}{},
		VectorClock: makeVC(map[string]int64{user2.ID: 3}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "node",
		ObjectID:    node2.ID,
		Field:       "position",
		Value:       map[string]interface{}{"x": 300.0, "y": 170.0},
		PrevValue:   map[string]interface{}{"x": 280.0, "y": 150.0},
		VectorClock: makeVC(map[string]int64{user2.ID: 4}),
		UserID:      user2.ID,
	})

	vcConcurrentA := makeVC(map[string]int64{user2.ID: 4, user1.ID: 1})
	vcConcurrentB := makeVC(map[string]int64{user2.ID: 4, user3.ID: 1})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "node",
		ObjectID:    node2.ID,
		Field:       "position",
		Value:       map[string]interface{}{"x": 310.0, "y": 165.0},
		PrevValue:   map[string]interface{}{"x": 300.0, "y": 170.0},
		VectorClock: vcConcurrentA,
		UserID:      user1.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "carrier",
		Value:       "京东物流",
		PrevValue:   "顺丰速运",
		VectorClock: vcConcurrentB,
		UserID:      user3.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "nodeIds",
		Value:       nodeIDs,
		PrevValue:   s1NodeIDs,
		VectorClock: makeVC(map[string]int64{user2.ID: 5, user1.ID: 1, user3.ID: 1}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "node",
		ObjectID:    node3.ID,
		Field:       "position",
		Value:       map[string]interface{}{"x": 420.0, "y": 240.0},
		PrevValue:   map[string]interface{}{"x": 400.0, "y": 220.0},
		VectorClock: makeVC(map[string]int64{user2.ID: 6, user1.ID: 1, user3.ID: 1}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "node",
		ObjectID:    node3.ID,
		Field:       "name",
		Value:       "济南历城配送站",
		PrevValue:   "济南配送站",
		VectorClock: makeVC(map[string]int64{user2.ID: 7, user1.ID: 1, user3.ID: 1}),
		UserID:      user2.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "route",
		ObjectID:    route1.ID,
		Field:       "status",
		Value:       "active",
		PrevValue:   "draft",
		VectorClock: makeVC(map[string]int64{user1.ID: 2, user2.ID: 7, user3.ID: 1}),
		UserID:      user1.ID,
	})

	addOp(&models.Operation{
		Type:        models.OpSet,
		ObjectType:  "node",
		ObjectID:    node1.ID,
		Field:       "position",
		Value:       map[string]interface{}{"x": 115.0, "y": 105.0},
		PrevValue:   map[string]interface{}{"x": 120.0, "y": 100.0},
		VectorClock: makeVC(map[string]int64{user2.ID: 8, user1.ID: 2, user3.ID: 1}),
		UserID:      user2.ID,
	})
}

func (s *Store) GetRoutes() []*models.Route {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]*models.Route, 0, len(s.routes))
	for _, r := range s.routes {
		result = append(result, r)
	}
	return result
}

func (s *Store) GetRoute(id string) (*models.Route, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	route, ok := s.routes[id]
	return route, ok
}

func (s *Store) CreateRoute(route *models.Route) *models.Route {
	s.mu.Lock()
	defer s.mu.Unlock()

	if route.ID == "" {
		route.ID = uuid.New().String()
	}
	now := time.Now()
	route.CreatedAt = now
	route.UpdatedAt = now
	route.Version = 1
	s.routes[route.ID] = route
	return route
}

func (s *Store) UpdateRoute(id string, updates map[string]interface{}) (*models.Route, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	route, ok := s.routes[id]
	if !ok {
		return nil, false
	}

	if name, ok := updates["name"].(string); ok {
		route.Name = name
	}
	if status, ok := updates["status"].(string); ok {
		route.Status = models.RouteStatus(status)
	}
	if carrier, ok := updates["carrier"].(string); ok {
		route.Carrier = carrier
	}
	if nodeIDs, ok := updates["nodeIds"].([]string); ok {
		route.NodeIDs = nodeIDs
	}
	if edges, ok := updates["edges"].([]models.RouteEdge); ok {
		route.Edges = edges
	}

	route.UpdatedAt = time.Now()
	route.Version++
	return route, true
}

func (s *Store) DeleteRoute(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.routes[id]; !ok {
		return false
	}
	delete(s.routes, id)
	return true
}

func (s *Store) GetNodes() []*models.RouteNode {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]*models.RouteNode, 0, len(s.nodes))
	for _, n := range s.nodes {
		result = append(result, n)
	}
	return result
}

func (s *Store) GetNode(id string) (*models.RouteNode, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	node, ok := s.nodes[id]
	return node, ok
}

func (s *Store) CreateNode(node *models.RouteNode) *models.RouteNode {
	s.mu.Lock()
	defer s.mu.Unlock()

	if node.ID == "" {
		node.ID = uuid.New().String()
	}
	s.nodes[node.ID] = node
	return node
}

func (s *Store) UpdateNode(id string, updates map[string]interface{}) (*models.RouteNode, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	node, ok := s.nodes[id]
	if !ok {
		return nil, false
	}

	if name, ok := updates["name"].(string); ok {
		node.Name = name
	}
	if nodeType, ok := updates["type"].(string); ok {
		node.Type = models.NodeType(nodeType)
	}
	if position, ok := updates["position"].(models.Position); ok {
		node.Position = position
	}
	if positionMap, ok := updates["position"].(map[string]interface{}); ok {
		if x, ok := positionMap["x"].(float64); ok {
			node.Position.X = x
		}
		if y, ok := positionMap["y"].(float64); ok {
			node.Position.Y = y
		}
	}
	if region, ok := updates["region"].(string); ok {
		node.Region = region
	}

	return node, true
}

func (s *Store) DeleteNode(id string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.nodes[id]; !ok {
		return false
	}
	delete(s.nodes, id)
	return true
}

func (s *Store) GetUser(id string) (*models.User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	user, ok := s.users[id]
	return user, ok
}

func (s *Store) GetUsers() []*models.User {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]*models.User, 0, len(s.users))
	for _, u := range s.users {
		result = append(result, u)
	}
	return result
}

func (s *Store) AddOperationLog(op *models.Operation) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.opLogs = append(s.opLogs, op)
}

func (s *Store) GetOperationLogs(objectID string, limit, offset int) []*models.Operation {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]*models.Operation, 0)
	count := 0

	for i := len(s.opLogs) - 1; i >= 0; i-- {
		op := s.opLogs[i]
		if objectID == "" || op.ObjectID == objectID {
			if offset > 0 {
				offset--
				continue
			}
			result = append(result, op)
			count++
			if limit > 0 && count >= limit {
				break
			}
		}
	}

	return result
}

func (s *Store) GetOperationLogsForPlayback(objectID string) []*models.Operation {
	s.mu.RLock()
	defer s.mu.RUnlock()

	result := make([]*models.Operation, 0)

	for i := 0; i < len(s.opLogs); i++ {
		op := s.opLogs[i]
		if objectID == "" || op.ObjectID == objectID {
			result = append(result, op)
		}
	}

	return models.SortOperationsTopological(result)
}

func (s *Store) GetInitialStateForPlayback(routeID string) (map[string]interface{}, map[string]map[string]interface{}) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	routeState := make(map[string]interface{})
	nodeStates := make(map[string]map[string]interface{})

	route, routeOk := s.routes[routeID]
	if routeOk {
		routeState["id"] = route.ID
		routeState["name"] = route.Name
		routeState["status"] = route.Status
		routeState["carrier"] = route.Carrier
		routeState["region"] = route.Region
		routeState["nodeIds"] = make([]string, 0)
		routeState["edges"] = make([]models.RouteEdge, 0)

		for _, nodeID := range route.NodeIDs {
			if node, ok := s.nodes[nodeID]; ok {
				nodeStates[nodeID] = map[string]interface{}{
					"id":       node.ID,
					"name":     node.Name,
					"type":     node.Type,
					"position": node.Position,
					"region":   node.Region,
					"metadata": node.Metadata,
				}
			}
		}
	}

	return routeState, nodeStates
}
