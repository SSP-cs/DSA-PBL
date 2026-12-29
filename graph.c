#include "graph.h"
#include "min_heap.h"
#include <math.h>
#include <string.h>
#include <float.h>

void graph_init(Graph *g) {
    g->node_count = 0;
    g->edge_count = 0;
}

int graph_add_node(Graph *g, const char *label, double x, double y) {
    if (g->node_count >= MAX_NODES) return -1;
    int id = g->node_count++;
    g->nodes[id].id = id;
    strncpy(g->nodes[id].label, label, sizeof(g->nodes[id].label) - 1);
    g->nodes[id].label[sizeof(g->nodes[id].label) - 1] = '\0';
    g->nodes[id].x = x;
    g->nodes[id].y = y;
    return id;
}

int graph_add_edge(Graph *g, int a, int b, double speed_kmh, const char *name) {
    if (g->edge_count >= MAX_EDGES || a < 0 || b < 0 || a >= g->node_count || b >= g->node_count) return -1;
    int id = g->edge_count++;
    double km = hypot(g->nodes[a].x - g->nodes[b].x, g->nodes[a].y - g->nodes[b].y);
    g->edges[id].id = id;
    g->edges[id].a = a;
    g->edges[id].b = b;
    g->edges[id].km = km;
    g->edges[id].minutes = (km / speed_kmh) * 60.0;
    g->edges[id].blocked = false;
    if (name) {
        strncpy(g->edges[id].name, name, sizeof(g->edges[id].name) - 1);
        g->edges[id].name[sizeof(g->edges[id].name) - 1] = '\0';
    } else {
        g->edges[id].name[0] = '\0';
    }
    return id;
}

int graph_find_node(const Graph *g, const char *label) {
    for (int i = 0; i < g->node_count; i++) {
        if (strcmp(g->nodes[i].label, label) == 0) return i;
    }
    return -1;
}

int graph_find_edge_by_name(const Graph *g, const char *name) {
    for (int i = 0; i < g->edge_count; i++) {
        if (strcmp(g->edges[i].name, name) == 0) return i;
    }
    return -1;
}

bool graph_set_edge_blocked(Graph *g, int edge_id, bool blocked) {
    if (edge_id < 0 || edge_id >= g->edge_count) return false;
    g->edges[edge_id].blocked = blocked;
    return true;
}

void dijkstra(const Graph *g, int src, RouteMetric metric, DijkstraResult *res) {
    MinHeap pq;
    heap_init(&pq);

    for (int i = 0; i < g->node_count; i++) {
        res->dist[i] = DBL_MAX;
        res->prev[i] = -1;
    }
    if (src < 0 || src >= g->node_count) return;

    res->dist[src] = 0.0;
    heap_push(&pq, src, 0.0);

    while (!heap_is_empty(&pq)) {
        HeapItem cur;
        heap_pop(&pq, &cur);
        int u = cur.id;
        if (cur.key > res->dist[u]) continue;

        for (int e = 0; e < g->edge_count; e++) {
            const GEdge *edge = &g->edges[e];
            if (edge->blocked) continue;
            int v = -1;
            if (edge->a == u) v = edge->b;
            else if (edge->b == u) v = edge->a;
            else continue;

            double w = (metric == METRIC_KM) ? edge->km : edge->minutes;
            double nd = res->dist[u] + w;
            if (nd < res->dist[v]) {
                res->dist[v] = nd;
                res->prev[v] = u;
                if (heap_contains(&pq, v)) heap_update_key(&pq, v, nd);
                else heap_push(&pq, v, nd);
            }
        }
    }
}

int build_path(const DijkstraResult *res, int target, int *out_path, int max_len) {
    if (target < 0 || res->dist[target] >= DBL_MAX / 2.0) return 0;
    int rev[MAX_NODES];
    int n = 0;
    for (int cur = target; cur != -1 && n < MAX_NODES; cur = res->prev[cur]) {
        rev[n++] = cur;
    }
    if (n > max_len) n = max_len;
    for (int i = 0; i < n; i++) out_path[i] = rev[n - 1 - i];
    return n;
}
