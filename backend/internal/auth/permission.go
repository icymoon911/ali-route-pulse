package auth

import (
	"lupulse/internal/models"
)

type FieldPermissionMap map[string]models.FieldPermission

type RolePermission struct {
	Resource     string
	Actions    map[string]models.FieldPermission
}

type PermissionMatrix struct {
	rolePermissions map[models.Role]map[string]FieldPermissionMap
}

func NewPermissionMatrix() *PermissionMatrix {
	pm := &PermissionMatrix{
		rolePermissions: make(map[models.Role]map[string]FieldPermissionMap),
	}
	pm.initDefaults()
	return pm
}

func (pm *PermissionMatrix) initDefaults() {
	pm.rolePermissions[models.RoleAdmin] = map[string]FieldPermissionMap{
		"route": {
			"id":        models.FieldWrite,
			"name":      models.FieldWrite,
			"status":    models.FieldWrite,
			"carrier":   models.FieldWrite,
			"region":    models.FieldWrite,
			"nodeIds":   models.FieldWrite,
			"edges":     models.FieldWrite,
			"createdAt": models.FieldRead,
			"updatedAt": models.FieldRead,
			"version":   models.FieldRead,
		},
		"node": {
			"id":       models.FieldWrite,
			"name":     models.FieldWrite,
			"type":     models.FieldWrite,
			"position": models.FieldWrite,
			"region":   models.FieldWrite,
			"metadata": models.FieldWrite,
		},
	}

	pm.rolePermissions[models.RoleRegionalDispatcher] = map[string]FieldPermissionMap{
		"route": {
			"id":        models.FieldRead,
			"name":      models.FieldWrite,
			"status":    models.FieldWrite,
			"carrier":   models.FieldRead,
			"region":    models.FieldRead,
			"nodeIds":   models.FieldWrite,
			"edges":     models.FieldWrite,
			"createdAt": models.FieldRead,
			"updatedAt": models.FieldRead,
			"version":   models.FieldRead,
		},
		"node": {
			"id":       models.FieldRead,
			"name":     models.FieldWrite,
			"type":     models.FieldWrite,
			"position": models.FieldWrite,
			"region":   models.FieldRead,
			"metadata": models.FieldWrite,
		},
	}

	pm.rolePermissions[models.RoleCrossRegionCoordinator] = map[string]FieldPermissionMap{
		"route": {
			"id":        models.FieldRead,
			"name":      models.FieldRead,
			"status":    models.FieldRead,
			"carrier":   models.FieldWrite,
			"region":    models.FieldRead,
			"nodeIds":   models.FieldRead,
			"edges":     models.FieldRead,
			"createdAt": models.FieldRead,
			"updatedAt": models.FieldRead,
			"version":   models.FieldRead,
		},
		"node": {
			"id":       models.FieldRead,
			"name":     models.FieldRead,
			"type":     models.FieldRead,
			"position": models.FieldRead,
			"region":   models.FieldRead,
			"metadata": models.FieldRead,
		},
	}

	pm.rolePermissions[models.RoleViewer] = map[string]FieldPermissionMap{
		"route": {
			"id":        models.FieldRead,
			"name":      models.FieldRead,
			"status":    models.FieldRead,
			"carrier":   models.FieldRead,
			"region":    models.FieldRead,
			"nodeIds":   models.FieldRead,
			"edges":     models.FieldRead,
			"createdAt": models.FieldRead,
			"updatedAt": models.FieldRead,
			"version":   models.FieldRead,
		},
		"node": {
			"id":       models.FieldRead,
			"name":     models.FieldRead,
			"type":     models.FieldRead,
			"position": models.FieldRead,
			"region":   models.FieldRead,
			"metadata": models.FieldRead,
		},
	}
}

func (pm *PermissionMatrix) GetFieldPermission(role models.Role, resource, field string) models.FieldPermission {
	if rolePerms, ok := pm.rolePermissions[role]; ok {
		if fieldPerms, ok := rolePerms[resource]; ok {
			if perm, ok := fieldPerms[field]; ok {
				return perm
			}
		}
	}
	return models.FieldNone
}

func (pm *PermissionMatrix) CanRead(role models.Role, resource, field string) bool {
	perm := pm.GetFieldPermission(role, resource, field)
	return perm == models.FieldRead || perm == models.FieldWrite
}

func (pm *PermissionMatrix) CanWrite(role models.Role, resource, field string) bool {
	perm := pm.GetFieldPermission(role, resource, field)
	return perm == models.FieldWrite
}

func (pm *PermissionMatrix) FilterFields(role models.Role, resource string, data map[string]interface{}) map[string]interface{} {
	result := make(map[string]interface{})
	if rolePerms, ok := pm.rolePermissions[role]; ok {
		if fieldPerms, ok := rolePerms[resource]; ok {
			for field, value := range data {
				if perm, ok := fieldPerms[field]; ok {
					if perm != models.FieldNone {
						result[field] = value
					}
				}
			}
		}
	}
	return result
}

func (pm *PermissionMatrix) FilterRoute(role models.Role, route *models.Route) map[string]interface{} {
	data := map[string]interface{}{
		"id":        route.ID,
		"name":      route.Name,
		"status":    route.Status,
		"carrier":   route.Carrier,
		"region":    route.Region,
		"nodeIds":   route.NodeIDs,
		"edges":     route.Edges,
		"createdAt": route.CreatedAt,
		"updatedAt": route.UpdatedAt,
		"version":   route.Version,
	}
	return pm.FilterFields(role, "route", data)
}

func (pm *PermissionMatrix) FilterNode(role models.Role, node *models.RouteNode) map[string]interface{} {
	data := map[string]interface{}{
		"id":       node.ID,
		"name":     node.Name,
		"type":     node.Type,
		"position": node.Position,
		"region":   node.Region,
		"metadata": node.Metadata,
	}
	return pm.FilterFields(role, "node", data)
}

func (pm *PermissionMatrix) ValidateOperation(role models.Role, resource, field, action string) bool {
	switch action {
	case "read":
		return pm.CanRead(role, resource, field)
	case "write":
		return pm.CanWrite(role, resource, field)
	default:
		return false
	}
}

type RegionChecker struct{}

func NewRegionChecker() *RegionChecker {
	return &RegionChecker{}
}

func (rc *RegionChecker) CanAccessRoute(user *models.User, route *models.Route) bool {
	if user.Role == models.RoleAdmin || user.Role == models.RoleCrossRegionCoordinator || user.Role == models.RoleViewer {
		return true
	}
	return route.Region == user.Region
}

func (rc *RegionChecker) CanAccessNode(user *models.User, node *models.RouteNode) bool {
	if user.Role == models.RoleAdmin || user.Role == models.RoleCrossRegionCoordinator || user.Role == models.RoleViewer {
		return true
	}
	return node.Region == user.Region
}
