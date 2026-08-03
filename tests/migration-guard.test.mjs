import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import test from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const sourceRoots = ['app', 'components', 'hooks', 'lib', 'scripts'];
const executable = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const forbidden = [
  ['legacy dApp Kit', /@mysten\/dapp-kit(?:['"]|\/dist)/],
  ['legacy Sui client', /\bSuiClient\b/],
  ['explicit JSON-RPC client', /SuiJsonRpcClient|JsonRpcProvider|@mysten\/sui\/jsonRpc/],
  ['removed JSON-RPC method', /\.(?:getCoins|getOwnedObjects|multiGetObjects|queryEvents|queryTransactionBlocks|dryRunTransactionBlock|devInspectTransactionBlock|executeTransactionBlock|waitForTransactionBlock)\s*\(/],
  ['raw JSON-RPC method', /['"]suix?_[A-Za-z0-9_]+['"]/],
];

async function filesUnder(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(path));
    else if (executable.has(extname(entry.name))) files.push(path);
  }
  return files;
}

test('all executable Sui code uses SDK2 gRPC/Core or GraphQL', async () => {
  const files = (await Promise.all(sourceRoots.map((dir) => filesUnder(join(root, dir))))).flat();
  const findings = [];
  let grpcEvidence = false;
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    grpcEvidence ||= /SuiGrpcClient/.test(source);
    for (const [label, pattern] of forbidden) {
      source.split('\n').forEach((line, index) => {
        if (pattern.test(line)) findings.push(`${relative(root, file)}:${index + 1}: ${label}`);
      });
    }
  }
  assert.equal(findings.join('\n'), '', findings.join('\n'));
  assert.equal(grpcEvidence, true, 'missing positive SuiGrpcClient evidence');
});
