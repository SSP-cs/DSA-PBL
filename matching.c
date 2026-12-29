#include "matching.h"
#include "city.h"
#include <stdio.h>
#include <string.h>
#include <float.h>

static double clamp01(double v) {
    return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v);
}

void run_matching(const Graph *g, const QTNode *qt,
                  const Donation *don, const NGO *ngos, int ngo_count,
                  MatchReport *rep) {
    memset(rep, 0, sizeof(*rep));
    rep->donation_id = don->id;
    rep->best_ngo_id = -1;

    int src_j = nearest_junction(g, don->x, don->y);
    DijkstraResult dres;
    dijkstra(g, src_j, METRIC_MINUTES, &dres);

    double radius = 4.0;
    while (radius <= 16.0) {
        QTPoint pts[MAX_ITEMS];
        int found = qt_query_circle(qt, don->x, don->y, radius, pts, MAX_ITEMS, &rep->qt_stats);
        rep->search_radius = radius;
        rep->candidate_count = 0;

        for (int i = 0; i < found; i++) {
            int nid = pts[i].id;
            if (nid < 0 || nid >= ngo_count) continue;
            const NGO *ngo = &ngos[nid];

            MatchCandidate *mc = &rep->candidates[rep->candidate_count++];
            memset(mc, 0, sizeof(*mc));
            mc->ngo_id = nid;
            mc->straight_km = pts[i].distance;

            if (!ngo->active) {
                snprintf(mc->reason, sizeof(mc->reason), "NGO is inactive");
                continue;
            }
            double need = ngo->needs[don->category];
            if (need <= 0.0) {
                snprintf(mc->reason, sizeof(mc->reason), "Does not accept/need %s", category_name(don->category));
                continue;
            }
            double free_kg = ngo_free_capacity(ngo);
            if (free_kg < don->quantity) {
                snprintf(mc->reason, sizeof(mc->reason), "Insufficient capacity (%.0f kg free < %.0f kg)", free_kg, don->quantity);
                continue;
            }

            int dst_j = nearest_junction(g, ngo->x, ngo->y);
            double mins = dres.dist[dst_j];
            if (mins >= DBL_MAX / 2.0) {
                snprintf(mc->reason, sizeof(mc->reason), "Unreachable by road");
                continue;
            }
            mc->road_minutes = mins;
            double total_needed = mins + HANDLING_MINUTES + SAFETY_MARGIN;
            if (total_needed > don->expires_in_min) {
                snprintf(mc->reason, sizeof(mc->reason), "Too late (need %.1f min, %.1f min left)", total_needed, don->expires_in_min);
                continue;
            }

            /* Feasible: compute 100-point greedy score */
            mc->feasible = true;
            double arrival_left = don->expires_in_min - (mins + HANDLING_MINUTES);
            mc->pts_need     = 30.0 * clamp01(need / don->quantity);
            mc->pts_time     = 25.0 * clamp01(1.0 - mins / 60.0);
            mc->pts_shelf    = 20.0 * clamp01(arrival_left / don->expires_in_min);
            mc->pts_headroom = 15.0 * clamp01((free_kg - don->quantity) / ngo->capacity);
            mc->pts_prox     = 10.0 * clamp01(1.0 - mc->straight_km / radius);
            mc->score = mc->pts_need + mc->pts_time + mc->pts_shelf + mc->pts_headroom + mc->pts_prox;
            snprintf(mc->reason, sizeof(mc->reason), "Feasible");
        }

        /* Sort feasible candidates descending by score */
        for (int i = 0; i < rep->candidate_count; i++) {
            for (int j = i + 1; j < rep->candidate_count; j++) {
                if (rep->candidates[j].feasible &&
                    (!rep->candidates[i].feasible || rep->candidates[j].score > rep->candidates[i].score)) {
                    MatchCandidate tmp = rep->candidates[i];
                    rep->candidates[i] = rep->candidates[j];
                    rep->candidates[j] = tmp;
                }
            }
        }

        if (rep->candidate_count > 0 && rep->candidates[0].feasible) {
            rep->best_ngo_id = rep->candidates[0].ngo_id;
            return;
        }
        radius += 4.0;
    }
}
