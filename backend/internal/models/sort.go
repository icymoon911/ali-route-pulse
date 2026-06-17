package models

import (
	"sort"
)

func SortOperationsByCausality(ops []*Operation) []*Operation {
	if len(ops) == 0 {
		return ops
	}

	result := make([]*Operation, len(ops))
	copy(result, ops)

	sort.SliceStable(result, func(i, j int) bool {
		opI := result[i]
		opJ := result[j]

		if opI.VectorClock.HappensBefore(opJ.VectorClock) {
			return true
		}

		if opJ.VectorClock.HappensBefore(opI.VectorClock) {
			return false
		}

		return opI.Timestamp.Before(opJ.Timestamp)
	})

	return result
}

func SortOperationsTopological(ops []*Operation) []*Operation {
	if len(ops) == 0 {
		return ops
	}

	adj := make(map[int][]int)
	inDegree := make(map[int]int)

	for i := range ops {
		inDegree[i] = 0
	}

	for i, opI := range ops {
		for j, opJ := range ops {
			if i != j && opI.VectorClock.HappensBefore(opJ.VectorClock) {
				adj[i] = append(adj[i], j)
				inDegree[j]++
			}
		}
	}

	queue := make([]int, 0)
	for i := 0; i < len(ops); i++ {
		if inDegree[i] == 0 {
			queue = append(queue, i)
		}
	}

	sort.Slice(queue, func(a, b int) bool {
		return ops[queue[a]].Timestamp.Before(ops[queue[b]].Timestamp)
	})

	sorted := make([]*Operation, 0, len(ops))
	for len(queue) > 0 {
		sort.Slice(queue, func(a, b int) bool {
			return ops[queue[a]].Timestamp.Before(ops[queue[b]].Timestamp)
		})

		current := queue[0]
		queue = queue[1:]
		sorted = append(sorted, ops[current])

		for _, neighbor := range adj[current] {
			inDegree[neighbor]--
			if inDegree[neighbor] == 0 {
				queue = append(queue, neighbor)
			}
		}
	}

	if len(sorted) < len(ops) {
		return SortOperationsByCausality(ops)
	}

	return sorted
}

func DetectConcurrentGroups(ops []*Operation) [][]*Operation {
	if len(ops) == 0 {
		return nil
	}

	groups := make([][]*Operation, 0)
	visited := make(map[int]bool)

	for i, opI := range ops {
		if visited[i] {
			continue
		}

		group := []*Operation{opI}
		visited[i] = true

		for j, opJ := range ops {
			if visited[j] || i == j {
				continue
			}

			isConcurrent := true
			for _, gOp := range group {
				if !gOp.VectorClock.Concurrent(opJ.VectorClock) {
					isConcurrent = false
					break
				}
			}

			if isConcurrent {
				group = append(group, opJ)
				visited[j] = true
			}
		}

		groups = append(groups, group)
	}

	return groups
}
