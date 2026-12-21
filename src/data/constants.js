export const CATEGORIES = ['Cooked meals', 'Bakery', 'Fresh produce', 'Dairy', 'Packaged food'];
export const KG_PER_MEAL = 0.5; // planning assumption used for every "meals" figure
export const NEAR_EXPIRY_MINUTES = 120;
export const MAX_DONATION_KG = 500;

export const STATUS = {
  available: { label: 'In queue', tone: 'green' },
  on_hold: { label: 'On hold', tone: 'grey' },
  matched: { label: 'Matched', tone: 'blue' },
  in_transit: { label: 'In transit', tone: 'blue' },
  delivered: { label: 'Delivered', tone: 'solid' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
  expired: { label: 'Expired', tone: 'red' },
};

/** Legal donation state transitions. The engine refuses anything else. */
export const TRANSITIONS = {
  available: ['matched', 'on_hold', 'cancelled', 'expired'],
  on_hold: ['available', 'cancelled', 'expired'],
  matched: ['in_transit', 'available', 'expired'],
  in_transit: ['delivered'],
  delivered: [],
  cancelled: [],
  expired: [],
};
