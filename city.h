#ifndef CITY_H
#define CITY_H

#include "graph.h"
#include "quadtree.h"
#include "min_heap.h"

#define NUM_DONORS 8
#define NUM_NGOS   14

void build_greenfield_city(Graph *g);
int nearest_junction(const Graph *g, double x, double y);
void seed_sample_data(Donor *donors, int *donor_count,
                      NGO *ngos, int *ngo_count,
                      Donation *donations, int *donation_count,
                      MinHeap *heap, QTNode *qt);

#endif
