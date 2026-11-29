export interface WebsiteAdapterDeps {
  /**
   * Public marketing/blog origin. Either a literal origin or a resolver, so a
   * misconfigured origin is only reported when the Website channel is actually
   * used rather than whenever the server registers its routes.
   */
  websiteBaseUrl: string | (() => string);
}
