import type { Role, FieldPermission } from '../types'

type ResourcePermissions = Record<string, FieldPermission>
type RolePermissions = Record<string, ResourcePermissions>

const permissionMatrix: Record<Role, RolePermissions> = {
  admin: {
    route: {
      id: 'write',
      name: 'write',
      status: 'write',
      carrier: 'write',
      region: 'write',
      nodeIds: 'write',
      edges: 'write',
      createdAt: 'read',
      updatedAt: 'read',
      version: 'read',
    },
    node: {
      id: 'write',
      name: 'write',
      type: 'write',
      position: 'write',
      region: 'write',
      metadata: 'write',
    },
  },
  regional_dispatcher: {
    route: {
      id: 'read',
      name: 'write',
      status: 'write',
      carrier: 'read',
      region: 'read',
      nodeIds: 'write',
      edges: 'write',
      createdAt: 'read',
      updatedAt: 'read',
      version: 'read',
    },
    node: {
      id: 'read',
      name: 'write',
      type: 'write',
      position: 'write',
      region: 'read',
      metadata: 'write',
    },
  },
  cross_region_coordinator: {
    route: {
      id: 'read',
      name: 'read',
      status: 'read',
      carrier: 'write',
      region: 'read',
      nodeIds: 'read',
      edges: 'read',
      createdAt: 'read',
      updatedAt: 'read',
      version: 'read',
    },
    node: {
      id: 'read',
      name: 'read',
      type: 'read',
      position: 'read',
      region: 'read',
      metadata: 'read',
    },
  },
  viewer: {
    route: {
      id: 'read',
      name: 'read',
      status: 'read',
      carrier: 'read',
      region: 'read',
      nodeIds: 'read',
      edges: 'read',
      createdAt: 'read',
      updatedAt: 'read',
      version: 'read',
    },
    node: {
      id: 'read',
      name: 'read',
      type: 'read',
      position: 'read',
      region: 'read',
      metadata: 'read',
    },
  },
}

export function getFieldPermission(
  role: Role,
  resource: string,
  field: string
): FieldPermission {
  const rolePerms = permissionMatrix[role]
  if (!rolePerms) return 'none'
  const fieldPerms = rolePerms[resource]
  if (!fieldPerms) return 'none'
  return fieldPerms[field] || 'none'
}

export function canRead(role: Role, resource: string, field: string): boolean {
  const perm = getFieldPermission(role, resource, field)
  return perm === 'read' || perm === 'write'
}

export function canWrite(role: Role, resource: string, field: string): boolean {
  const perm = getFieldPermission(role, resource, field)
  return perm === 'write'
}

export function filterFields<T extends Record<string, any>>(
  role: Role,
  resource: string,
  data: T
): Partial<T> {
  const result: Partial<T> = {}
  for (const [field, value] of Object.entries(data)) {
    if (canRead(role, resource, field)) {
      ;(result as any)[field] = value
    }
  }
  return result
}

export function canAccessRouteByRegion(
  user: { role: Role; region: string },
  routeRegion: string
): boolean {
  if (
    user.role === 'admin' ||
    user.role === 'cross_region_coordinator' ||
    user.role === 'viewer'
  ) {
    return true
  }
  return routeRegion === user.region
}

export const roleLabels: Record<Role, string> = {
  admin: '系统管理员',
  regional_dispatcher: '区域调度员',
  cross_region_coordinator: '跨区域协调员',
  viewer: '观察员',
}

export const roleDescriptions: Record<Role, string> = {
  admin: '拥有所有权限，可查看和修改所有字段',
  regional_dispatcher: '只能查看和修改本区域线路，可编辑路线走向但不能修改承运商',
  cross_region_coordinator: '可查看所有区域线路，但只能修改承运商分配，不能修改路线走向',
  viewer: '只能查看所有数据，不能进行任何修改',
}
