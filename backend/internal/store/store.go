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
