/**
 * Sponsorships (master prompt §10.6). Null = no sponsor, nothing shown. A
 * sponsor's name is the owner's to set once a deal is signed; Mizaan never
 * shows a placeholder sponsor.
 */
export interface Sponsor {
  name: string;
  url: string;
}

export const SPONSORS: {
  marketStrip: Sponsor | null;
  newsletter: Sponsor | null;
} = {
  marketStrip: null,
  newsletter: null,
};
