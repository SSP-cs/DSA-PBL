#include "quadtree.h"
#include <stdlib.h>
#include <math.h>

static bool rect_contains(Rect b, double x, double y) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

static bool rect_intersects_circle(Rect b, double cx, double cy, double r) {
    double closest_x = cx < b.x ? b.x : (cx > b.x + b.w ? b.x + b.w : cx);
    double closest_y = cy < b.y ? b.y : (cy > b.y + b.h ? b.y + b.h : cy);
    double dx = cx - closest_x;
    double dy = cy - closest_y;
    return (dx * dx + dy * dy) <= (r * r);
}

static int child_index(Rect b, double x, double y) {
    int east = (x >= b.x + b.w / 2.0) ? 1 : 0;
    int south = (y >= b.y + b.h / 2.0) ? 2 : 0;
    return south + east;
}

QTNode *qt_create(Rect bounds, int depth) {
    QTNode *node = (QTNode *)calloc(1, sizeof(QTNode));
    if (!node) return NULL;
    node->bounds = bounds;
    node->depth = depth;
    return node;
}

static void subdivide(QTNode *node) {
    double x = node->bounds.x;
    double y = node->bounds.y;
    double hw = node->bounds.w / 2.0;
    double hh = node->bounds.h / 2.0;

    node->children[0] = qt_create((Rect){ x,      y,      hw, hh }, node->depth + 1);
    node->children[1] = qt_create((Rect){ x + hw, y,      hw, hh }, node->depth + 1);
    node->children[2] = qt_create((Rect){ x,      y + hh, hw, hh }, node->depth + 1);
    node->children[3] = qt_create((Rect){ x + hw, y + hh, hw, hh }, node->depth + 1);

    for (int i = 0; i < node->count; i++) {
        QTPoint p = node->points[i];
        int ci = child_index(node->bounds, p.x, p.y);
        qt_insert(node->children[ci], p.id, p.x, p.y);
    }
    node->count = 0;
}

bool qt_insert(QTNode *node, int id, double x, double y) {
    if (!node || !rect_contains(node->bounds, x, y)) return false;

    if (node->children[0] != NULL) {
        int ci = child_index(node->bounds, x, y);
        return qt_insert(node->children[ci], id, x, y);
    }

    if (node->count < QT_CAPACITY + 1) {
        node->points[node->count].id = id;
        node->points[node->count].x = x;
        node->points[node->count].y = y;
        node->points[node->count].distance = 0.0;
        node->count++;
    }

    if (node->count > QT_CAPACITY && node->depth < QT_MAX_DEPTH) {
        subdivide(node);
    }
    return true;
}

static void search_circle(const QTNode *node, double cx, double cy, double r,
                          QTPoint *out, int max_out, int *found, QTStats *stats) {
    if (!node) return;
    if (stats) stats->nodes_visited++;

    if (!rect_intersects_circle(node->bounds, cx, cy, r)) {
        if (stats) stats->nodes_pruned++;
        return;
    }

    if (node->children[0] != NULL) {
        for (int i = 0; i < 4; i++) {
            search_circle(node->children[i], cx, cy, r, out, max_out, found, stats);
        }
        return;
    }

    for (int i = 0; i < node->count; i++) {
        if (stats) stats->points_tested++;
        double dx = node->points[i].x - cx;
        double dy = node->points[i].y - cy;
        double d2 = dx * dx + dy * dy;
        if (d2 <= r * r && *found < max_out) {
            out[*found] = node->points[i];
            out[*found].distance = sqrt(d2);
            (*found)++;
        }
    }
}

int qt_query_circle(const QTNode *node, double cx, double cy, double radius,
                    QTPoint *out, int max_out, QTStats *stats) {
    int found = 0;
    if (stats) {
        stats->nodes_visited = 0;
        stats->points_tested = 0;
        stats->nodes_pruned = 0;
    }
    search_circle(node, cx, cy, radius, out, max_out, &found, stats);
    return found;
}

void qt_free(QTNode *node) {
    if (!node) return;
    for (int i = 0; i < 4; i++) qt_free(node->children[i]);
    free(node);
}
