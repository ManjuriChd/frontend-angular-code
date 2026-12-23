export const environment = {
  /**
   * Origin of the XYZ API. Empty means the same origin as the UI: the dev server proxies `/api` and `/hubs`
   * (see proxy.conf.json), and production is expected to sit behind the same reverse proxy.
   * When the API is on another origin, set it here and add the UI origin to the API's Cors:Origins.
   */
  apiBaseUrl: '',
};
