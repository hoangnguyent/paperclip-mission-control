declare module "*.webp" {
  /** esbuild "dataurl" loader: data:image/webp;base64,... */
  const url: string;
  export default url;
}
