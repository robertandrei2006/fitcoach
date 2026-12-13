import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextVitals,
  { ignores: [".next/**", "node_modules/**", "uploads/**"] },
  {
    rules: {
      // Plain <img> is used on purpose: images are served by our own API routes.
      "@next/next/no-img-element": "off",
    },
  },
];

export default eslintConfig;
