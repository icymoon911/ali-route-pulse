import type { VectorClock } from '../types'

export function incrementClock(vc: VectorClock, nodeId: string): VectorClock {
  const result = { ...vc }
  result[nodeId] = (result[nodeId] || 0) + 1
  return result
}

export function mergeClocks(vc1: VectorClock, vc2: VectorClock): VectorClock {
  const result = { ...vc1 }
  for (const [k, v] of Object.entries(vc2)) {
    if (v > (result[k] || 0)) {
      result[k] = v
    }
  }
  return result
}

export function compareClocks(vc1: VectorClock, vc2: VectorClock): number {
  const allKeys = new Set([...Object.keys(vc1), ...Object.keys(vc2)])
  let hasGreater = false
  let hasLess = false

  for (const k of allKeys) {
    const v1 = vc1[k] || 0
    const v2 = vc2[k] || 0
    if (v1 > v2) {
      hasGreater = true
    } else if (v1 < v2) {
      hasLess = true
    }
  }

  if (hasGreater && hasLess) return 0
  if (hasGreater) return 1
  if (hasLess) return -1
  return 0
}

export function happensBefore(vc1: VectorClock, vc2: VectorClock): boolean {
  return compareClocks(vc1, vc2) < 0
}

export function isConcurrent(vc1: VectorClock, vc2: VectorClock): boolean {
  return compareClocks(vc1, vc2) === 0
}

export function shouldApplyOperation(opVc: VectorClock, docVc: VectorClock): boolean {
  if (happensBefore(docVc, opVc)) return true
  if (isConcurrent(opVc, docVc)) return true
  return false
}
