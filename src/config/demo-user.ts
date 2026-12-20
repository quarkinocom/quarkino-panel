/**
 * Placeholder account for screens that need a "current user" before real
 * authentication exists. Every profile and header component reads from here,
 * so wiring up a real session means replacing this one module -- not hunting
 * for names scattered through the UI.
 */

export type CurrentUser = {
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  /** Short role or bio line shown under the name. */
  role: string;
  avatar: string;
  /** Placeholder address shown on the profile screen. Not UI copy — never translated. */
  address: {
    country: string;
    cityState: string;
    postalCode: string;
    taxId: string;
  };
  social: {
    facebook: string;
    x: string;
    linkedin: string;
    instagram: string;
  };
};

export const demoUser: CurrentUser = {
  firstName: "Ada",
  lastName: "Lovelace",
  fullName: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+98 21 0000 0000",
  role: "Team Manager",
  avatar: "/images/user/owner.jpg",
  address: {
    country: "United States",
    cityState: "Phoenix, Arizona, United States.",
    postalCode: "ERT 2489",
    taxId: "AS4568384",
  },
  social: {
    facebook: "https://facebook.com/",
    x: "https://x.com/",
    linkedin: "https://linkedin.com/",
    instagram: "https://instagram.com/",
  },
};
