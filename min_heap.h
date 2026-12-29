#ifndef MIN_HEAP_H
#define MIN_HEAP_H

#include <stdbool.h>
#include "types.h"

typedef struct {
    int id;
    double key;
} HeapItem;

typedef struct {
    HeapItem data[MAX_ITEMS];
    int pos[MAX_ITEMS]; /* id -> index map for O(log n) remove/update (-1 if absent) */
    int size;
} MinHeap;

void heap_init(MinHeap *h);
bool heap_is_empty(const MinHeap *h);
bool heap_push(MinHeap *h, int id, double key);
bool heap_peek(const MinHeap *h, HeapItem *out);
bool heap_pop(MinHeap *h, HeapItem *out);
bool heap_remove_id(MinHeap *h, int id);
bool heap_update_key(MinHeap *h, int id, double new_key);
bool heap_contains(const MinHeap *h, int id);

#endif
