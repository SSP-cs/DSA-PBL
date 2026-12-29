#ifndef GRAPH_H
#define GRAPH_H

#include <stdbool.h>
#include "types.h"

typedef struct {
    int id;
    char label[16];
    double x, y;
} GNode;

typedef struct {
    int id;
    int a, b;
    char name[32];
    double km;
    double minutes;
    bool blocked;
} GEdge;

typedef struct {
    GNode nodes[MAX_NODES];
    int node_count;
    GEdge edges[MAX_EDGES];
    int edge_count;
} Graph;

typedef struct {
    double dist[MAX_NODES];
    int prev[MAX_NODES];
} DijkstraResult;

void graph_init(Graph *g);
int graph_add_node(Graph *g, const char *label, double x, double y);
int graph_add_edge(Graph *g, int a, int b, double speed_kmh, const char *name);
int graph_find_node(const Graph *g, const char *label);
int graph_find_edge_by_name(const Graph *g, const char *name);
bool graph_set_edge_blocked(Graph *g, int edge_id, bool blocked);
void dijkstra(const Graph *g, int src, RouteMetric metric, DijkstraResult *res);
int build_path(const DijkstraResult *res, int target, int *out_path, int max_len);

#endif
