#ifndef MATCHING_H
#define MATCHING_H

#include "graph.h"
#include "quadtree.h"

typedef struct {
    int ngo_id;
    bool feasible;
    char reason[80];
    double straight_km;
    double road_minutes;
    double score;
    double pts_need, pts_time, pts_shelf, pts_headroom, pts_prox;
} MatchCandidate;

typedef struct {
    int donation_id;
    double search_radius;
    int candidate_count;
    MatchCandidate candidates[MAX_ITEMS];
    int best_ngo_id;
    QTStats qt_stats;
} MatchReport;

void run_matching(const Graph *g, const QTNode *qt,
                  const Donation *donation, const NGO *ngos, int ngo_count,
                  MatchReport *report);

#endif
