#ifndef QUADTREE_H
#define QUADTREE_H

#include <stdbool.h>
#include "types.h"

#define QT_CAPACITY  2
#define QT_MAX_DEPTH 8

typedef struct {
    int id;
    double x, y;
    double distance; /* populated during circle queries */
} QTPoint;

typedef struct QTNode {
    Rect bounds;
    int depth;
    QTPoint points[QT_CAPACITY + 1];
    int count;
    struct QTNode *children[4]; /* NW, NE, SW, SE */
} QTNode;

typedef struct {
    int nodes_visited;
    int points_tested;
    int nodes_pruned;
} QTStats;

QTNode *qt_create(Rect bounds, int depth);
bool qt_insert(QTNode *node, int id, double x, double y);
int qt_query_circle(const QTNode *node, double cx, double cy, double radius,
                    QTPoint *out, int max_out, QTStats *stats);
void qt_free(QTNode *node);

#endif
