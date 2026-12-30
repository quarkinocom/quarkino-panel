import {
  getDepartment,
  listDepartmentMembers,
  listDepartments,
  listOrganizationMembers,
  updateDepartment,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import { toTranslations } from "@/lib/forms/translations";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  Chip,
  ConfirmDialogBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  PageParams,
  Reading,
  RecordBinding,
  RecordSource,
  TableBlockBinding,
} from "@/lib/pages/binding";

export type Team = Row<"listDepartments", "departments">;
type TeamMember = Row<"listDepartmentMembers", "members">;
type Member = Row<"listOrganizationMembers", "members">;
type Changes = Body<"updateDepartment">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** A team is named per language: the reader's, or else whichever there is. */
export const teamName = ({ name }: Pick<Team, "name">, { locale }: Pick<Reading, "locale">) => {
  const names = toTranslations(name);
  return names[locale.split("-")[0]!] ?? Object.values(names).find(Boolean) ?? "";
};
const nameIn = (team: Pick<Team, "name">, locale: string) => toTranslations(team.name)[locale];

const teamStatus = ({ isActive }: Team, { words }: Reading): Chip =>
  isActive
    ? { label: words("active"), tone: "success" }
    : { label: words("inactive"), tone: "neutral" };

/** The page's address has the organisation as `id`, and the team beside it. */
const ofTeam = ({ teamId = "" }: PageParams): PageParams => ({ id: teamId });

export const teams: TableBlockBinding<Team> = {
  kind: "table",
  operation: listDepartments,
  query: () => ({ filters: {}, sort: [{ field: "sortOrder", dir: "asc" }] }),
  rowId: ({ id }) => id,
  rowName: teamName,
  rowParams: ({ id }) => ({ teamId: id }),
  empty: "no-teams",
  columns: {
    name: { value: (team, reading) => ({ title: teamName(team, reading), subtitle: team.key }) },
    order: { value: ({ sortOrder }) => sortOrder, sort: "sortOrder" },
    members: { value: ({ memberCount }) => memberCount },
    status: { value: teamStatus },
  },
};

const thisTeam: RecordSource<Team> = {
  operation: getDepartment,
  params: ofTeam,
  pick: ({ department }: Answer<"getDepartment">) => department,
};

const memberName = ({ firstName, lastName, email, userId }: TeamMember) =>
  [firstName, lastName].filter(Boolean).join(" ") || email || userId;

const STANDING: Readonly<Record<string, string>> = {
  ACTIVE: "active",
  SUSPENDED: "suspended",
  INVITED: "invited",
};

const teamMembers: TableBlockBinding<TeamMember> = {
  kind: "table",
  operation: listDepartmentMembers,
  params: ofTeam,
  rowId: ({ userId }) => userId,
  rowName: memberName,
  empty: "no-team-members",
  columns: {
    who: {
      value: (one) => {
        const title = memberName(one);
        return { title, subtitle: one.email === title ? null : one.email };
      },
    },
    marks: {
      value: ({ isLead, inForce }, { words }) => [
        isLead
          ? { label: words("lead"), tone: "info" as const }
          : { label: words("on-team"), tone: "neutral" as const },
        ...(inForce ? [] : [{ label: words("not-in-force"), tone: "warning" as const }]),
      ],
    },
    state: {
      value: ({ membershipStatus, inForce }, { words }) => {
        const word = STANDING[membershipStatus];
        // An active membership that counts for nothing is one that has run out.
        return !inForce && word === "active"
          ? words("expired")
          : word
            ? words(word)
            : membershipStatus;
      },
    },
  },
};

export const team: RecordBinding<Team> = {
  kind: "record",
  source: thisTeam,
  title: teamName,
  subtitle: ({ memberCount }, { words }) => words("team-sub", { count: memberCount }),
  chips: (one, reading) => [teamStatus(one, reading)],
  blocks: {
    "members.members-leads-first": teamMembers,
    "members.about-the-team": {
      kind: "fields",
      rows: {
        key: { value: ({ key }: Team) => key },
        "persian-name": { value: (one: Team) => nameIn(one, "fa") },
        "english-name": { value: (one: Team) => nameIn(one, "en") },
        order: { value: ({ sortOrder }: Team) => sortOrder },
      },
    },
  },
};

const fields: FieldBindings = {
  name: { name: "name", config: () => ({ maxLength: 120 }) },
  key: {
    name: "key",
    rules: { pattern: "^[a-z][a-z0-9_]{0,63}$", maxLength: 64, patternMessage: "key-help" },
    errors: ["department.key_taken"],
  },
  order: { name: "sortOrder", rules: { min: -100_000, max: 100_000 } },
  desc: { name: "description", config: () => ({ maxLength: 2000 }) },
};

/** The languages somebody wrote in. The server refuses an empty one. */
const written = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(toTranslations(value)).flatMap(([locale, said]) =>
      said.trim() ? [[locale, said.trim()]] : [],
    ),
  );
const described = (value: unknown) => {
  const said = written(value);
  return Object.keys(said).length > 0 ? said : null;
};
const placed = ({ sortOrder }: FormValues) => (typeof sortOrder === "number" ? { sortOrder } : {});

export const teamForm: FormBinding<Team> = {
  kind: "form",
  fields: { ...fields, active: { name: "isActive" } },
  initial: { isActive: true },
  request: (values) => ({
    // The page's own `id` is the organisation, which this is not sent.
    body: {
      name: written(values.name),
      key: text(values.key),
      ...placed(values),
      ...(described(values.description) && { description: described(values.description) }),
      isActive: values.isActive !== false,
    } satisfies Body<"createDepartment">,
  }),
  after: ({ department }: Answer<"createDepartment">, tools) =>
    tools.go("team", { teamId: department.id }),
};

export const teamEdit: FormBinding<Team> = {
  kind: "form",
  fields,
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: thisTeam,
    operation: updateDepartment,
    name: (one) => teamName(one, { locale: "en" }),
    initial: ({ name, key, sortOrder, description }) => ({
      name: toTranslations(name),
      key,
      sortOrder,
      description: toTranslations(description),
    }),
    request: (values, _page, { id, key }) => ({
      params: { id },
      body: {
        name: written(values.name),
        // Whatever stored the old key has to follow a new one, so it is sent only to change it.
        ...(text(values.key) === key ? {} : { key: text(values.key) }),
        ...placed(values),
        description: described(values.description),
      } satisfies Changes,
    }),
    title: "edit-team-title",
    submit: "edit-submit",
    toast: "team-saved",
  },
};

const setLead = (isLead: boolean): ActionBinding<unknown> => ({
  when: (one: TeamMember) => one.isLead !== isLead,
  request: ({ userId }: TeamMember, page) => ({
    params: { ...ofTeam(page), userId },
    body: { isLead },
  }),
});

/** By the action's id, on a team's row and on its own page. */
export const teamActions: Readonly<Record<string, ActionBinding<unknown>>> = {
  "helpdesk-settings": {
    href: ({ id }: Team) => `/engagement/helpdesk/settings/teams/${encodeURIComponent(id)}`,
  } as ActionBinding<unknown>,
  "team-off": { when: ({ isActive }: Team) => isActive } as ActionBinding<unknown>,
  "team-on": {
    when: ({ isActive }: Team) => !isActive,
    request: ({ id }: Team) => ({
      params: { id },
      body: { isActive: true } satisfies Changes,
    }),
  } as ActionBinding<unknown>,
  "make-lead": setLead(true),
  "no-longer-lead": setLead(false),
};

export const teamOff: ConfirmDialogBinding<Team> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id }, body: { isActive: false } satisfies Changes }),
  // Its conversations need another team, which only the refusal says.
  refusals: { "department.has_open_work": "teamHandover" },
};

/** Who takes the conversations of a team that is switched off: another active one. */
export const handover = (team: Team): FieldBindings => ({
  to: {
    name: "reassignTo",
    choices: {
      operation: listDepartments,
      choice: (one: Team, _page, _about, reading) =>
        one.isActive && one.id !== team.id
          ? { value: one.id, label: teamName(one, reading) }
          : null,
    },
    errors: ["department.reassign_target_invalid"],
  },
});

export const teamDelete: ConfirmDialogBinding<Team> = {
  kind: "confirm",
  request: ({ id }) => ({ params: { id } }),
  refusals: { "department.in_use": "teamInUse" },
  after: (_answer, tools, _team, { id = "", teamId }) => {
    if (teamId) tools.go("detail", { id });
  },
};

export const teamRemove: ConfirmDialogBinding<TeamMember> = {
  kind: "confirm",
  request: ({ userId }, page) => ({ params: { ...ofTeam(page), userId } }),
};

/** Only an active member of the organisation can be on one of its teams. */
export const teamAdd: FormDialogBinding<Team> = {
  kind: "form",
  fields: {
    who: {
      name: "userId",
      choices: {
        operation: listOrganizationMembers,
        choice: ({ userId, email, user, effectiveStatus }: Member) =>
          effectiveStatus === "ACTIVE"
            ? { value: userId, label: user?.displayName ?? email ?? userId }
            : null,
      },
      errors: ["department.already_a_member", "department.member_not_in_organization"],
    },
    lead: { name: "isLead" },
  },
  request: ({ userId, isLead }, page) => ({
    params: ofTeam(page),
    body: { userId: text(userId), isLead: isLead === true } satisfies Body<"addDepartmentMember">,
  }),
};
