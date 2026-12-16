import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import reactHooks from "eslint-plugin-react-hooks";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// eslint-plugin-react-hooks v7 menambah aturan React Compiler ke preset
// "recommended" yang dipakai next/core-web-vitals. Proyek ini tidak memakai
// React Compiler, jadi hanya rules-of-hooks dan exhaustive-deps yang dipertahankan.
const compilerRulesOff = Object.fromEntries(
  Object.keys(reactHooks.configs.recommended.rules)
    .filter(
      (rule) =>
        rule !== "react-hooks/rules-of-hooks" &&
        rule !== "react-hooks/exhaustive-deps"
    )
    .map((rule) => [rule, "off"])
);

const eslintConfig = [
  { files: ["**/*.{js,jsx,mjs,cjs}"] },
  ...compat.extends("next/core-web-vitals"),
  { rules: compilerRulesOff },
];

export default eslintConfig;
