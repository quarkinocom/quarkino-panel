/**
 * Where a person is opened, best first: the account's own page for whoever has
 * the accounts in the menu, and otherwise what the acting organisation holds of
 * them. With neither in the menu a name is only a name.
 */
export const PERSON_PAGES = [
  { nav: "people.users", path: "/people/users/{id}" },
  { nav: "people.people", path: "/people/people/{id}" },
] as const;
