package models

import (
	"time"
)

type NodeType string

const (
	NodeTypeWarehouse NodeType = "warehouse"
	NodeTypeHub       NodeType = "hub"
	NodeTypeStop      NodeType = "stop"
)

type RouteStatus string

const (
	RouteStatusActive   RouteStatus = "active"
	RouteStatusInactive RouteStatus = "inactive"
	RouteStatusPlanning RouteStatus = "planning"
)

type Position struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type RouteNode struct {
	ID       string     `json:"id"`
	Name     string     `json:"name"`
	Type     NodeType   `json:"type"`
	Position Position   `json:"position"`
	Region   string     `json:"region"`
	Metadata NodeMeta   `json:"metadata"`
}

type NodeMeta struct {
	Capacity    int    `json:"capacity,omitempty"`
	Description string `json:"description,omitempty"`
}

type Route struct {
	ID            string        `json:"id"`
	Name          string        `json:"name"`
	Status        RouteStatus   `json:"status"`
	Carrier       string        `json:"carrier"`
	Region        string        `json:"region"`
	NodeIDs       []string      `json:"nodeIds"`
	Edges         []RouteEdge   `json:"edges"`
	CreatedAt     time.Time     `json:"createdAt"`
	UpdatedAt     time.Time     `json:"updatedAt"`
	Version       int64         `json:"version"`
}

type RouteEdge struct {
	From     string  `json:"from"`
	To       string  `json:"to"`
	Distance float64 `json:"distance"`
	Duration float64 `json:"duration"`
}

type Role string

const (
	RoleAdmin            Role = "admin"
	RoleRegionalDispatcher Role = "regional_dispatcher"
	RoleCrossRegionCoordinator Role = "cross_region_coordinator"
	RoleViewer             Role = "viewer"
)

type User struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Role     Role     `json:"role"`
	Region   string   `json:"region"`
}

type Permission struct {
	Resource  string   `json:"resource"`
	Action    string   `json:"action"`
	Field     string   `json:"field"`
}

type FieldPermission string

const (
	FieldRead  FieldPermission = "read"
	FieldWrite FieldPermission = "write"
	FieldNone  FieldPermission = "none"
)
