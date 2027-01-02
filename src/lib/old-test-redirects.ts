type Redirect = { source: string; destination: string; permanent: true };

/**
 * /tests/ and /tests/<paper>/ -> the paper's page under PYQs (next.config.ts). A paper's slug carries its year:
 * jee-main-2024-01-27-shift-1. First match wins; anything unrecognised goes to the PYQ hub. /tests/limit/ stays.
 */
export function oldTestRedirects(): Redirect[] {
  const paper = (track: "jee" | "neet"): Redirect => ({
    source: `/tests/:exam(${track}[a-z-]*)-:year(20\\d{2})-:rest([a-z0-9-]+)/`,
    destination: `/${track}/pyq/:year/:exam-:year-:rest/`,
    permanent: true,
  });
  return [
    { source: "/tests/", destination: "/jee/pyq/", permanent: true },
    {
      source: "/tests/:paper([a-z0-9-]+-predicted-paper-[a-z0-9-]+)/",
      destination: "/accelerated-learning/predicted-papers/:paper/",
      permanent: true,
    },
    paper("jee"),
    paper("neet"),
    { source: "/tests/:paper(neet[^/]*)/", destination: "/neet/pyq/", permanent: true },
    { source: "/tests/:paper((?!limit/)[^/]+)/", destination: "/jee/pyq/", permanent: true },
  ];
}
