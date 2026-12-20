export declare const ROOT: string;
export declare function loadRules(): Record<
  string,
  { summary: string; sections: [skill: string, heading: string][] }
>;
export declare function loadRecipes(): Record<
  string,
  {
    intent: string;
    components: string[];
    layout: string[];
    avoid: string[];
    skills: string[];
    example?: string;
  }
>;
export declare function skillSection(skill: string, heading: string): string | null;
export declare function skillExists(skill: string): boolean;
