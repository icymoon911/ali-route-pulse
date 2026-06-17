package dag

import (
	"errors"
	"fmt"

	"lupulse/internal/models"
)

type Graph struct {
	nodes map[string]*models.RouteNode
	edges []models.RouteEdge
	adj   map[string][]string
	revAdj map[string][]string
}

func NewGraph() *Graph {
	return &Graph{
		nodes:  make(map[string]*models.RouteNode),
		edges:  make([]models.RouteEdge, 0),
		adj:    make(map[string][]string),
		revAdj: make(map[string][]string),
	}
}

func (g *Graph) AddNode(node *models.RouteNode) {
	g.nodes[node.ID] = node
	if _, ok := g.adj[node.ID]; !ok {
		g.adj[node.ID] = make([]string, 0)
	}
	if _, ok := g.revAdj[node.ID]; !ok {
		g.revAdj[node.ID] = make([]string, 0)
	}
}

func (g *Graph) RemoveNode(nodeID string) {
	delete(g.nodes, nodeID)
	delete(g.adj, nodeID)
	delete(g.revAdj, nodeID)

	newEdges := make([]models.RouteEdge, 0)
	for _, e := range g.edges {
		if e.From != nodeID && e.To != nodeID {
			newEdges = append(newEdges, e)
		}
	}
	g.edges = newEdges

	for from := range g.adj {
		newNext := make([]string, 0)
		for _, to := range g.adj[from] {
			if to != nodeID {
				newNext = append(newNext, to)
			}
		}
		g.adj[from] = newNext
	}

	for to := range g.revAdj {
		newPrev := make([]string, 0)
		for _, from := range g.revAdj[to] {
			if from != nodeID {
				newPrev = append(newPrev, from)
			}
		}
		g.revAdj[to] = newPrev
	}
}

func (g *Graph) AddEdge(from, to string, distance, duration float64) error {
	if _, ok := g.nodes[from]; !ok {
		return fmt.Errorf("node %s not found", from)
	}
	if _, ok := g.nodes[to]; !ok {
		return fmt.Errorf("node %s not found", to)
	}

	for _, e := range g.edges {
		if e.From == from && e.To == to {
			return fmt.Errorf("edge from %s to %s already exists", from, to)
		}
	}

	edge := models.RouteEdge{
		From:     from,
		To:       to,
		Distance: distance,
		Duration: duration,
	}
	g.edges = append(g.edges, edge)
	g.adj[from] = append(g.adj[from], to)
	g.revAdj[to] = append(g.revAdj[to], from)

	return nil
}

func (g *Graph) RemoveEdge(from, to string) {
	newEdges := make([]models.RouteEdge, 0)
	for _, e := range g.edges {
		if !(e.From == from && e.To == to) {
			newEdges = append(newEdges, e)
		}
	}
	g.edges = newEdges

	newNext := make([]string, 0)
	for _, n := range g.adj[from] {
		if n != to {
			newNext = append(newNext, n)
		}
	}
	g.adj[from] = newNext

	newPrev := make([]string, 0)
	for _, n := range g.revAdj[to] {
		if n != from {
			newPrev = append(newPrev, n)
		}
	}
	g.revAdj[to] = newPrev
}

func (g *Graph) GetNodes() map[string]*models.RouteNode {
	return g.nodes
}

func (g *Graph) GetEdges() []models.RouteEdge {
	return g.edges
}

func (g *Graph) HasCycle() (bool, []string) {
	visited := make(map[string]bool)
	recStack := make(map[string]bool)
	path := make([]string, 0)

	var dfs func(nodeID string) (bool, []string)
	dfs = func(nodeID string) (bool, []string) {
		visited[nodeID] = true
		recStack[nodeID] = true
		path = append(path, nodeID)

		for _, neighbor := range g.adj[nodeID] {
			if !visited[neighbor] {
				if hasCycle, cyclePath := dfs(neighbor); hasCycle {
					return true, cyclePath
				}
			} else if recStack[neighbor] {
				cycleStart := 0
				for i, n := range path {
					if n == neighbor {
						cycleStart = i
						break
					}
				}
				return true, path[cycleStart:]
			}
		}

		recStack[nodeID] = false
		path = path[:len(path)-1]
		return false, nil
	}

	for nodeID := range g.nodes {
		if !visited[nodeID] {
			if hasCycle, cyclePath := dfs(nodeID); hasCycle {
				return true, cyclePath
			}
		}
	}

	return false, nil
}

func (g *Graph) TopologicalSort() ([]string, error) {
	hasCycle, _ := g.HasCycle()
	if hasCycle {
		return nil, errors.New("graph has cycle, cannot perform topological sort")
	}

	inDegree := make(map[string]int)
	for nodeID := range g.nodes {
		inDegree[nodeID] = 0
	}
	for _, edge := range g.edges {
		inDegree[edge.To]++
	}

	queue := make([]string, 0)
	for nodeID, degree := range inDegree {
		if degree == 0 {
			queue = append(queue, nodeID)
		}
	}

	result := make([]string, 0)
	for len(queue) > 0 {
		node := queue[0]
		queue = queue[1:]
		result = append(result, node)

		for _, neighbor := range g.adj[node] {
			inDegree[neighbor]--
			if inDegree[neighbor] == 0 {
				queue = append(queue, neighbor)
			}
		}
	}

	if len(result) != len(g.nodes) {
		return nil, errors.New("topological sort failed")
	}

	return result, nil
}

func (g *Graph) GetNode(nodeID string) (*models.RouteNode, bool) {
	node, ok := g.nodes[nodeID]
	return node, ok
}

func (g *Graph) IsReachable(from, to string) bool {
	if from == to {
		return true
	}

	visited := make(map[string]bool)
	queue := []string{from}
	visited[from] = true

	for len(queue) > 0 {
		current := queue[0]
		queue = queue[1:]

		for _, neighbor := range g.adj[current] {
			if neighbor == to {
				return true
			}
			if !visited[neighbor] {
				visited[neighbor] = true
				queue = append(queue, neighbor)
			}
		}
	}

	return false
}

func (g *Graph) ValidateAddEdge(from, to string) error {
	if g.IsReachable(to, from) {
		return fmt.Errorf("adding edge %s -> %s would create a cycle", from, to)
	}
	return nil
}

func BuildRouteGraph(route *models.Route, nodes []*models.RouteNode) (*Graph, error) {
	graph := NewGraph()

	for _, node := range nodes {
		graph.AddNode(node)
	}

	for _, edge := range route.Edges {
		if err := graph.AddEdge(edge.From, edge.To, edge.Distance, edge.Duration); err != nil {
			return nil, err
		}
	}

	return graph, nil
}
