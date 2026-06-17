package crdt

import (
	"errors"
	"time"

	"github.com/google/uuid"
	"lupulse/internal/models"
)

type CRDTEngine struct {
	nodeID string
	docs   map[string]*models.CRDTDocument
}

func NewCRDTEngine(nodeID string) *CRDTEngine {
	return &CRDTEngine{
		nodeID: nodeID,
		docs:   make(map[string]*models.CRDTDocument),
	}
}

func (e *CRDTEngine) GetDocument(objectID string) (*models.CRDTDocument, bool) {
	doc, ok := e.docs[objectID]
	return doc, ok
}

func (e *CRDTEngine) CreateDocument(objectID, objectType string) *models.CRDTDocument {
	if doc, ok := e.docs[objectID]; ok {
		return doc
	}
	doc := models.NewCRDTDocument(objectID, objectType)
	e.docs[objectID] = doc
	return doc
}

func (e *CRDTEngine) ApplyOperation(op *models.Operation) error {
	doc, ok := e.docs[op.ObjectID]
	if !ok {
		doc = models.NewCRDTDocument(op.ObjectID, op.ObjectType)
		e.docs[op.ObjectID] = doc
	}

	if e.shouldApply(op, doc) {
		switch op.Type {
		case models.OpSet:
			doc.Data[op.Field] = op.Value
		case models.OpAdd:
			if arr, ok := doc.Data[op.Field]; ok {
				if arrSlice, ok := arr.([]interface{}); ok {
					doc.Data[op.Field] = append(arrSlice, op.Value)
				}
			} else {
				doc.Data[op.Field] = []interface{}{op.Value}
			}
		case models.OpRemove:
			if arr, ok := doc.Data[op.Field]; ok {
				if arrSlice, ok := arr.([]interface{}); ok {
				newArr := make([]interface{}, 0)
				for _, item := range arrSlice {
				if item != op.Value {
				newArr = append(newArr, item)
				}
				}
				doc.Data[op.Field] = newArr
				}
			}
		case models.OpInsert:
			if arr, ok := doc.Data[op.Field]; ok {
				if arrSlice, ok := arr.([]interface{}); ok {
					if idx, ok := op.Value.(map[string]interface{}); ok {
						index, _ := idx["index"].(int)
						value, _ := idx["value"]
						if index < 0 || index > len(arrSlice) {
							index = len(arrSlice)
						}
						newArr := make([]interface{}, len(arrSlice)+1)
						copy(newArr, arrSlice[:index])
						newArr[index] = value
						copy(newArr[index+1:], arrSlice[index:])
						doc.Data[op.Field] = newArr
					}
				}
			}
		}

	doc.VectorClock.Merge(op.VectorClock)
	doc.Operations = append(doc.Operations, *op)
	}

	return nil
}

func (e *CRDTEngine) shouldApply(op *models.Operation, doc *models.CRDTDocument) bool {
	if doc.VectorClock.HappensBefore(op.VectorClock) {
		return true
	}
	if doc.VectorClock.Concurrent(op.VectorClock) {
		return true
	}

	return false
}

func (e *CRDTEngine) CreateSetOperation(objectID, objectType, field string, value interface{}, userID string) *models.Operation {
	op := &models.Operation{
		ID:         uuid.New().String(),
		Type:       models.OpSet,
		ObjectID:   objectID,
		ObjectType: objectType,
		Field:      field,
		Value:      value,
		VectorClock: make(models.VectorClock),
		UserID:     userID,
		Timestamp:  time.Now(),
	}
	op.VectorClock.Increment(e.nodeID)

	if doc, ok := e.docs[objectID]; ok {
		if prev, ok := doc.Data[field]; ok {
			op.PrevValue = prev
		}
		op.VectorClock.Merge(doc.VectorClock)
	}

	return op
}

func (e *CRDTEngine) CreateAddOperation(objectID, objectType, field string, value interface{}, userID string) *models.Operation {
	op := &models.Operation{
		ID:         uuid.New().String(),
		Type:       models.OpAdd,
		ObjectID:   objectID,
		ObjectType: objectType,
		Field:      field,
		Value:      value,
		VectorClock: make(models.VectorClock),
		UserID:     userID,
		Timestamp:  time.Now(),
	}
	op.VectorClock.Increment(e.nodeID)

	if doc, ok := e.docs[objectID]; ok {
		op.VectorClock.Merge(doc.VectorClock)
	}

	return op
}

func (e *CRDTEngine) CreateRemoveOperation(objectID, objectType, field string, value interface{}, userID string) *models.Operation {
	op := &models.Operation{
		ID:         uuid.New().String(),
		Type:       models.OpRemove,
		ObjectID:   objectID,
		ObjectType: objectType,
		Field:      field,
		Value:      value,
		VectorClock: make(models.VectorClock),
		UserID:     userID,
		Timestamp:  time.Now(),
	}
	op.VectorClock.Increment(e.nodeID)

	if doc, ok := e.docs[objectID]; ok {
		op.VectorClock.Merge(doc.VectorClock)
	}

	return op
}

func (e *CRDTEngine) MergeOperations(objectID string, ops []*models.Operation) error {
	for _, op := range ops {
		if err := e.ApplyOperation(op); err != nil {
			return err
		}
	}
	return nil
}

func (e *CRDTEngine) GetOperationsSince(objectID string, since models.VectorClock) ([]*models.Operation, error) {
	doc, ok := e.docs[objectID]
	if !ok {
		return nil, errors.New("document not found")
	}

	result := make([]*models.Operation, 0)
	for i := range doc.Operations {
		op := &doc.Operations[i]
		if since.HappensBefore(op.VectorClock) {
			result = append(result, op)
		}
	}

	return result, nil
}

func (e *CRDTEngine) GetVectorClock(objectID string) (models.VectorClock, error) {
	doc, ok := e.docs[objectID]
	if !ok {
		return nil, errors.New("document not found")
	}

	vc := make(models.VectorClock)
	for k, v := range doc.VectorClock {
		vc[k] = v
	}
	return vc, nil
}

type ConflictInfo struct {
	Field        string
	LocalValue   interface{}
	RemoteValue  interface{}
	WinnerValue  interface{}
	WinnerUserID string
	Reason       string
}

func (e *CRDTEngine) DetectConflicts(localOps, remoteOps []*models.Operation) []ConflictInfo {
	conflicts := make([]ConflictInfo, 0)
	fieldMap := make(map[string][]*models.Operation)

	for _, op := range localOps {
		key := op.Field
		fieldMap[key] = append(fieldMap[key], op)
	}

	remoteFieldMap := make(map[string][]*models.Operation)
	for _, op := range remoteOps {
		key := op.Field
		remoteFieldMap[key] = append(remoteFieldMap[key], op)
	}

	for field, remoteFieldOps := range remoteFieldMap {
		if localFieldOps, ok := fieldMap[field]; ok {
			for _, localOp := range localFieldOps {
				for _, remoteOp := range remoteFieldOps {
					if localOp.VectorClock.Concurrent(remoteOp.VectorClock) {
						winner := remoteOp
						reason := "last-writer-wins"
						if localOp.Timestamp.After(remoteOp.Timestamp) {
							winner = localOp
						}
						conflicts = append(conflicts, ConflictInfo{
							Field:        field,
							LocalValue:   localOp.Value,
							RemoteValue:  remoteOp.Value,
							WinnerValue:  winner.Value,
							WinnerUserID: winner.UserID,
							Reason:       reason,
						})
					}
				}
			}
		}
	}

	return conflicts
}
