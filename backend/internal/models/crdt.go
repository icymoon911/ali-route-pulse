package models

import (
	"time"
)

type OpType string

const (
	OpSet    OpType = "set"
	OpAdd    OpType = "add"
	OpRemove OpType = "remove"
	OpInsert OpType = "insert"
	OpMove   OpType = "move"
)

type Operation struct {
	ID        string      `json:"id"`
	Type      OpType      `json:"type"`
	ObjectID  string      `json:"objectId"`
	ObjectType string    `json:"objectType"`
	Field     string      `json:"field"`
	Value     interface{} `json:"value"`
	PrevValue interface{} `json:"prevValue,omitempty"`
	VectorClock VectorClock `json:"vectorClock"`
	UserID    string      `json:"userId"`
	Timestamp time.Time `json:"timestamp"`
	Causality string    `json:"causality,omitempty"`
}

type VectorClock map[string]int64

func (vc VectorClock) Increment(nodeID string) {
	vc[nodeID]++
}

func (vc VectorClock) Merge(other VectorClock) {
	for k, v := range other {
		if v > vc[k] {
			vc[k] = v
		}
	}
}

func (vc VectorClock) Compare(other VectorClock) int {
	allKeys := make(map[string]bool)
	for k := range vc {
		allKeys[k] = true
	}
	for k := range other {
		allKeys[k] = true
	}

	hasGreater := false
	hasLess := false

	for k := range allKeys {
		v1 := vc[k]
		v2 := other[k]
		if v1 > v2 {
			hasGreater = true
		} else if v1 < v2 {
			hasLess = true
		}
	}

	if hasGreater && hasLess {
		return 0
	}
	if hasGreater {
		return 1
	}
	if hasLess {
		return -1
	}
	return 0
}

func (vc VectorClock) HappensBefore(other VectorClock) bool {
	return vc.Compare(other) < 0
}

func (vc VectorClock) Concurrent(other VectorClock) bool {
	return vc.Compare(other) == 0
}

type CRDTDocument struct {
	ObjectID    string                 `json:"objectId"`
	ObjectType  string                 `json:"objectType"`
	Data        map[string]interface{} `json:"data"`
	VectorClock VectorClock          `json:"vectorClock"`
	Operations  []Operation            `json:"operations"`
}

func NewCRDTDocument(objectID, objectType string) *CRDTDocument {
	return &CRDTDocument{
		ObjectID:    objectID,
		ObjectType:  objectType,
		Data:        make(map[string]interface{}),
		VectorClock: make(VectorClock),
		Operations:  make([]Operation, 0),
	}
}
