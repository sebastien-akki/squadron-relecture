use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use squadron_extension_api::{Account, Agent, Extension, Request, host, squadron_extension};

struct Relecture;

fn en() -> bool {
    !cfg!(test) && host::state_get("lang").as_deref() != Some("fr")
}

macro_rules! t {
    ($fr:literal, $en:literal $(, $a:expr)*) => {
        if en() { format!($en $(, $a)*) } else { format!($fr $(, $a)*) }
    };
}

const LABEL: &str = "dette-technique";
const SEVERITIES: [&str; 3] = ["bloquant", "a_corriger", "dette"];

#[derive(Serialize, Deserialize, Clone)]
#[serde(default)]
struct Config {
    jira: String,
    label: String,
    prs: usize,
    split: String,
}

impl Default for Config {
    fn default() -> Self {
        Config { jira: String::new(), label: LABEL.into(), prs: 30, split: String::new() }
    }
}

fn config(project: &str) -> Config {
    host::state_get(&format!("config:{project}")).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn valid_key(key: &str) -> bool {
    key.len() >= 2 && key.starts_with(|c: char| c.is_ascii_uppercase()) && key.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
}

fn valid_label(label: &str) -> bool {
    !label.is_empty() && label.chars().count() <= 255 && !label.chars().any(char::is_whitespace)
}

fn jql(c: &Config) -> String {
    if !valid_key(&c.jira) || !valid_label(&c.label) {
        return String::new();
    }
    format!("project = {} AND labels = \"{}\" ORDER BY created DESC", c.jira, c.label.replace('\\', "\\\\").replace('"', "\\\""))
}

fn same(v: &Value, text: &str) -> bool {
    v.as_str().is_some_and(|s| s.to_lowercase() == text.to_lowercase())
}

fn field(a: &Account, id: &str) -> String {
    a.fields.iter().find(|(k, _)| k == id).map(|(_, v)| v.clone()).unwrap_or_default()
}

const BITBUCKET: &str = "api.bitbucket.org";

fn is_bitbucket(a: &Account) -> bool {
    field(a, "site") == BITBUCKET
}

fn jira_accounts() -> Vec<Account> {
    host::accounts().into_iter().filter(|a| !is_bitbucket(a)).collect()
}

fn request(a: &Account, method: &str, url: String, body: Option<Value>) -> Request {
    Request {
        method: method.into(),
        url,
        headers: vec![
            ("Authorization".into(), format!("Basic {{{{base64:{0}.email:{0}.token}}}}", a.id)),
            ("Content-Type".into(), "application/json".into()),
            ("Accept".into(), "application/json".into()),
        ],
        body: body.map(|b| b.to_string()),
    }
}

fn fetch(a: &Account, method: &str, url: String, body: Option<Value>) -> Result<(u16, Value), String> {
    let r = host::fetch(&request(a, method, url, body))?;
    Ok((r.status, serde_json::from_str(&r.body).unwrap_or_default()))
}

fn call(a: &Account, method: &str, path: &str, body: Option<Value>) -> Result<(u16, Value), String> {
    fetch(a, method, format!("https://{}/rest/api/{path}", field(a, "site")), body)
}

fn why(status: u16, body: &Value) -> String {
    let mut m: Vec<&str> = body["errorMessages"].as_array().into_iter().flatten().filter_map(Value::as_str).collect();
    m.extend(body["errors"].as_object().into_iter().flatten().filter_map(|(_, v)| v.as_str()));
    if m.is_empty() { format!("Jira {status}") } else { format!("Jira {status}: {}", m.join(" ")) }
}

fn site(jira: &str) -> Result<(Account, Value), String> {
    let accounts = jira_accounts();
    if accounts.is_empty() {
        return Err(t!(
            "Aucun compte Jira dans l’extension Relecture : ajoutez le vôtre dans Réglages › Extensions › Relecture.",
            "No Jira account in the Review extension: add yours in Settings › Extensions › Review."
        ));
    }
    accounts
        .into_iter()
        .find_map(|a| match call(&a, "GET", &format!("3/project/{jira}"), None) {
            Ok((200, project)) => Some((a, project)),
            _ => None,
        })
        .ok_or_else(|| t!("Le projet Jira {} est introuvable avec les comptes de l’extension Relecture.", "Jira project {} not found with the accounts of the Review extension.", jira))
}

fn debt_view(site: &str, issues: &[Value], month: &str) -> Value {
    let mut rows: Vec<Value> = issues
        .iter()
        .map(|i| {
            let (key, f) = (i["key"].as_str().unwrap_or_default(), &i["fields"]);
            json!({
                "key": key,
                "summary": f["summary"],
                "status": f["status"]["name"],
                "done": f["status"]["statusCategory"]["key"] == "done",
                "created": f["created"],
                "url": format!("https://{site}/browse/{key}"),
            })
        })
        .collect();
    rows.sort_by_key(|r| r["done"] == true);
    let closed = rows.iter().filter(|r| r["done"] == true).count();
    let new = rows.iter().filter(|r| !month.is_empty() && r["created"].as_str().is_some_and(|d| d.starts_with(month))).count();
    json!({ "type": "debts", "open": rows.len() - closed, "closed": closed, "month": new, "rows": rows })
}

fn debts(c: &Config, month: &str) -> Result<Value, String> {
    let q = jql(c);
    if q.is_empty() {
        return Err(t!("Indiquez d’abord la clé du projet Jira (par exemple RM) et l’étiquette de la dette.", "First enter the Jira project key (for example RM) and the debt label."));
    }
    let (a, _) = site(&c.jira)?;
    let mut issues = Vec::new();
    let mut next = Value::Null;
    while issues.len() < 500 {
        let mut body = json!({ "jql": q, "fields": ["summary", "status", "created"], "maxResults": 100 });
        if next.is_string() {
            body["nextPageToken"] = next;
        }
        let (s, page) = call(&a, "POST", "3/search/jql", Some(body))?;
        if s != 200 {
            return Err(why(s, &page));
        }
        issues.extend(page["issues"].as_array().cloned().unwrap_or_default());
        next = page["nextPageToken"].clone();
        if !next.is_string() {
            break;
        }
    }
    Ok(debt_view(&field(&a, "site"), &issues, month))
}

struct Debt {
    pr: u64,
    url: Option<String>,
    thread: Option<String>,
    file: String,
    line: Option<u64>,
    remark: String,
    reason: String,
    severity: String,
}

fn plain(s: &str) -> Value {
    json!({ "type": "text", "text": s })
}

fn marked(s: &str, mark: Value) -> Value {
    json!({ "type": "text", "text": s, "marks": [mark] })
}

fn strong(s: &str) -> Value {
    marked(s, json!({ "type": "strong" }))
}

fn para(content: Vec<Value>) -> Value {
    json!({ "type": "paragraph", "content": content })
}

fn quoted(s: &str) -> Value {
    json!({ "type": "blockquote", "content": s.lines().filter(|l| !l.trim().is_empty()).map(|l| para(vec![plain(l)])).collect::<Vec<_>>() })
}

fn ticket(project: &str, kind: &str, label: &str, d: &Debt) -> Value {
    let pr = format!("#{}", d.pr);
    let link = match (&d.url, &d.thread) {
        (Some(url), Some(thread)) => marked(&pr, json!({ "type": "link", "attrs": { "href": format!("{url}#comment-{thread}") } })),
        (Some(url), None) => marked(&pr, json!({ "type": "link", "attrs": { "href": url } })),
        _ => plain(&pr),
    };
    let mut content = vec![para(vec![strong(&t!("Pull request : ", "Pull request: ")), link])];
    if !d.file.is_empty() {
        let at = d.line.map_or(d.file.clone(), |l| format!("{}:{l}", d.file));
        content.push(para(vec![strong(&t!("Fichier : ", "File: ")), marked(&at, json!({ "type": "code" }))]));
    }
    let severity = match d.severity.as_str() {
        "bloquant" => t!("bloquant", "blocking"),
        "a_corriger" => t!("à corriger", "to fix"),
        _ => t!("dette", "debt"),
    };
    content.push(para(vec![strong(&t!("Gravité : ", "Severity: ")), plain(&severity)]));
    content.push(para(vec![strong(&t!("Remarque de relecture", "Review remark"))]));
    content.push(quoted(&d.remark));
    content.push(para(vec![strong(&t!("Raison de l’acceptation", "Why the team accepts it"))]));
    content.push(quoted(&d.reason));
    let first = d.remark.lines().find(|l| !l.trim().is_empty()).unwrap_or_default().trim();
    let short: String = if first.chars().count() > 150 { first.chars().take(149).collect::<String>() + "…" } else { first.into() };
    json!({
        "project": { "key": project },
        "issuetype": { "id": kind },
        "summary": t!("Dette PR {} : {}", "Debt PR {}: {}", pr, short),
        "labels": [label],
        "description": { "type": "doc", "version": 1, "content": content },
    })
}

fn issue_type(project: &Value) -> Option<String> {
    let types: Vec<&Value> = project["issueTypes"].as_array()?.iter().filter(|t| t["subtask"] != true).collect();
    types
        .iter()
        .find(|t| same(&t["name"], "tâche") || same(&t["name"], "task"))
        .or_else(|| types.iter().find(|t| t["hierarchyLevel"] == 0))
        .and_then(|t| t["id"].as_str().map(String::from))
}

fn repo(s: &str) -> Option<(String, String)> {
    let s = s.trim().trim_end_matches('/').trim_end_matches(".git");
    let i = s.find("bitbucket.org")?;
    let (ws, slug) = s[i + "bitbucket.org".len()..].trim_start_matches([':', '/']).split_once('/')?;
    let ok = |p: &str| !p.is_empty() && p != "." && p != ".." && p.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c));
    (ok(ws) && ok(slug)).then(|| (ws.to_string(), slug.to_string()))
}

fn origin(agent: &Agent) -> Option<(String, String)> {
    if agent.dir.is_empty() {
        return None;
    }
    let o = host::exec("git", &["remote".into(), "get-url".into(), "origin".into()], Some(&agent.dir)).ok().filter(|o| o.code == 0)?;
    repo(&o.stdout)
}

fn dette(agent: &Agent, input: &str) -> Result<String, String> {
    let i: Value = serde_json::from_str(input).map_err(|e| e.to_string())?;
    let c = config(&agent.project);
    if !valid_key(&c.jira) {
        return Err("This project has no Jira key yet: ask the user to enter it in the Review panel (Review button), Debt section.".into());
    }
    let pr = i["pr"].as_u64().or_else(|| i["pr"].as_str().and_then(|s| s.trim().trim_start_matches('#').parse().ok())).filter(|n| *n > 0).ok_or("Give the pull request number.")?;
    let text = |k: &str| i[k].as_str().unwrap_or_default().trim().to_string();
    let thread = i["thread"].as_u64().map(|n| n.to_string()).unwrap_or_else(|| text("thread"));
    if !thread.chars().all(|c| c.is_ascii_digit()) {
        return Err("thread is the numeric id of the review thread, as read_pull_comments gives it.".into());
    }
    let d = Debt {
        pr,
        url: origin(agent).map(|(ws, slug)| format!("https://bitbucket.org/{ws}/{slug}/pull-requests/{pr}")),
        thread: (!thread.is_empty()).then_some(thread),
        file: text("file"),
        line: i["line"].as_u64().filter(|l| *l > 0),
        remark: text("remark"),
        reason: text("reason"),
        severity: text("severity"),
    };
    if d.remark.is_empty() || d.reason.is_empty() {
        return Err("Give the review remark and the reason the team gave for accepting it.".into());
    }
    if !SEVERITIES.contains(&d.severity.as_str()) {
        return Err("severity is bloquant, a_corriger or dette.".into());
    }
    let (a, project) = site(&c.jira).map_err(|_| {
        if jira_accounts().is_empty() {
            "The Review extension has no Jira account: ask the user to add one from the Review panel.".to_string()
        } else {
            format!("Jira project {} not found with the accounts of the Review extension.", c.jira)
        }
    })?;
    let kind = issue_type(&project).ok_or_else(|| format!("The Jira project {} has no issue type for a task.", c.jira))?;
    let (s, r) = call(&a, "POST", "3/issue", Some(json!({ "fields": ticket(&c.jira, &kind, &c.label, &d) })))?;
    if s != 201 {
        return Err(why(s, &r));
    }
    let key = r["key"].as_str().unwrap_or_default();
    let url = format!("https://{}/browse/{key}", field(&a, "site"));
    let on = d.thread.as_ref().map_or("the review thread".into(), |t| format!("review thread {t}"));
    Ok(format!("Created {key} with the label {}: {url}\nWhen the user asks, reply on {on} with the ticket link, for example: \"Accepted as debt: {key} {url}\".", c.label))
}

fn who(user: &Value) -> &str {
    user["uuid"].as_str().or(user["account_id"].as_str()).unwrap_or_default()
}

fn when(e: &Value) -> Option<&str> {
    e["update"]["date"].as_str().or(e["comment"]["created_on"].as_str()).or(e["changes_requested"]["date"].as_str()).or(e["approval"]["date"].as_str())
}

fn rounds(author: &str, activity: &[Value]) -> (u64, u64, Option<String>) {
    let mut events: Vec<(&str, &Value)> = activity.iter().filter_map(|e| Some((when(e)?, e))).collect();
    events.sort_by(|a, b| a.0.cmp(b.0));
    let (mut comments, mut rounds, mut asked, mut head, mut merged) = (0, 0, false, None, None);
    for (date, e) in events {
        let (u, c, r) = (&e["update"], &e["comment"], &e["changes_requested"]);
        if u.is_object() {
            let hash = u["source"]["commit"]["hash"].as_str();
            let by = who(&u["author"]);
            if asked && head.is_some() && hash.is_some() && hash != head && (by.is_empty() || by == author) {
                rounds += 1;
                asked = false;
            }
            head = hash.or(head);
            if u["state"] == "MERGED" {
                merged = Some(date.to_string());
            }
        } else if c.is_object() && c["deleted"] != true && who(&c["user"]) != author {
            comments += 1;
            asked = true;
        } else if r.is_object() && who(&r["user"]) != author {
            asked = true;
        }
    }
    (comments, rounds, merged)
}

fn epoch(s: &str) -> Option<i64> {
    let n = |a: usize, b: usize| s.get(a..b).and_then(|x| x.parse::<i64>().ok());
    let (y, m, d) = (n(0, 4)?, n(5, 7)?, n(8, 10)?);
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) {
        return None;
    }
    let (y, m) = if m <= 2 { (y - 1, m + 9) } else { (y, m - 3) };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + (153 * m + 2) / 5 + d - 1;
    Some((era * 146_097 + doe - 719_468) * 86_400 + n(11, 13).unwrap_or(0) * 3600 + n(14, 16).unwrap_or(0) * 60 + n(17, 19).unwrap_or(0))
}

fn row(ws: &str, slug: &str, pr: &Value, activity: &[Value]) -> Value {
    let (comments, rounds, merged) = rounds(who(&pr["author"]), activity);
    let opened = pr["created_on"].as_str().unwrap_or_default();
    let merged = merged.unwrap_or_else(|| pr["updated_on"].as_str().unwrap_or_default().to_string());
    let hours = match (epoch(opened), epoch(&merged)) {
        (Some(a), Some(b)) if b >= a => ((b - a) as f64 / 360.0).round() / 10.0,
        _ => 0.0,
    };
    json!({
        "id": pr["id"],
        "title": pr["title"],
        "author": pr["author"]["display_name"],
        "opened": opened,
        "merged": merged,
        "hours": hours,
        "comments": comments,
        "rounds": rounds,
        "url": format!("https://bitbucket.org/{ws}/{slug}/pull-requests/{}", pr["id"]),
    })
}

fn stats(rows: &[&Value], key: &str) -> Value {
    let mut v: Vec<f64> = rows.iter().filter_map(|r| r[key].as_f64()).collect();
    if v.is_empty() {
        return Value::Null;
    }
    v.sort_by(f64::total_cmp);
    let n = v.len();
    let median = if n % 2 == 1 { v[n / 2] } else { (v[n / 2 - 1] + v[n / 2]) / 2.0 };
    json!({ "median": median, "mean": v.iter().sum::<f64>() / n as f64 })
}

fn group(name: &str, rows: &[&Value]) -> Value {
    json!({ "name": name, "count": rows.len(), "hours": stats(rows, "hours"), "comments": stats(rows, "comments"), "rounds": stats(rows, "rounds") })
}

fn summary(rows: &[Value], split: &str) -> Vec<Value> {
    let all: Vec<&Value> = rows.iter().collect();
    if split.is_empty() {
        return vec![group("all", &all)];
    }
    let (before, after): (Vec<&Value>, Vec<&Value>) = all.into_iter().partition(|r| r["merged"].as_str().unwrap_or_default() < split);
    vec![group("before", &before), group("after", &after)]
}

fn rounds_view(saved: &Value, split: &str) -> Value {
    let rows = saved["rows"].as_array().map(Vec::as_slice).unwrap_or_default();
    json!({ "type": "rounds", "repo": saved["repo"], "split": split, "groups": summary(rows, split), "rows": rows })
}

fn bitbucket_error(status: u16) -> String {
    match status {
        401 => t!("Bitbucket refuse l’e-mail et le jeton du compte api.bitbucket.org de l’extension Relecture.", "Bitbucket refused the email and token of the api.bitbucket.org account of the Review extension."),
        403 => t!("Le jeton Bitbucket n’a pas le droit read:pullrequest:bitbucket.", "The Bitbucket token lacks the read:pullrequest:bitbucket scope."),
        404 => t!("Bitbucket ne trouve pas ce dépôt avec le compte de l’extension Relecture.", "Bitbucket does not find this repository with the account of the Review extension."),
        s => format!("Bitbucket {s}"),
    }
}

fn measure(agent: &Agent, c: &Config) -> Result<Value, String> {
    let (ws, slug) = origin(agent).ok_or_else(|| t!("Le remote origin de ce projet n’est pas un dépôt Bitbucket.", "The origin remote of this project is not a Bitbucket repository."))?;
    let a = host::accounts().into_iter().find(is_bitbucket).ok_or_else(|| {
        t!(
            "Aucun compte Bitbucket dans l’extension Relecture : ajoutez-en un, serveur api.bitbucket.org, dans Réglages › Extensions › Relecture.",
            "No Bitbucket account in the Review extension: add one, server api.bitbucket.org, in Settings › Extensions › Review."
        )
    })?;
    let api = format!("https://{BITBUCKET}/");
    let base = format!("{api}2.0/repositories/{ws}/{slug}/pullrequests");
    let mut prs = Vec::new();
    let mut url = format!("{base}?state=MERGED&sort=-updated_on&pagelen=50");
    loop {
        let (s, page) = fetch(&a, "GET", url, None)?;
        if s != 200 {
            return Err(bitbucket_error(s));
        }
        prs.extend(page["values"].as_array().cloned().unwrap_or_default());
        match page["next"].as_str() {
            Some(next) if prs.len() < c.prs && next.starts_with(&api) => url = next.to_string(),
            _ => break,
        }
    }
    prs.truncate(c.prs);
    let mut activity: Vec<Vec<Value>> = vec![Vec::new(); prs.len()];
    let mut todo: Vec<(usize, String)> = prs.iter().enumerate().map(|(i, p)| (i, format!("{base}/{}/activity?pagelen=50", p["id"]))).collect();
    for _ in 0..10 {
        if todo.is_empty() {
            break;
        }
        let answers = host::fetch_many(&todo.iter().map(|(_, u)| request(&a, "GET", u.clone(), None)).collect::<Vec<_>>());
        let mut next = Vec::new();
        for ((i, _), r) in todo.into_iter().zip(answers) {
            let r = r?;
            if r.status != 200 {
                return Err(bitbucket_error(r.status));
            }
            let page: Value = serde_json::from_str(&r.body).unwrap_or_default();
            activity[i].extend(page["values"].as_array().cloned().unwrap_or_default());
            if let Some(n) = page["next"].as_str().filter(|n| n.starts_with(&api)) {
                next.push((i, n.to_string()));
            }
        }
        todo = next;
    }
    let rows: Vec<Value> = prs.iter().zip(&activity).map(|(p, a)| row(&ws, &slug, p, a)).collect();
    let saved = json!({ "repo": format!("{ws}/{slug}"), "rows": rows });
    host::state_set(&format!("rounds:{}", agent.project), Some(&saved.to_string()));
    Ok(rounds_view(&saved, &c.split))
}

fn saved_rounds(agent: &Agent) -> Value {
    host::state_get(&format!("rounds:{}", agent.project)).and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

fn csv(rows: &[Value]) -> String {
    const COLUMNS: [&str; 9] = ["id", "title", "author", "opened", "merged", "hours", "comments", "rounds", "url"];
    let cell = |v: &Value| {
        let mut s = match v {
            Value::String(s) => s.clone(),
            Value::Null => String::new(),
            v => v.to_string(),
        };
        if s.starts_with(['=', '+', '-', '@', '\t', '\r']) {
            s.insert(0, '\'');
        }
        if s.contains([',', '"', '\n', '\r']) { format!("\"{}\"", s.replace('"', "\"\"")) } else { s }
    };
    let mut out = COLUMNS.join(",") + "\n";
    for r in rows {
        out += &COLUMNS.iter().map(|k| cell(&r[*k])).collect::<Vec<_>>().join(",");
        out.push('\n');
    }
    out
}

fn export(agent: &Agent) -> Result<Value, String> {
    let saved = saved_rounds(agent);
    let rows = saved["rows"].as_array().filter(|r| !r.is_empty()).ok_or_else(|| t!("Mesurez d’abord les allers-retours.", "Measure the round trips first."))?;
    let slug: String = saved["repo"].as_str().unwrap_or_default().rsplit('/').next().unwrap_or_default().chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_').collect();
    let name = if slug.is_empty() { "round-trips.csv".to_string() } else { format!("round-trips-{slug}.csv") };
    host::save_as(&name, csv(rows).as_bytes())?;
    Ok(json!({ "type": "exporting" }))
}

fn prompt(agent: &Agent, m: &Value) -> Result<Value, String> {
    let c = config(&agent.project);
    let keys: Vec<&str> = m["keys"].as_array().into_iter().flatten().filter_map(Value::as_str).filter(|k| k.split_once('-').is_some_and(|(p, n)| p == c.jira && !n.is_empty() && n.chars().all(|c| c.is_ascii_digit()))).collect();
    if keys.is_empty() {
        return Err(t!("Sélectionnez des tickets de {}.", "Select tickets of {}.", c.jira));
    }
    host::insert_prompt(&agent.id, &format!("Fix these review debt tickets: {}. Read each one in Jira first: it gives the pull request, the file, the remark and why the team accepted it. Then tell me which tickets can be closed.", keys.join(", ")));
    Ok(json!({ "type": "inserted" }))
}

fn account(m: &Value) -> Result<Value, String> {
    let values = if m["kind"] == "bitbucket" { json!({ "site": BITBUCKET }) } else { json!({}) };
    host::open_account(None, &values.to_string())?;
    Ok(json!({ "type": "account-form" }))
}

fn view(agent: &Agent, c: &Config) -> Value {
    let saved = saved_rounds(agent);
    json!({
        "type": "config",
        "jira": c.jira,
        "label": c.label,
        "prs": c.prs,
        "split": c.split,
        "jql": jql(c),
        "accounts": jira_accounts().len(),
        "bitbucket": host::accounts().iter().any(is_bitbucket),
        "repo": origin(agent).map(|(ws, slug)| format!("{ws}/{slug}")),
        "rounds": if saved.is_object() { rounds_view(&saved, &c.split) } else { Value::Null },
    })
}

fn store(project: &str, m: &Value) -> Result<Config, String> {
    let text = |k: &str| m[k].as_str().unwrap_or_default().trim().to_string();
    let mut c = Config { jira: text("jira").to_uppercase(), label: text("label"), prs: m["prs"].as_u64().unwrap_or(30).clamp(1, 100) as usize, split: text("split") };
    if c.label.is_empty() {
        c.label = LABEL.into();
    }
    if !c.jira.is_empty() && !valid_key(&c.jira) {
        return Err(t!("« {} » n’est pas une clé de projet Jira : des majuscules, chiffres ou _, comme RM.", "“{}” is not a Jira project key: capitals, digits or _, like RM.", c.jira));
    }
    if !valid_label(&c.label) {
        return Err(t!("Une étiquette Jira ne contient pas d’espace.", "A Jira label has no spaces."));
    }
    if c.split.len() != 10 || epoch(&c.split).is_none() {
        c.split.clear();
    }
    host::state_set(&format!("config:{project}"), serde_json::to_string(&c).ok().as_deref());
    Ok(c)
}

fn answer(kind: &str, agent: &Agent, m: &Value) -> Result<Value, String> {
    Ok(match kind {
        "ready" => {
            if let Some(lang) = m["lang"].as_str() {
                host::state_set("lang", Some(if lang.starts_with("fr") { "fr" } else { "en" }));
            }
            view(agent, &config(&agent.project))
        }
        "save" => view(agent, &store(&agent.project, m)?),
        "debts" => debts(&config(&agent.project), m["month"].as_str().unwrap_or_default())?,
        "measure" => measure(agent, &store(&agent.project, m)?)?,
        "export" => export(agent)?,
        "prompt" => prompt(agent, m)?,
        "account" => account(m)?,
        _ => return Err(format!("Unknown request {kind}.")),
    })
}

impl Extension for Relecture {
    fn on_event(name: String, agent: Option<Agent>, data: String) {
        let data: Value = serde_json::from_str(&data).unwrap_or_default();
        match name.as_str() {
            "panel.message" => {
                let m = &data["message"];
                let Some(agent) = agent else { return };
                let kind = m["type"].as_str().unwrap_or_default();
                let mut reply = answer(kind, &agent, m).unwrap_or_else(|e| json!({ "type": "error", "of": if kind == "export" { "export" } else { "" }, "message": e }));
                reply["to"] = m["to"].clone();
                host::panel_post("main", &reply.to_string());
            }
            "accounts.changed" => host::panel_post("main", &json!({ "type": "accounts" }).to_string()),
            "file.saved" => {
                let reply = match (data["path"].as_str(), data["error"].as_str()) {
                    (Some(path), _) => json!({ "type": "saved", "path": path }),
                    (_, Some(e)) => json!({ "type": "error", "of": "export", "message": e }),
                    _ => return,
                };
                host::panel_post("main", &reply.to_string());
            }
            _ => {}
        }
    }

    fn call_tool(name: String, input: String, agent: Option<Agent>) -> Result<String, String> {
        let agent = agent.ok_or("No agent called this tool.")?;
        match name.as_str() {
            "dette" => dette(&agent, &input),
            _ => Err(format!("Unknown tool {name}.")),
        }
    }

    fn check_account(a: Account) -> Result<String, String> {
        if field(&a, "site") == "bitbucket.org" {
            return Err(json!({ "title": { "en": "Use api.bitbucket.org", "fr": "Indiquez api.bitbucket.org" }, "detail": { "en": "Bitbucket's API is on api.bitbucket.org.", "fr": "L’API de Bitbucket est sur api.bitbucket.org." }, "field": "site" }).to_string());
        }
        if is_bitbucket(&a) {
            let (s, me) = fetch(&a, "GET", format!("https://{BITBUCKET}/2.0/user"), None)?;
            let name = me["display_name"].as_str().unwrap_or("?");
            return match s {
                200 => Ok(json!({ "text": { "en": format!("Connected to Bitbucket as {name}"), "fr": format!("Connecté à Bitbucket en tant que {name}") } }).to_string()),
                401 => Err(json!({ "title": { "en": "Bitbucket refused this email and token", "fr": "Bitbucket refuse cet e-mail et ce jeton" }, "detail": { "en": "Use your Atlassian email and an API token with scopes, for Bitbucket.", "fr": "Indiquez votre e-mail Atlassian et un jeton d’API avec des portées, pour Bitbucket." }, "field": "token" }).to_string()),
                403 => Err(json!({ "title": { "en": "The token lacks a scope", "fr": "Il manque une portée au jeton" }, "detail": { "en": "Give it read:user:bitbucket, read:repository:bitbucket and read:pullrequest:bitbucket.", "fr": "Donnez-lui read:user:bitbucket, read:repository:bitbucket et read:pullrequest:bitbucket." }, "field": "token" }).to_string()),
                s => Err(format!("Bitbucket answered {s}.")),
            };
        }
        let (s, me) = call(&a, "GET", "3/myself", None)?;
        let name = me["displayName"].as_str().unwrap_or("?");
        match s {
            200 => Ok(json!({ "text": { "en": format!("Connected as {name}"), "fr": format!("Connecté en tant que {name}") } }).to_string()),
            401 | 403 => Err(json!({ "title": { "en": "Jira refused this email and token", "fr": "Jira refuse cet e-mail et ce jeton" }, "detail": { "en": "Use your Atlassian email and an API token from id.atlassian.com.", "fr": "Indiquez votre e-mail Atlassian et un jeton d’API créé sur id.atlassian.com." }, "field": "token" }).to_string()),
            404 => Err(json!({ "title": { "en": "No Jira site at this address", "fr": "Aucun site Jira à cette adresse" }, "field": "site" }).to_string()),
            s => Err(format!("Jira answered {s}.")),
        }
    }
}

squadron_extension!(Relecture);

#[cfg(test)]
mod tests {
    use super::*;

    fn c(jira: &str, label: &str) -> Config {
        Config { jira: jira.into(), label: label.into(), ..Default::default() }
    }

    #[test]
    fn builds_the_jql() {
        assert_eq!(jql(&c("RM", LABEL)), "project = RM AND labels = \"dette-technique\" ORDER BY created DESC");
        assert_eq!(jql(&c("RM", "a\"b")), "project = RM AND labels = \"a\\\"b\" ORDER BY created DESC");
        assert_eq!(jql(&c("", LABEL)), "");
        assert_eq!(jql(&c("RM OR 1=1", LABEL)), "");
        assert_eq!(jql(&c("RM", "dette technique")), "");
        assert_eq!(jql(&c("RM", "")), "");
        assert_eq!(Config::default().label, LABEL);
    }

    #[test]
    fn lists_open_debts_first_with_counters() {
        let issue = |key: &str, cat: &str, created: &str| json!({ "key": key, "fields": { "summary": format!("Dette {key}"), "status": { "name": "Statut", "statusCategory": { "key": cat } }, "created": created } });
        let issues = [issue("RM-9", "done", "2026-12-01T09:00:00.000+0100"), issue("RM-8", "new", "2026-11-28T09:00:00.000+0100"), issue("RM-7", "indeterminate", "2026-12-01T08:00:00.000+0100"), issue("RM-3", "done", "2026-10-02T09:00:00.000+0200")];
        let v = debt_view("exemple.atlassian.net", &issues, "2026-12");
        let keys: Vec<&str> = v["rows"].as_array().unwrap().iter().map(|r| r["key"].as_str().unwrap()).collect();
        assert_eq!(keys, ["RM-8", "RM-7", "RM-9", "RM-3"]);
        assert_eq!((v["open"].as_u64(), v["closed"].as_u64(), v["month"].as_u64()), (Some(2), Some(2), Some(2)));
        assert_eq!(v["rows"][0]["url"], "https://exemple.atlassian.net/browse/RM-8");
        assert_eq!(debt_view("x", &[], "2026-12")["open"], 0);
    }

    #[test]
    fn builds_the_ticket() {
        let d = Debt {
            pr: 42,
            url: Some("https://bitbucket.org/acme/boutique/pull-requests/42".into()),
            thread: Some("731".into()),
            file: "src/Panier.php".into(),
            line: Some(87),
            remark: "Le total est recalculé à chaque ligne.\n\nSur un gros panier, c’est lent.".into(),
            reason: "Paniers de moins de 20 lignes aujourd’hui.".into(),
            severity: "a_corriger".into(),
        };
        let t = ticket("RM", "10002", LABEL, &d);
        assert_eq!(t["project"]["key"], "RM");
        assert_eq!(t["issuetype"]["id"], "10002");
        assert_eq!(t["labels"], json!([LABEL]));
        assert_eq!(t["summary"], "Dette PR #42 : Le total est recalculé à chaque ligne.");
        let doc = t["description"].to_string();
        assert!(doc.contains(r#"{"attrs":{"href":"https://bitbucket.org/acme/boutique/pull-requests/42#comment-731"},"type":"link"}"#), "{doc}");
        assert!(doc.contains(r#""text":"src/Panier.php:87""#) && doc.contains("à corriger"));
        let quotes: Vec<&Value> = t["description"]["content"].as_array().unwrap().iter().filter(|b| b["type"] == "blockquote").collect();
        assert_eq!(quotes.len(), 2);
        assert_eq!(quotes[0]["content"].as_array().unwrap().len(), 2, "one paragraph per line, blank lines dropped");
        let unthreaded = ticket("RM", "1", LABEL, &Debt { thread: None, url: d.url.clone(), file: String::new(), line: None, remark: "x".into(), reason: "y".into(), severity: "dette".into(), pr: 42 });
        assert!(unthreaded["description"].to_string().contains(r#""href":"https://bitbucket.org/acme/boutique/pull-requests/42"}"#));
        let bare = ticket("RM", "1", LABEL, &Debt { url: None, thread: None, file: String::new(), line: None, remark: "x".repeat(300), ..d });
        assert!(!bare["description"].to_string().contains("Fichier"));
        assert!(bare["description"].to_string().contains(r##""text":"#42""##));
        assert_eq!(bare["summary"].as_str().unwrap().chars().count(), "Dette PR #42 : ".chars().count() + 150);
    }

    #[test]
    fn picks_a_task_type() {
        let p = |types: Value| json!({ "issueTypes": types });
        let types = json!([{ "id": "1", "name": "Epic", "hierarchyLevel": 1 }, { "id": "2", "name": "Sous-tâche", "subtask": true, "hierarchyLevel": -1 }, { "id": "3", "name": "Bug", "hierarchyLevel": 0 }, { "id": "4", "name": "Tâche", "hierarchyLevel": 0 }]);
        assert_eq!(issue_type(&p(types)), Some("4".into()));
        assert_eq!(issue_type(&p(json!([{ "id": "1", "name": "Epic", "hierarchyLevel": 1 }, { "id": "3", "name": "Story", "hierarchyLevel": 0 }]))), Some("3".into()));
        assert_eq!(issue_type(&p(json!([{ "id": "2", "name": "Task", "subtask": true }]))), None);
        assert_eq!(issue_type(&json!({})), None);
    }

    #[test]
    fn reads_the_bitbucket_repository() {
        let boutique = Some(("acme".to_string(), "boutique".to_string()));
        assert_eq!(repo("git@bitbucket.org:acme/boutique.git\n"), boutique);
        assert_eq!(repo("https://quelqu-un@bitbucket.org/acme/boutique.git"), boutique);
        assert_eq!(repo("git@github.com:acme/boutique.git"), None);
        assert_eq!(repo("git@bitbucket.org:acme/../x"), None);
    }

    const ME: &str = "{auteur}";

    fn update(date: &str, hash: &str, by: &str, state: &str) -> Value {
        json!({ "update": { "date": date, "state": state, "author": { "uuid": by }, "source": { "commit": { "hash": hash } } } })
    }

    fn comment(date: &str, by: &str) -> Value {
        json!({ "comment": { "created_on": date, "user": { "uuid": by }, "content": { "raw": "…" } } })
    }

    #[test]
    fn counts_the_rounds() {
        let activity = vec![
            update("2026-11-10T16:00:00+00:00", "ccc", ME, "MERGED"),
            comment("2026-11-10T15:00:00+00:00", "{relectrice}"),
            update("2026-11-10T14:00:00+00:00", "ccc", ME, "OPEN"),
            comment("2026-11-10T09:30:00+00:00", ME),
            json!({ "changes_requested": { "date": "2026-11-10T09:00:00+00:00", "user": { "uuid": "{relecteur}" } } }),
            update("2026-11-09T18:00:00+00:00", "bbb", ME, "OPEN"),
            update("2026-11-09T17:00:00+00:00", "bbb", ME, "OPEN"),
            comment("2026-11-09T12:00:00+00:00", "{relectrice}"),
            comment("2026-11-09T11:00:00+00:00", "{relecteur}"),
            json!({ "approval": { "date": "2026-11-09T10:30:00+00:00", "user": { "uuid": "{relecteur}" } } }),
            update("2026-11-09T10:00:00+00:00", "aaa", ME, "OPEN"),
        ];
        assert_eq!(rounds(ME, &activity), (3, 2, Some("2026-11-10T16:00:00+00:00".into())), "a title edit with the same commit is no round, the last comment had no push after it");
        let mut deleted = comment("2026-11-09T11:00:00+00:00", "{relecteur}");
        deleted["comment"]["deleted"] = true.into();
        assert_eq!(rounds(ME, &[update("2026-11-09T10:00:00+00:00", "aaa", ME, "OPEN"), deleted, update("2026-11-09T12:00:00+00:00", "bbb", ME, "OPEN")]), (0, 0, None));
        let pushed_by_reviewer = [update("2026-11-09T10:00:00+00:00", "aaa", ME, "OPEN"), comment("2026-11-09T11:00:00+00:00", "{relecteur}"), update("2026-11-09T12:00:00+00:00", "bbb", "{relecteur}", "OPEN"), update("2026-11-09T13:00:00+00:00", "ccc", ME, "OPEN")];
        assert_eq!(rounds(ME, &pushed_by_reviewer).1, 1, "the author's own push closes the round");
        assert_eq!(rounds(ME, &[]), (0, 0, None));
    }

    #[test]
    fn reads_dates() {
        assert_eq!(epoch("1970-01-01T00:00:00+00:00"), Some(0));
        assert_eq!(epoch("2026-11-20T10:11:12.345678+00:00"), Some(1_795_169_472));
        assert_eq!(epoch("2024-03-01"), Some(1_709_251_200));
        assert_eq!(epoch("2026-13-01"), None);
        assert_eq!(epoch("hier"), None);
    }

    #[test]
    fn measures_a_pull_request() {
        let pr = json!({ "id": 42, "title": "Panier", "author": { "uuid": ME, "display_name": "Alex Martin" }, "created_on": "2026-11-09T10:00:00.000000+00:00", "updated_on": "2026-11-12T00:00:00+00:00" });
        let activity = [update("2026-11-09T10:00:00+00:00", "aaa", ME, "OPEN"), comment("2026-11-09T11:00:00+00:00", "{relecteur}"), update("2026-11-09T12:00:00+00:00", "bbb", ME, "OPEN"), update("2026-11-11T10:00:00+00:00", "bbb", ME, "MERGED")];
        let r = row("acme", "boutique", &pr, &activity);
        assert_eq!((r["hours"].as_f64(), r["comments"].as_u64(), r["rounds"].as_u64()), (Some(48.0), Some(1), Some(1)));
        assert_eq!(r["url"], "https://bitbucket.org/acme/boutique/pull-requests/42");
        assert_eq!(row("acme", "boutique", &pr, &[])["merged"], "2026-11-12T00:00:00+00:00", "no merge in the activity: the last update");
    }

    #[test]
    fn sums_up_before_and_after() {
        let r = |merged: &str, hours: f64, rounds: u64| json!({ "merged": merged, "hours": hours, "comments": rounds * 2, "rounds": rounds });
        let rows = [r("2026-11-02T10:00:00+00:00", 10.0, 3), r("2026-11-03T10:00:00+00:00", 50.0, 2), r("2026-11-14T23:00:00+00:00", 30.0, 4), r("2026-11-15T08:00:00+00:00", 4.0, 0), r("2026-11-20T08:00:00+00:00", 8.0, 1)];
        let all = summary(&rows, "");
        assert_eq!((all[0]["name"].as_str(), all[0]["count"].as_u64()), (Some("all"), Some(5)));
        assert_eq!(all[0]["hours"], json!({ "median": 10.0, "mean": 20.4 }));
        let split = summary(&rows, "2026-11-15");
        assert_eq!((split[0]["count"].as_u64(), split[1]["count"].as_u64()), (Some(3), Some(2)), "merged on the day counts after");
        assert_eq!(split[0]["rounds"], json!({ "median": 3.0, "mean": 3.0 }));
        assert_eq!(split[1]["rounds"], json!({ "median": 0.5, "mean": 0.5 }));
        assert_eq!(summary(&[], "2026-11-15")[0]["hours"], Value::Null);
    }

    #[test]
    fn writes_the_csv() {
        let rows = [
            json!({ "id": 42, "title": "Panier, \"remise\"", "author": "Alex Martin", "opened": "2026-11-09T10:00:00+00:00", "merged": "2026-11-11T10:00:00+00:00", "hours": 48.0, "comments": 1, "rounds": 1, "url": "https://bitbucket.org/acme/boutique/pull-requests/42" }),
            json!({ "id": 43, "title": "=HYPERLINK(\"x\")", "author": "-Léa", "hours": 2.5 }),
        ];
        let lines: Vec<String> = csv(&rows).lines().map(String::from).collect();
        assert_eq!(lines[0], "id,title,author,opened,merged,hours,comments,rounds,url");
        assert_eq!(lines[1], "42,\"Panier, \"\"remise\"\"\",Alex Martin,2026-11-09T10:00:00+00:00,2026-11-11T10:00:00+00:00,48.0,1,1,https://bitbucket.org/acme/boutique/pull-requests/42");
        assert_eq!(lines[2], "43,\"'=HYPERLINK(\"\"x\"\")\",'-Léa,,,2.5,,,", "a cell that starts like a formula is kept as text");
        assert_eq!(csv(&[]), "id,title,author,opened,merged,hours,comments,rounds,url\n");
    }
}
