

export const PAGE_SIZE = {
  SUPPLIERS: 20, 
  CUSTOMERS: 20, 
  TRANSACTIONS: 20, 
  UDHAR: 20, 
};

export const ITEMS_PER_PAGE = 20;

export const CHART_DURATION_OPTIONS = [
  { value: "3months", label: "3M", months: 3 },
  { value: "6months", label: "6M", months: 6 },
  { value: "12months", label: "1Y", months: 12 },
];

export const INCOME_FILTER_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "monthly", label: "Month" },
  { value: "3months", label: "3 Months" },
  { value: "6months", label: "6 Months" },
  { value: "thisYear", label: "This Year" },
  { value: "lastYear", label: "Last Year" },
];

export const SORT_OPTIONS = [
  { id: "amount", label: "Amount" },
  { id: "name", label: "Name" },
  { id: "recent", label: "Recent" },
];

export const PEOPLE_FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "supplier", label: "Suppliers" },
  { id: "customer", label: "Customers" },
];

export const PROGRESSIVE_LOAD = {
  BILL_GALLERY_INITIAL: 8, 
  BILL_GALLERY_BATCH: 8, 
};

export const IMAGE_SETTINGS = {
  THUMBNAIL_SIZE: 200, 
  THUMBNAIL_QUALITY: 60, 
  MEDIUM_WIDTH: 400, 
  MEDIUM_QUALITY: 70, 
  FULL_QUALITY: 80, 
  LQIP_WIDTH: 40, 
  LQIP_QUALITY: 20, 
  LQIP_BLUR: 30, 
};

export const CACHE_SETTINGS = {
  STALE_TIME: 1000 * 60 * 2, 
  RETRY_COUNT: 2, 
};

const optimizedSettings = {
  PAGE_SIZE,
  PROGRESSIVE_LOAD,
  IMAGE_SETTINGS,
  CACHE_SETTINGS,
};

export default optimizedSettings;
