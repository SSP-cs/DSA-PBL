#include "city.h"
#include <stdio.h>
#include <string.h>
#include <math.h>
#include <float.h>

static const double GRID[6][7][2] = {
    { {0.7,0.6},{2.2,0.7},{3.8,0.6},{6.7,0.7},{8.3,0.6},{9.8,0.7},{11.3,0.6} },
    { {0.8,2.0},{2.3,1.9},{3.9,1.9},{6.5,1.8},{8.1,2.0},{9.7,1.9},{11.2,2.1} },
    { {0.6,3.4},{2.3,3.4},{3.8,3.3},{6.4,3.2},{8.2,3.3},{9.9,3.4},{11.4,3.3} },
    { {0.8,4.7},{2.2,4.6},{4.0,4.7},{6.9,4.6},{8.3,4.7},{9.8,4.7},{11.2,4.8} },
    { {0.7,6.1},{2.4,6.0},{4.2,6.0},{7.2,6.0},{8.4,6.0},{9.9,6.1},{11.3,6.0} },
    { {0.8,7.4},{2.3,7.3},{4.1,7.4},{7.1,7.3},{8.6,7.4},{10.0,7.3},{11.2,7.4} }
};

static bool is_missing(int a, int b) {
    /* J1-J2 (0,1), J19-J20 (18,19), J29-J30 (28,29), J13-J20 (12,19), J24-J31 (23,30), J35-J42 (34,41) */
    return (a==0&&b==1)||(a==18&&b==19)||(a==28&&b==29)||
           (a==12&&b==19)||(a==23&&b==30)||(a==34&&b==41);
}

void build_greenfield_city(Graph *g) {
    graph_init(g);
    for (int r = 0; r < 6; r++) {
        for (int c = 0; c < 7; c++) {
            char label[16];
            snprintf(label, sizeof(label), "J%d", r * 7 + c + 1);
            graph_add_node(g, label, GRID[r][c][0], GRID[r][c][1]);
        }
    }

    for (int r = 0; r < 6; r++) {
        for (int c = 0; c < 7; c++) {
            int u = r * 7 + c;
            if (c == 2) {
                const char *bname = (r == 1) ? "North Bridge" : (r == 3) ? "Central Bridge" : (r == 5) ? "South Bridge" : NULL;
                if (bname) graph_add_edge(g, u, u + 1, 30.0, bname);
            } else if (c < 6) {
                double spd = (r == 1 || r == 3) ? 40.0 : 24.0;
                if (!is_missing(u, u + 1)) graph_add_edge(g, u, u + 1, spd, NULL);
            }
            if (r < 5) {
                double spd = (c == 1 || c == 4) ? 40.0 : 24.0;
                if (!is_missing(u, u + 7)) graph_add_edge(g, u, u + 7, spd, NULL);
            }
        }
    }

    /* Diagonals */
    graph_add_edge(g, 14, 22, 24.0, NULL); /* J15-J23 */
    graph_add_edge(g,  4, 12, 24.0, NULL); /* J5-J13 */
    graph_add_edge(g, 25, 33, 24.0, NULL); /* J26-J34 */
    graph_add_edge(g,  9, 15, 24.0, NULL); /* J10-J16 */
}

int nearest_junction(const Graph *g, double x, double y) {
    int best = 0;
    double best_d = DBL_MAX;
    for (int i = 0; i < g->node_count; i++) {
        double d = hypot(g->nodes[i].x - x, g->nodes[i].y - y);
        if (d < best_d) { best_d = d; best = i; }
    }
    return best;
}

void seed_sample_data(Donor *donors, int *donor_count,
                      NGO *ngos, int *ngo_count,
                      Donation *donations, int *donation_count,
                      MinHeap *heap, QTNode *qt) {
    Donor sd[NUM_DONORS] = {
        {0, "Spice Route Kitchen",     4.35, 3.05},
        {1, "Daily Crust Bakery",      2.60, 1.50},
        {2, "Campus Central Canteen",  8.60, 2.90},
        {3, "Harvest Table",           9.30, 5.70},
        {4, "Green Basket Market",     1.20, 5.30},
        {5, "Lakeview Banquets",      10.70, 2.50},
        {6, "Sunrise Dairy Cafe",      7.30, 6.70},
        {7, "Corner Deli",             2.90, 6.80}
    };
    *donor_count = NUM_DONORS;
    memcpy(donors, sd, sizeof(sd));

    NGO sn[NUM_NGOS] = {
        {0,  "Asha Shelter Home",           6.55, 3.70, {60, 20, 25,  0,   0}, 120,  30, 0, true},
        {1,  "Little Steps Children Home",  3.10, 2.40, { 0, 25, 20, 30,   0},  90,  35, 0, true},
        {2,  "Seva Community Kitchen",      1.60, 3.90, {80,  0, 60, 20,  40}, 200,  60, 0, true},
        {3,  "Evergreen Senior Care",       3.40, 3.75, {18,  0,  0, 15,   0},  40,  26, 0, true},
        {4,  "Open Door Night Shelter",     3.50, 5.20, {45, 30,  0,  0,  30}, 110,  20, 0, true},
        {5,  "Hope Harbour Foundation",     7.60, 2.50, { 0,  0, 50, 25,  60}, 160,  70, 0, true},
        {6,  "Umeed Women Shelter",         9.10, 1.40, {35, 15,  0, 20,   0},  80,  22, 0, true},
        {7,  "Riverside Relief Centre",     7.60, 5.30, {70, 40,  0,  0,  80}, 220,  95, 0, true},
        {8,  "Bright Futures Hostel",      10.40, 3.90, {40,  0, 30, 25,   0}, 100,  40, 0, true},
        {9,  "Shared Plate Network",       10.80, 6.60, { 0, 50, 90,  0, 120}, 300, 110, 0, true},
        {10, "Northside Food Pantry",       1.40, 1.20, { 0, 45, 40,  0,  70}, 180,  65, 0, true},
        {11, "Mercy Street Kitchen",        8.90, 6.60, {55,  0, 35, 20,   0}, 130,  48, 0, true},
        {12, "Old Town Night Shelter",      1.50, 6.70, {40, 25,  0,  0,   0},  90,  15, 0, true},
        {13, "Kindred Recovery House",      3.00, 0.95, {25,  0,  0, 10,   0},  50,  12, 0, false}
    };
    *ngo_count = NUM_NGOS;
    memcpy(ngos, sn, sizeof(sn));

    for (int i = 0; i < NUM_NGOS; i++) {
        qt_insert(qt, ngos[i].id, ngos[i].x, ngos[i].y);
    }

    Donation sdon[9] = {
        {0, 2, "Vegetable pulao and dal",    CAT_COOKED_MEALS,  24,  8.60, 2.90,   74, STATUS_AVAILABLE, -1},
        {1, 0, "Paneer curry and rice trays",CAT_COOKED_MEALS,  32,  4.35, 3.05,   96, STATUS_AVAILABLE, -1},
        {2, 5, "Wedding buffet surplus",     CAT_COOKED_MEALS,  48, 10.70, 2.50,  118, STATUS_AVAILABLE, -1},
        {3, 6, "Yoghurt and paneer tubs",    CAT_DAIRY,         14,  7.30, 6.70,  205, STATUS_AVAILABLE, -1},
        {4, 3, "Roast vegetable platters",   CAT_COOKED_MEALS,  22,  9.30, 5.70,  260, STATUS_AVAILABLE, -1},
        {5, 1, "Sourdough loaves and rolls", CAT_BAKERY,        18,  2.60, 1.50,  540, STATUS_AVAILABLE, -1},
        {6, 7, "Sandwich breads and bagels", CAT_BAKERY,        12,  2.90, 6.80,  720, STATUS_AVAILABLE, -1},
        {7, 4, "Tomatoes, greens & carrots", CAT_FRESH_PRODUCE, 40,  1.20, 5.30, 1580, STATUS_AVAILABLE, -1},
        {8, 3, "Canned soup and pasta",      CAT_PACKAGED_FOOD, 55,  9.30, 5.70, 8600, STATUS_AVAILABLE, -1}
    };
    *donation_count = 9;
    memcpy(donations, sdon, sizeof(sdon));

    for (int i = 0; i < 9; i++) {
        heap_push(heap, donations[i].id, donations[i].expires_in_min);
    }
}
