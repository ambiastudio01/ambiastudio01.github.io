import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GITHUB_OWNER,
  detectOwnerFromHostname,
  isValidGitHubUsername,
  resolveGitHubOwner,
} from './githubOwner';

test('isValidGitHubUsername validates GitHub username constraints', () => {
  assert.equal(isValidGitHubUsername('tufaful'), true);
  assert.equal(isValidGitHubUsername('alice-dev'), true);
  assert.equal(isValidGitHubUsername('a'), true);
  assert.equal(isValidGitHubUsername('-invalid'), false);
  assert.equal(isValidGitHubUsername('invalid-'), false);
  assert.equal(isValidGitHubUsername('bad--name'), false);
  assert.equal(isValidGitHubUsername('bad/name'), false);
  assert.equal(isValidGitHubUsername(''), false);
});

test('detectOwnerFromHostname extracts username from *.github.io hostnames only', () => {
  assert.equal(detectOwnerFromHostname('alice.github.io'), 'alice');
  assert.equal(detectOwnerFromHostname('My-Org.GITHUB.IO'), 'my-org');
  assert.equal(detectOwnerFromHostname('localhost'), null);
  assert.equal(detectOwnerFromHostname('example.com'), null);
  assert.equal(detectOwnerFromHostname('www.github.io'), null);
  assert.equal(detectOwnerFromHostname('sub.alice.github.io'), null);
});

test('resolveGitHubOwner applies query > hostname > env > fallback priority safely', () => {
  assert.equal(
    resolveGitHubOwner({
      search: '?owner=charlie',
      hostname: 'alice.github.io',
      envOwner: 'bob',
      fallback: 'tufaful',
    }),
    'charlie'
  );
  assert.equal(
    resolveGitHubOwner({
      search: '?user=dana',
      hostname: 'alice.github.io',
      envOwner: 'bob',
      fallback: 'tufaful',
    }),
    'dana'
  );
  assert.equal(
    resolveGitHubOwner({
      search: '?owner=invalid--user',
      hostname: 'alice.github.io',
      envOwner: 'bob',
      fallback: 'tufaful',
    }),
    'alice'
  );
  assert.equal(
    resolveGitHubOwner({
      search: '',
      hostname: 'customdomain.com',
      envOwner: 'bob',
      fallback: 'tufaful',
    }),
    'bob'
  );
  assert.equal(
    resolveGitHubOwner({
      search: '',
      hostname: 'localhost',
      envOwner: '',
    }),
    DEFAULT_GITHUB_OWNER
  );
});
