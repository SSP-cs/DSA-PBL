#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <float.h>
#include "types.h"
#include "min_heap.h"
#include "quadtree.h"
#include "graph.h"
#include "city.h"
#include "matching.h"

static Graph g_city;
static QTNode *g_qt = NULL;
static MinHeap g_heap;
static Donor g_donors[MAX_ITEMS];
static int g_donor_count = 0;
static NGO g_ngos[MAX_ITEMS];
static int g_ngo_count = 0;
static Donation g_donations[MAX_ITEMS];
static int g_donation_count = 0;

static void print_heap_order(void) {
    MinHeap copy = g_heap;
    HeapItem item;
    printf("\n=== Expiring-First Queue (Min-Heap Order, %d active) ===\n", copy.size);
    if (heap_is_empty(&copy)) {
        printf("  (empty)\n");
        return;
    }
    int rank = 1;
    while (heap_pop(&copy, &item)) {
        const Donation *d = &g_donations[item.id];
        printf("  %d. [ID:%d] %-28s | %-13s | %4.0f kg | expires in %6.0f min | Donor: %s\n",
               rank++, d->id, d->title, category_name(d->category),
               d->quantity, d->expires_in_min, g_donors[d->donor_id].name);
    }
}

static void add_donation_cli(void) {
    if (g_donation_count >= MAX_ITEMS) {
        printf("Max donations reached.\n");
        return;
    }
    Donation *d = &g_donations[g_donation_count];
    d->id = g_donation_count;
    d->status = STATUS_AVAILABLE;
    d->matched_ngo_id = -1;

    printf("\nSelect Donor:\n");
    for (int i = 0; i < g_donor_count; i++) {
        printf("  %d. %s (%.2f, %.2f)\n", i, g_donors[i].name, g_donors[i].x, g_donors[i].y);
    }
    printf("Donor ID: ");
    if (scanf("%d", &d->donor_id) != 1 || d->donor_id < 0 || d->donor_id >= g_donor_count) {
        printf("Invalid donor ID.\n");
        while (getchar() != '\n');
        return;
    }
    d->x = g_donors[d->donor_id].x;
    d->y = g_donors[d->donor_id].y;
    while (getchar() != '\n');

    printf("Food title: ");
    if (!fgets(d->title, sizeof(d->title), stdin)) return;
    d->title[strcspn(d->title, "\r\n")] = '\0';

    printf("Category (0=Cooked, 1=Bakery, 2=Produce, 3=Dairy, 4=Packaged): ");
    int cat = 0;
    if (scanf("%d", &cat) != 1 || cat < 0 || cat >= MAX_CATS) {
        printf("Invalid category.\n");
        while (getchar() != '\n');
        return;
    }
    d->category = (FoodCategory)cat;

    printf("Quantity (kg): ");
    if (scanf("%lf", &d->quantity) != 1 || d->quantity <= 0) {
        printf("Invalid quantity.\n");
        while (getchar() != '\n');
        return;
    }

    printf("Expires in (minutes): ");
    if (scanf("%lf", &d->expires_in_min) != 1 || d->expires_in_min <= 0) {
        printf("Invalid expiry.\n");
        while (getchar() != '\n');
        return;
    }

    heap_push(&g_heap, d->id, d->expires_in_min);
    g_donation_count++;
    HeapItem top;
    heap_peek(&g_heap, &top);
    printf("Added! Current Min-Heap root is ID %d (%s, %.0f min).\n",
           top.id, g_donations[top.id].title, top.key);
}

static void list_ngos(void) {
    printf("\n=== NGOs & Capacity (free = capacity - stored - reserved) ===\n");
    for (int i = 0; i < g_ngo_count; i++) {
        const NGO *n = &g_ngos[i];
        printf("  [%2d] %-27s | (%5.2f,%4.2f) | Cap:%3.0f Stored:%3.0f Res:%3.0f Free:%3.0f | %s\n",
               n->id, n->name, n->x, n->y, n->capacity, n->stored, n->reserved,
               ngo_free_capacity(n), n->active ? "ACTIVE" : "INACTIVE");
    }
}

static void quadtree_search_cli(void) {
    double cx, cy, r;
    printf("\nCentre X (0..12), Y (0..8), Radius (km): ");
    if (scanf("%lf %lf %lf", &cx, &cy, &r) != 3 || r <= 0) {
        printf("Invalid input.\n");
        while (getchar() != '\n');
        return;
    }
    QTPoint found[MAX_ITEMS];
    QTStats st;
    int n = qt_query_circle(g_qt, cx, cy, r, found, MAX_ITEMS, &st);
    printf("Quadtree stats: visited=%d, pruned=%d, points_tested=%d (of %d NGOs)\n",
           st.nodes_visited, st.nodes_pruned, st.points_tested, g_ngo_count);
    for (int i = 0; i < n; i++) {
        const NGO *ngo = &g_ngos[found[i].id];
        printf("  - [%d] %-27s | straight-line %.2f km\n", ngo->id, ngo->name, found[i].distance);
    }
}

static void route_cli(void) {
    char slabel[16], tlabel[16];
    int m = 0;
    printf("\nSource junction (e.g. J17): ");
    if (scanf("%15s", slabel) != 1) return;
    printf("Target junction (e.g. J25): ");
    if (scanf("%15s", tlabel) != 1) return;
    printf("Metric (0=Time minutes, 1=Distance km): ");
    if (scanf("%d", &m) != 1) return;

    int src = graph_find_node(&g_city, slabel);
    int dst = graph_find_node(&g_city, tlabel);
    if (src < 0 || dst < 0) {
        printf("Invalid junction label.\n");
        return;
    }

    RouteMetric metric = (m == 1) ? METRIC_KM : METRIC_MINUTES;
    DijkstraResult res;
    dijkstra(&g_city, src, metric, &res);

    int path[MAX_NODES];
    int plen = build_path(&res, dst, path, MAX_NODES);
    if (plen == 0) {
        printf("Unreachable!\n");
        return;
    }

    printf("Shortest %s (%s -> %s): %.2f %s\n  Path: ",
           metric == METRIC_KM ? "distance" : "time",
           slabel, tlabel, res.dist[dst],
           metric == METRIC_KM ? "km" : "min");
    for (int i = 0; i < plen; i++) {
        printf("%s%s", g_city.nodes[path[i]].label, i + 1 < plen ? " -> " : "\n");
    }
}

static void toggle_bridge_cli(void) {
    const char *bridges[3] = { "North Bridge", "Central Bridge", "South Bridge" };
    printf("\nBridges:\n");
    for (int i = 0; i < 3; i++) {
        int eid = graph_find_edge_by_name(&g_city, bridges[i]);
        printf("  %d. %-16s [%s]\n", i, bridges[i], g_city.edges[eid].blocked ? "CLOSED" : "OPEN");
    }
    printf("Toggle bridge index (0-2): ");
    int idx;
    if (scanf("%d", &idx) != 1 || idx < 0 || idx > 2) {
        while (getchar() != '\n');
        return;
    }
    int eid = graph_find_edge_by_name(&g_city, bridges[idx]);
    bool now_blocked = !g_city.edges[eid].blocked;
    graph_set_edge_blocked(&g_city, eid, now_blocked);
    printf("%s is now %s.\n", bridges[idx], now_blocked ? "CLOSED" : "OPEN");
}

static void match_cli(bool confirm) {
    HeapItem top;
    if (!heap_peek(&g_heap, &top)) {
        printf("\nNo available donations in the Min-Heap.\n");
        return;
    }
    Donation *don = &g_donations[top.id];
    MatchReport rep;
    run_matching(&g_city, g_qt, don, g_ngos, g_ngo_count, &rep);

    printf("\n=== Matching Pipeline for Heap Root [ID:%d] %s (%.0f kg, %s, %.0f min left) ===\n",
           don->id, don->title, don->quantity, category_name(don->category), don->expires_in_min);
    printf("Quadtree radius: %.0f km | visited=%d pruned=%d tested=%d\n",
           rep.search_radius, rep.qt_stats.nodes_visited, rep.qt_stats.nodes_pruned, rep.qt_stats.points_tested);

    for (int i = 0; i < rep.candidate_count; i++) {
        const MatchCandidate *mc = &rep.candidates[i];
        const NGO *ngo = &g_ngos[mc->ngo_id];
        if (mc->feasible) {
            printf("  [OK]   %-27s | Score: %5.1f/100 (Need:%.1f Time:%.1f Shelf:%.1f Room:%.1f Prox:%.1f) | %.1f min road\n",
                   ngo->name, mc->score, mc->pts_need, mc->pts_time, mc->pts_shelf, mc->pts_headroom, mc->pts_prox, mc->road_minutes);
        } else {
            printf("  [SKIP] %-27s | %.2f km | %s\n", ngo->name, mc->straight_km, mc->reason);
        }
    }

    if (rep.best_ngo_id < 0) {
        printf("No feasible NGO found.\n");
        return;
    }

    printf("Recommended: %s\n", g_ngos[rep.best_ngo_id].name);
    if (confirm) {
        NGO *winner = &g_ngos[rep.best_ngo_id];
        winner->reserved += don->quantity;
        if (winner->needs[don->category] >= don->quantity) winner->needs[don->category] -= don->quantity;
        else winner->needs[don->category] = 0;
        don->status = STATUS_MATCHED;
        don->matched_ngo_id = winner->id;
        heap_pop(&g_heap, &top);
        printf("MATCH CONFIRMED! Reserved %.0f kg at %s (free capacity now %.0f kg).\n",
               don->quantity, winner->name, ngo_free_capacity(winner));
    }
}

int main(void) {
    build_greenfield_city(&g_city);
    g_qt = qt_create((Rect){ 0.0, 0.0, CITY_WIDTH, CITY_HEIGHT }, 0);
    heap_init(&g_heap);
    seed_sample_data(g_donors, &g_donor_count, g_ngos, &g_ngo_count,
                     g_donations, &g_donation_count, &g_heap, g_qt);

    int choice = -1;
    while (choice != 0) {
        printf("\n========================================\n");
        printf(" Food Rescue Network (C99 DSA Edition)\n");
        printf("========================================\n");
        printf(" 1. Show expiring-first queue (Min-Heap)\n");
        printf(" 2. Add donation (insert into Min-Heap)\n");
        printf(" 3. List NGOs & free capacity\n");
        printf(" 4. Quadtree radius search\n");
        printf(" 5. Shortest road route (Dijkstra)\n");
        printf(" 6. Toggle bridge closure (reroute)\n");
        printf(" 7. Preview greedy matching (heap root)\n");
        printf(" 8. Confirm match & reserve capacity\n");
        printf(" 0. Exit\n");
        printf("Choice: ");
        if (scanf("%d", &choice) != 1) break;

        switch (choice) {
            case 1: print_heap_order(); break;
            case 2: add_donation_cli(); break;
            case 3: list_ngos(); break;
            case 4: quadtree_search_cli(); break;
            case 5: route_cli(); break;
            case 6: toggle_bridge_cli(); break;
            case 7: match_cli(false); break;
            case 8: match_cli(true); break;
            case 0: printf("Exiting.\n"); break;
            default: printf("Invalid option.\n"); break;
        }
    }

    qt_free(g_qt);
    return 0;
}
