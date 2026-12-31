import test from 'node:test';
import assert from 'node:assert/strict';
import {isPublicRoute, publicRoutes} from '../frontend/src/public-route-policy.js';

test('rejects private and unsafe destinations', () => {
  assert.equal(isPublicRoute({url:'https://pay.domislink.com'}), false);
  assert.equal(isPublicRoute({url:'https://dashboard.domislink.com'}), false);
  assert.equal(isPublicRoute({url:'http://store.domislink.com'}), false);
  assert.equal(isPublicRoute({url:'https://store.example.com'}), false);
  assert.equal(isPublicRoute({url:'https://store.domislink.com', public:false}), false);
});

test('allows public DomisLink destinations and filters the set', () => {
  const routes = publicRoutes([
    {url:'https://store.domislink.com', public:true},
    {url:'https://sso.domislink.com', public:true},
    {url:'https://admin.domislink.com', public:true}
  ]);
  assert.deepEqual(routes.map(r=>r.url), ['https://store.domislink.com']);
});
