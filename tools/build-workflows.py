#!/usr/bin/env python3
"""Generates the four n8n workflow JSON files in ../n8n/.

Run:  python3 tools/build-workflows.py
The refine prompt is read from docs/prompt-refine.md, so edit the prompt there
and regenerate. Import the resulting JSON files in n8n (Workflows > Import).
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "n8n"
SYSTEM_PROMPT = (ROOT / "docs" / "prompt-refine.md").read_text().strip()

DEFAULT_REPO = "Manden9753/software-factory"
CRED = {"githubApi": {"id": "REPLACE_ME", "name": "GitHub account"}}
MODELS_CRED = {"httpHeaderAuth": {"id": "REPLACE_ME", "name": "Groq token"}}
REPO = "$('Config').first().json.repo"
API = "'https://api.github.com/repos/' + " + REPO


class WF:
    def __init__(self, name):
        self.name = name
        self.id = "factory" + name[:2]
        self.nodes = []
        self.conns = {}
        self.x = 0

    def add(self, name, type_, version, params, pos=None, **extra):
        self.x += 1
        n = {
            "parameters": params,
            "id": f"{len(self.nodes) + 1:08d}-0000-4000-8000-000000000000",
            "name": name,
            "type": type_,
            "typeVersion": version,
            "position": pos or [self.x * 260, 300],
        }
        n.update(extra)
        self.nodes.append(n)
        return name

    def link(self, a, b, out=0, inp=0):
        self.conns.setdefault(a, {"main": []})
        outs = self.conns[a]["main"]
        while len(outs) <= out:
            outs.append([])
        outs[out].append({"node": b, "type": "main", "index": inp})

    def chain(self, *names):
        for a, b in zip(names, names[1:]):
            self.link(a, b)

    def save(self, filename):
        data = {
            "id": self.id,
            "name": self.name,
            "nodes": self.nodes,
            "connections": self.conns,
            "active": False,
            "settings": {"executionOrder": "v1"},
        }
        (OUT / filename).write_text(json.dumps(data, indent=2) + "\n")


# ---------- node helpers ----------
def schedule(w):
    return w.add("Every minute", "n8n-nodes-base.scheduleTrigger", 1.2,
                 {"rule": {"interval": [{"field": "minutes", "minutesInterval": 1}]}})


def config(w, **values):
    values = {"repo": DEFAULT_REPO, **values}
    assigns = [{"id": f"a{i}", "name": k, "value": v, "type": "string"} for i, (k, v) in enumerate(values.items())]
    return w.add("Config", "n8n-nodes-base.set", 3.4, {"assignments": {"assignments": assigns}, "options": {}})


def gh(w, name, method, url_expr, body_expr=None, **extra):
    p = {
        "method": method,
        "url": "={{ " + url_expr + " }}",
        "authentication": "predefinedCredentialType",
        "nodeCredentialType": "githubApi",
        "options": {},
    }
    if body_expr:
        p.update({"sendBody": True, "specifyBody": "json", "jsonBody": "={{ JSON.stringify(" + body_expr + ") }}"})
    return w.add(name, "n8n-nodes-base.httpRequest", 4.2, p, credentials=CRED, **extra)


def code(w, name, js, each=True):
    p = {"jsCode": js}
    if each:
        p["mode"] = "runOnceForEachItem"
    return w.add(name, "n8n-nodes-base.code", 2, p)


def aggregate(w, name="Aggregate"):
    return w.add(name, "n8n-nodes-base.aggregate", 1,
                 {"aggregate": "aggregateAllItemData", "destinationFieldName": "comments", "options": {}})


def loop(w, name="Loop Over Issues"):
    return w.add(name, "n8n-nodes-base.splitInBatches", 3, {"batchSize": 1, "options": {}})


def cond(left, op_type, op, right=""):
    c = {
        "id": "c1",
        "leftValue": left,
        "rightValue": right,
        "operator": {"type": op_type, "operation": op},
    }
    if op in ("true", "false", "exists", "notExists"):
        c["operator"]["singleValue"] = True
    return {"options": {"caseSensitive": True, "leftValue": "", "typeValidation": "loose"},
            "conditions": [c], "combinator": "and"}


def if_(w, name, left, op_type, op, right=""):
    return w.add(name, "n8n-nodes-base.if", 2.2, {"conditions": cond(left, op_type, op, right), "options": {}})


def only_real_issues(w):
    return w.add("Only real issues", "n8n-nodes-base.filter", 2.2,
                 {"conditions": cond("={{ $json.number }}", "number", "exists"), "options": {}})


def switch(w, name, expr, values):
    rules = [{"conditions": cond(expr, "string", "equals", v), "renameOutput": True, "outputKey": v} for v in values]
    return w.add(name, "n8n-nodes-base.switch", 3, {"rules": {"values": rules}, "options": {"fallbackOutput": "extra"}})


def set_label(w, name, number_expr, label_expr):
    return gh(w, name, "PUT", API + " + '/issues/' + (" + number_expr + ") + '/labels'",
              "{labels: [" + label_expr + "]}")


def list_issues(w, name, label, state="open", extra=""):
    q = f"'/issues?state={state}&per_page=50&labels=' + encodeURIComponent('{label}') + '&creator=' + {REPO}.split('/')[0]" + extra
    return gh(w, name, "GET", API + " + " + q, alwaysOutputData=True)


# ---------- 01 refine ----------
def build_refine():
    w = WF("01 Refine (Ideas -> Ready for approval)")
    t = schedule(w)
    c = config(w, modelsUrl="https://api.groq.com/openai/v1/chat/completions", model="openai/gpt-oss-120b")
    a = list_issues(w, "List Ideas", "Ideas")
    b = list_issues(w, "List Ready for approval", "Ready for approval")
    m = w.add("Merge lists", "n8n-nodes-base.merge", 3, {})
    lp = loop(w)
    gc = gh(w, "Get comments", "GET", "$json.comments_url + '?per_page=100'", alwaysOutputData=True)
    ag = aggregate(w)
    dec = code(w, "Decide", f"""const SYSTEM = {json.dumps(SYSTEM_PROMPT)};
const issue = $('Loop Over Issues').item.json;
const comments = ($json.comments || []).filter(c => c && c.body);
const labels = (issue.labels || []).map(l => l.name);
const last = comments[comments.length - 1];
const isFactory = b => b.startsWith('<!-- factory');
const needs = !issue.pull_request && issue.number && (labels.includes('Ideas') ||
  (labels.includes('Ready for approval') && last && !isFactory(last.body) && !last.body.startsWith('FINAL SPEC')));
if (!needs) return {{ json: {{ skip: true }} }};
const thread = comments.map(c => (isFactory(c.body) ? '[FACTORY] ' : '[HUMAN] ') + c.body).join('\\n\\n');
const user = `ISSUE #${{issue.number}}: ${{issue.title}}\\n\\n${{issue.body || '(empty)'}}\\n\\nCOMMENTS:\\n${{thread || '(none)'}}`;
return {{ json: {{ skip: false, number: issue.number, system: SYSTEM, user }} }};""")
    sk = if_(w, "Skip?", "={{ $json.skip }}", "boolean", "true")
    s1 = set_label(w, "Set Refining", "$json.number", "'Refining'")
    ol = w.add("AI refine (Groq)", "n8n-nodes-base.httpRequest", 4.2, {
        "method": "POST",
        "url": "={{ $('Config').first().json.modelsUrl }}",
        "authentication": "genericCredentialType",
        "genericAuthType": "httpHeaderAuth",
        "sendBody": True, "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({model: $('Config').first().json.model, temperature: 0.2, "
                    "messages: [{role: 'system', content: $('Decide').item.json.system}, "
                    "{role: 'user', content: $('Decide').item.json.user}]}) }}",
        "options": {"timeout": 120000},
    }, credentials=MODELS_CRED)
    fm = code(w, "Format comment", """const raw = ((($json.choices && $json.choices[0] && $json.choices[0].message && $json.choices[0].message.content) || ($json.message && $json.message.content)) || '').trim();
const body = '<!-- factory:ai -->\\n' + (raw || 'STATUS: QUESTIONS\\nThe AI step returned empty output. Comment to retry.');
return { json: { number: $('Decide').item.json.number, body } };""")
    pc = gh(w, "Post comment", "POST", API + " + '/issues/' + $json.number + '/comments'", "{body: $json.body}")
    s2 = set_label(w, "Set Ready for approval", "$('Format comment').item.json.number", "'Ready for approval'")

    w.link(t, c); w.link(c, a); w.link(c, b)
    w.link(a, m, 0, 0); w.link(b, m, 0, 1)
    fl = only_real_issues(w)
    w.link(m, fl); w.link(fl, lp)
    w.link(lp, gc, 1)
    w.chain(gc, ag, dec, sk)
    w.link(sk, lp, 0)          # skip -> next issue
    w.link(sk, s1, 1)
    w.chain(s1, ol, fm, pc, s2)
    w.link(s2, lp)
    w.save("01-refine.json")


# ---------- 02 start (Basis B) ----------
def build_start():
    w = WF("02 Start (Approved -> Building, calls runner)")
    t = schedule(w)
    c = config(w, runnerUrl="http://host.docker.internal:8787")
    lb = list_issues(w, "List Building", "Building")
    busy = w.add("Busy?", "n8n-nodes-base.code", 2, {
        "jsCode": "const busy = $input.all().some(i => i.json.number);\nreturn [{ json: { busy } }];"})
    ib = if_(w, "Factory busy?", "={{ $json.busy }}", "boolean", "true")
    la = list_issues(w, "List Approved", "Approved", extra=" + '&sort=created&direction=asc'")
    lim = w.add("First only", "n8n-nodes-base.limit", 1, {"maxItems": 1})
    has = if_(w, "Has issue?", "={{ $json.number }}", "number", "exists")
    gc = gh(w, "Get comments", "GET", "$json.comments_url + '?per_page=100'", alwaysOutputData=True)
    ag = aggregate(w)
    bp = code(w, "Build payload", """const issue = $('First only').item.json;
const comments = ($json.comments || []).filter(c => c && c.body).map(c => ({ body: c.body }));
return { json: { issue: issue.number, title: issue.title, body: issue.body || '', comments } };""")
    rn = w.add("POST runner /start", "n8n-nodes-base.httpRequest", 4.2, {
        "method": "POST",
        "url": "={{ $('Config').first().json.runnerUrl + '/start' }}",
        "sendBody": True, "specifyBody": "json", "jsonBody": "={{ JSON.stringify($json) }}", "options": {}})
    sb = set_label(w, "Set Building", "$('Build payload').item.json.issue", "'Building'")
    w.chain(t, c, lb, busy, ib)
    w.link(ib, la, 1)           # not busy
    w.chain(la, lim, has)
    w.link(has, gc, 0)
    w.chain(gc, ag, bp, rn, sb)
    w.save("02-start.json")


# ---------- 03 track ----------
def build_track():
    w = WF("03 Track (Waiting for you / Your QA -> Approved / Done / Stuck)")
    t = schedule(w)
    c = config(w)
    a = list_issues(w, "List Waiting for you", "Waiting for you")
    b = list_issues(w, "List Your QA", "Your QA", state="all")
    m = w.add("Merge lists", "n8n-nodes-base.merge", 3, {})
    lp = loop(w)
    gc = gh(w, "Get comments", "GET", "$json.comments_url + '?per_page=100'", alwaysOutputData=True)
    ag = aggregate(w)
    gp = gh(w, "Get PR for branch", "GET",
            API + " + '/pulls?state=all&head=' + " + REPO + ".split('/')[0] + ':issue-' + $('Loop Over Issues').item.json.number",
            alwaysOutputData=True)
    dec = code(w, "Decide", """const issue = $('Loop Over Issues').item.json;
const comments = ($('Aggregate').item.json.comments || []).filter(c => c && c.body);
const last = comments[comments.length - 1];
const humanLast = !!last && !last.body.startsWith('<!-- factory');
const labels = (issue.labels || []).map(l => l.name);
const pr = $json && $json.number ? $json : null;
let action = 'none';
if (!issue.pull_request && labels.includes('Waiting for you') && humanLast) action = 'approve';
if (!issue.pull_request && labels.includes('Your QA')) {
  if (pr && pr.merged_at) action = 'done';
  else if (issue.state === 'closed') action = 'done';
  else if (pr && pr.state === 'closed') action = 'closed';
  else if (humanLast) action = 'approve';
}
return { json: { action, number: issue.number } };""")
    sw = switch(w, "Action", "={{ $json.action }}", ["approve", "done", "closed"])
    ap = set_label(w, "Set Approved", "$json.number", "'Approved'")
    dn = set_label(w, "Set Done", "$json.number", "'Done'")
    cl = gh(w, "Close issue", "PATCH", API + " + '/issues/' + $('Decide').item.json.number",
            "{state: 'closed', state_reason: 'completed'}")
    cm = gh(w, "Comment: PR closed", "POST", API + " + '/issues/' + $json.number + '/comments'",
            "{body: '<!-- factory:agent -->\\nThe PR was closed without merge. Moving to Stuck. Set Approved to try again, or close the issue.'}")
    st = set_label(w, "Set Stuck", "$('Decide').item.json.number", "'Stuck'")
    w.link(t, c); w.link(c, a); w.link(c, b)
    w.link(a, m, 0, 0); w.link(b, m, 0, 1)
    fl = only_real_issues(w)
    w.link(m, fl); w.link(fl, lp); w.link(lp, gc, 1)
    w.chain(gc, ag, gp, dec, sw)
    w.link(sw, ap, 0); w.link(sw, dn, 1); w.link(sw, cm, 2); w.link(sw, lp, 3)
    w.chain(dn, cl); w.chain(cm, st)
    for end in (ap, cl, st):
        w.link(end, lp)
    w.save("03-track.json")


# ---------- 04 results (Basis B) ----------
def build_results():
    w = WF("04 Results (runner -> PR, comments, labels)")
    t = schedule(w)
    c = config(w, runnerUrl="http://host.docker.internal:8787")
    gr = w.add("GET runner /results", "n8n-nodes-base.httpRequest", 4.2, {
        "method": "GET", "url": "={{ $('Config').first().json.runnerUrl + '/results' }}", "options": {}})
    ex = w.add("Results", "n8n-nodes-base.code", 2, {
        "jsCode": "const r = ($input.first().json.results || []);\nreturn r.map(x => ({ json: x }));"})
    sw = switch(w, "Status", "={{ $json.status }}", ["done", "question", "stuck"])
    pr = gh(w, "Open PR", "POST", API + " + '/pulls'",
            "{title: '#' + $json.issue + ' ' + $json.title, head: $json.branch, base: 'main', "
            "body: 'Closes #' + $json.issue + '\\n\\n' + $json.message}",
            onError="continueRegularOutput")
    cd = gh(w, "Comment: PR opened", "POST", API + " + '/issues/' + $('Results').item.json.issue + '/comments'",
            "{body: '<!-- factory:agent -->\\nPR ready for your review: ' + ($json.html_url || ('branch ' + $('Results').item.json.branch + ' (PR already exists)')) + '\\n\\n' + $('Results').item.json.message}")
    qa = set_label(w, "Set Your QA", "$('Results').item.json.issue", "'Your QA'")
    cq = gh(w, "Comment: agent message", "POST", API + " + '/issues/' + $json.issue + '/comments'",
            "{body: '<!-- factory:agent -->\\n**Agent ' + $json.status + ':** ' + $json.message}")
    sq = set_label(w, "Set Waiting or Stuck", "$('Results').item.json.issue",
                   "$('Results').item.json.status === 'question' ? 'Waiting for you' : 'Stuck'")
    w.chain(t, c, gr, ex, sw)
    w.link(sw, pr, 0); w.link(sw, cq, 1); w.link(sw, cq, 2)
    w.chain(pr, cd, qa)
    w.chain(cq, sq)
    w.save("04-results.json")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    build_refine()
    build_start()
    build_track()
    build_results()
    print("wrote", sorted(p.name for p in OUT.glob("*.json")))
