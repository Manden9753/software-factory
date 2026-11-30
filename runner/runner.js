#!/usr/bin/env node
// Software factory runner (Basis B). No dependencies, Node 18+.
//
//   POST /start    {issue, title, body, comments:[{body}]}  -> 202 (or 409 if busy)
//   GET  /results  -> [{issue, title, branch, status, message}]  (drains the queue)
//   GET  /health
//
// The runner owns the git push. The coding agent never sees a GitHub token.

const http = require('http');
const { spawn, execFileSync } = require('child_process');

const PORT = Number(process.env.PORT || 8787);
const REPO_DIR = process.env.REPO_DIR || process.cwd(); // local clone of the factory repo
const TIMEOUT_MIN = Number(process.env.AGENT_TIMEOUT_MIN || 30);
const AGENT_CMD = process.env.AGENT_CMD || 'claude';
const MAIN = process.env.MAIN_BRANCH || 'main';
const ALLOWED_TOOLS =
  process.env.ALLOWED_TOOLS ||
  'Read,Edit,Write,Glob,Grep,Bash(node:*),Bash(npm:*),Bash(npx:*),Bash(ls:*),Bash(git status:*),Bash(git diff:*)';

let busy = false;
const results = [];

const git = (...args) =>
  execFileSync('git', args, { cwd: REPO_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function buildPrompt(t) {
  const thread = (t.comments || [])
    .filter((c) => c && c.body)
    .map((c) => `--- comment ---\n${c.body}`)
    .join('\n');
  return `You are the coding agent in a software factory. Build the task below in this repository.

RULES
- Work only inside the folder the spec names (default: chess/). Do not touch .github/, n8n/, runner/, docs/ or tasks/ unless the spec explicitly says so.
- Do not run git commit, git push or anything that talks to the network. The runner does that.
- Write tests for new behaviour when the spec has acceptance criteria that can be tested, and run them.
- If you need a decision from the human, do NOT guess: stop and ask.
- If you cannot make progress, stop and say why.

FINISHING
Your very last line must be exactly one of these (valid JSON after the colon):
FACTORY_RESULT: {"status":"done","message":"<summary of what you built and test results>"}
FACTORY_RESULT: {"status":"question","message":"<your question(s)>"}
FACTORY_RESULT: {"status":"stuck","message":"<what blocks you>"}

TASK #${t.issue}: ${t.title}

${t.body || ''}

COMMENT THREAD (lines starting with "<!-- factory" are earlier factory messages; others are the human's answers):
${thread || '(none)'}
`;
}

function runAgent(prompt) {
  return new Promise((resolve) => {
    const args = ['-p', prompt, '--output-format', 'json', '--permission-mode', 'acceptEdits', '--allowedTools', ALLOWED_TOOLS];
    const child = spawn(AGENT_CMD, args, { cwd: REPO_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, TIMEOUT_MIN * 60 * 1000);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      resolve({ timedOut: false, code: -1, out, err: String(e) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ timedOut, code, out, err });
    });
  });
}

function parseResult(out) {
  let text = out;
  try {
    const j = JSON.parse(out);
    text = typeof j.result === 'string' ? j.result : out;
  } catch (_) {}
  const m = [...text.matchAll(/FACTORY_RESULT:\s*(\{.*\})\s*$/gm)].pop();
  if (!m) return null;
  try {
    const r = JSON.parse(m[1]);
    if (['done', 'question', 'stuck'].includes(r.status)) return r;
  } catch (_) {}
  return null;
}

function prepareBranch(branch) {
  git('fetch', 'origin');
  const remote = git('ls-remote', '--heads', 'origin', branch);
  git('checkout', '-f', MAIN);
  git('reset', '--hard', `origin/${MAIN}`);
  git('clean', '-fd');
  if (remote) git('checkout', '-B', branch, `origin/${branch}`);
  else git('checkout', '-B', branch, `origin/${MAIN}`);
}

function commitAndPush(branch, message) {
  git('add', '-A');
  let changed = true;
  try {
    git('diff', '--cached', '--quiet');
    changed = false;
  } catch (_) {}
  if (!changed) return false;
  git('commit', '-m', message);
  git('push', '-u', 'origin', branch);
  return true;
}

async function handle(t) {
  const branch = `issue-${t.issue}`;
  const finish = (status, message) => results.push({ issue: t.issue, title: t.title, branch, status, message });
  try {
    prepareBranch(branch);
    const run = await runAgent(buildPrompt(t));
    if (run.timedOut) return finish('stuck', `Agent stopped after ${TIMEOUT_MIN} minutes.`);
    if (run.code !== 0) return finish('stuck', `Agent exited with code ${run.code}. ${run.err.slice(0, 500)}`);
    const r = parseResult(run.out);
    if (!r) return finish('stuck', 'Agent did not end with a FACTORY_RESULT line.');
    if (r.status === 'done') {
      const pushed = commitAndPush(branch, `Issue #${t.issue}: ${t.title}`);
      const hasCommits = pushed || git('rev-list', '--count', `origin/${MAIN}..HEAD`) !== '0';
      if (!hasCommits) return finish('stuck', 'Agent said done but made no code changes.');
      if (!pushed) git('push', '-u', 'origin', branch);
      return finish('done', r.message);
    }
    if (r.status === 'question') {
      commitAndPush(branch, `WIP #${t.issue}: waiting for answer`);
      return finish('question', r.message);
    }
    return finish('stuck', r.message);
  } catch (e) {
    return finish('stuck', `Runner error: ${String(e.stderr || e.message || e).slice(0, 500)}`);
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.on('data', (d) => (s += d));
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch (e) {
        reject(e);
      }
    });
  });
}

const send = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
};

http
  .createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true, busy });
      if (req.method === 'GET' && req.url === '/results') return send(res, 200, { results: results.splice(0) });
      if (req.method === 'POST' && req.url === '/start') {
        const t = await readBody(req);
        if (!t.issue || !t.title) return send(res, 400, { error: 'issue and title required' });
        if (busy) return send(res, 409, { error: 'busy' });
        busy = true;
        send(res, 202, { accepted: true, issue: t.issue });
        handle(t).finally(() => (busy = false));
        return;
      }
      send(res, 404, { error: 'not found' });
    } catch (e) {
      send(res, 400, { error: String(e.message || e) });
    }
  })
  .listen(PORT, () => console.log(`runner on :${PORT}, repo ${REPO_DIR}, timeout ${TIMEOUT_MIN} min`));
