// Unrecognized/local/preview builds stay isolated. Only an approved production
// deployment target or the explicit integration/release switch enables sign-in.
export function isPreviewBuild(env={}){
 return env.IFT_PRODUCTION_RELEASE!=='1'&&env.IFT_TEST_PRODUCTION!=='1'&&env.VERCEL_ENV!=='production';
}
