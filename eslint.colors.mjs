/** Shared rule: colours come from tokens, never literals. See docs/StartBrief/loopd-frontend-brief.md. */
const message = "Use a design token (tokens.css / glass.css) instead of a literal colour.";
const hex = String.raw`#[0-9a-fA-F]{3,8}\b`;
const fn = String.raw`\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb)\(`;
export const pattern = `${hex}|${fn}`;

export const noLiteralColours = {
  files: ["**/*.{ts,tsx}"],
  ignores: ["**/*.stories.tsx", "**/*.test.{ts,tsx}", "**/e2e/**"],
  rules: {
    "no-restricted-syntax": [
      "error",
      { selector: `Literal[value=/${pattern}/]`, message },
      { selector: `TemplateElement[value.raw=/${pattern}/]`, message },
    ],
  },
};
