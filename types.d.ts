// see `turbopack.rules` in next.config.ts
declare module "*.json?raw" {
  const text: string;
  export default text;
}
