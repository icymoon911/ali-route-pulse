package main

import (
	"fmt"
	"log"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"lupulse/internal/api"
	"lupulse/internal/auth"
	"lupulse/internal/crdt"
	"lupulse/internal/store"
	"lupulse/internal/ws"
)

func main() {
	store := store.NewStore()
	permMatrix := auth.NewPermissionMatrix()
	regionCheck := auth.NewRegionChecker()
	crdtEngine := crdt.NewCRDTEngine("server-1")
	hub := ws.NewHub(crdtEngine)

	handler := api.NewHandler(store, permMatrix, regionCheck, crdtEngine, hub)

	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"*"},
		AllowCredentials: true,
	}))

	apiV1 := r.Group("/api/v1")
	apiV1.Use(handler.AuthMiddleware())
	{
		apiV1.GET("/user/current", handler.GetCurrentUser)
		apiV1.GET("/users", handler.GetUsers)

		routes := apiV1.Group("/routes")
		{
			routes.GET("", handler.GetRoutes)
			routes.GET("/:id", handler.GetRoute)
			routes.POST("", handler.CreateRoute)
			routes.PUT("/:id", handler.UpdateRoute)
			routes.GET("/:id/dag", handler.ValidateRouteDAG)
			routes.GET("/:id/playback/operations", handler.GetPlaybackOperations)
			routes.GET("/:id/playback/initial-state", handler.GetPlaybackInitialState)
		}

		nodes := apiV1.Group("/nodes")
		{
			nodes.GET("", handler.GetNodes)
			nodes.GET("/:id", handler.GetNode)
			nodes.POST("", handler.CreateNode)
			nodes.PUT("/:id", handler.UpdateNode)
		}

		logs := apiV1.Group("/operation-logs")
		{
			logs.GET("", handler.GetOperationLogs)
		}
	}

	r.GET("/ws", handler.WebSocketHandler)

	port := ":8080"
	fmt.Printf("路脉物流调度平台 - 后端服务启动中...\n")
	fmt.Printf("服务地址: http://localhost%s\n", port)
	fmt.Printf("WebSocket: ws://localhost%s/ws\n", port)

	if err := r.Run(port); err != nil {
		log.Fatalf("启动失败: %v", err)
	}
}
