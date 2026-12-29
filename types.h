#ifndef TYPES_H
#define TYPES_H

#include <stdbool.h>

#define CITY_WIDTH  12.0
#define CITY_HEIGHT 8.0
#define MAX_NAME    64
#define MAX_NODES   64
#define MAX_EDGES   256
#define MAX_ITEMS   256
#define MAX_CATS    5
#define HANDLING_MINUTES 6.0
#define SAFETY_MARGIN    15.0

typedef enum {
    CAT_COOKED_MEALS = 0,
    CAT_BAKERY,
    CAT_FRESH_PRODUCE,
    CAT_DAIRY,
    CAT_PACKAGED_FOOD
} FoodCategory;

typedef enum {
    STATUS_AVAILABLE = 0,
    STATUS_MATCHED,
    STATUS_DELIVERED,
    STATUS_CANCELLED,
    STATUS_EXPIRED
} DonationStatus;

typedef enum {
    METRIC_MINUTES = 0,
    METRIC_KM
} RouteMetric;

typedef struct {
    int id;
    char name[MAX_NAME];
    double x, y;
} Donor;

typedef struct {
    int id;
    char name[MAX_NAME];
    double x, y;
    double needs[MAX_CATS];
    double capacity;
    double stored;
    double reserved;
    bool active;
} NGO;

typedef struct {
    int id;
    int donor_id;
    char title[MAX_NAME];
    FoodCategory category;
    double quantity;
    double x, y;
    double expires_in_min; /* minutes from start */
    DonationStatus status;
    int matched_ngo_id;
} Donation;

typedef struct {
    double x, y, w, h;
} Rect;

static inline const char *category_name(FoodCategory c) {
    switch (c) {
        case CAT_COOKED_MEALS:  return "Cooked meals";
        case CAT_BAKERY:        return "Bakery";
        case CAT_FRESH_PRODUCE: return "Fresh produce";
        case CAT_DAIRY:         return "Dairy";
        case CAT_PACKAGED_FOOD: return "Packaged food";
        default:                return "Unknown";
    }
}

static inline double ngo_free_capacity(const NGO *n) {
    double free = n->capacity - n->stored - n->reserved;
    return free > 0.0 ? free : 0.0;
}

#endif
