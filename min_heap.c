#include "min_heap.h"

static void swap_nodes(MinHeap *h, int i, int j) {
    HeapItem tmp = h->data[i];
    h->data[i] = h->data[j];
    h->data[j] = tmp;
    h->pos[h->data[i].id] = i;
    h->pos[h->data[j].id] = j;
}

static void sift_up(MinHeap *h, int i) {
    while (i > 0) {
        int parent = (i - 1) / 2;
        if (h->data[i].key >= h->data[parent].key) break;
        swap_nodes(h, i, parent);
        i = parent;
    }
}

static void sift_down(MinHeap *h, int i) {
    while (1) {
        int left = 2 * i + 1;
        int right = 2 * i + 2;
        int smallest = i;
        if (left < h->size && h->data[left].key < h->data[smallest].key) smallest = left;
        if (right < h->size && h->data[right].key < h->data[smallest].key) smallest = right;
        if (smallest == i) break;
        swap_nodes(h, i, smallest);
        i = smallest;
    }
}

void heap_init(MinHeap *h) {
    h->size = 0;
    for (int i = 0; i < MAX_ITEMS; i++) h->pos[i] = -1;
}

bool heap_is_empty(const MinHeap *h) {
    return h->size == 0;
}

bool heap_contains(const MinHeap *h, int id) {
    return id >= 0 && id < MAX_ITEMS && h->pos[id] != -1;
}

bool heap_push(MinHeap *h, int id, double key) {
    if (h->size >= MAX_ITEMS || id < 0 || id >= MAX_ITEMS || h->pos[id] != -1) return false;
    int i = h->size++;
    h->data[i].id = id;
    h->data[i].key = key;
    h->pos[id] = i;
    sift_up(h, i);
    return true;
}

bool heap_peek(const MinHeap *h, HeapItem *out) {
    if (h->size == 0) return false;
    *out = h->data[0];
    return true;
}

bool heap_pop(MinHeap *h, HeapItem *out) {
    if (h->size == 0) return false;
    *out = h->data[0];
    h->pos[out->id] = -1;
    h->size--;
    if (h->size > 0) {
        h->data[0] = h->data[h->size];
        h->pos[h->data[0].id] = 0;
        sift_down(h, 0);
    }
    return true;
}

bool heap_remove_id(MinHeap *h, int id) {
    if (!heap_contains(h, id)) return false;
    int i = h->pos[id];
    h->pos[id] = -1;
    h->size--;
    if (i < h->size) {
        double old_key = h->data[i].key;
        h->data[i] = h->data[h->size];
        h->pos[h->data[i].id] = i;
        if (h->data[i].key < old_key) sift_up(h, i);
        else sift_down(h, i);
    }
    return true;
}

bool heap_update_key(MinHeap *h, int id, double new_key) {
    if (!heap_contains(h, id)) return false;
    int i = h->pos[id];
    double old_key = h->data[i].key;
    h->data[i].key = new_key;
    if (new_key < old_key) sift_up(h, i);
    else if (new_key > old_key) sift_down(h, i);
    return true;
}
