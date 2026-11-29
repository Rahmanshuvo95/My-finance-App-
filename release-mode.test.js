import test from 'node:test';
import assert from 'node:assert/strict';
import {isPreviewBuild} from './release-mode.js';
test('Vercel production opens real authentication while previews and local builds stay isolated',()=>{
 assert.equal(isPreviewBuild({VERCEL_ENV:'production'}),false);
 for(const env of [{},{VERCEL_ENV:'preview'},{VERCEL_ENV:'development'},{VERCEL_ENV:'staging'},{VERCEL_ENV:'Production'}])assert.equal(isPreviewBuild(env),true);
});
test('explicit release and integration builds can exercise the real authentication path',()=>{
 assert.equal(isPreviewBuild({IFT_PRODUCTION_RELEASE:'1'}),false);
 assert.equal(isPreviewBuild({IFT_TEST_PRODUCTION:'1',VERCEL_ENV:'preview'}),false);
 assert.equal(isPreviewBuild({IFT_PRODUCTION_RELEASE:'0',VERCEL_ENV:'preview'}),true);
});
