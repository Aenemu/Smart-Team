use axum::{
    Json, Router,
    extract::{
        DefaultBodyLimit, Query, State, WebSocketUpgrade,
        ws::{Message, WebSocket},
    },
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde_json::{Value as V, json};
use std::{
    collections::{HashMap, VecDeque},
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tokio::sync::{mpsc, oneshot, watch};

type Shared = Arc<Server>;
type Reply = (StatusCode, Json<V>);
struct Peer {
    session: String,
    report_wait: bool,
    tx: mpsc::Sender<V>,
    profile: V,
    version: V,
    protocol: V,
}
#[derive(Default)]
struct Room {
    generation: u64,
    peer: Option<Peer>,
    pending: HashMap<String, (String, oneshot::Sender<V>)>,
    logs: VecDeque<V>,
}
impl Room {
    fn event(&mut self, event: &str) {
        if self.logs.len() >= 300 {
            self.logs.pop_front();
        }
        self.logs
            .push_back(json!({"createdAt":now(),"event":event,"details":{}}));
    }
    fn disconnect(&mut self) {
        self.peer = None;
        self.pending.clear();
        self.event("extension:closed");
    }
}
pub struct Server {
    room: Mutex<Room>,
    token: String,
    port: u16,
    start: std::time::Instant,
    pub stop: watch::Sender<bool>,
}
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn fail(id: &str, code: &str, msg: &str) -> Reply {
    result(
        json!({"id":id,"ok":false,"error":{"code":code,"message":msg,"recoverable":code!="permission_denied"}}),
    )
}
fn result(v: V) -> Reply {
    let code = if v["ok"] == true {
        200
    } else {
        match v["error"]["code"].as_str().unwrap_or_default() {
            "permission_denied" => 401,
            "extension_not_connected" => 503,
            "task_timeout" => 504,
            _ => 400,
        }
    };
    (StatusCode::from_u16(code).unwrap(), Json(v))
}
impl Server {
    pub fn connected(&self) -> bool {
        self.room.lock().unwrap().peer.is_some()
    }
    fn allowed(&self, h: &HeaderMap) -> bool {
        h.get("x-openteam").is_some_and(|x| x == "1")
            && h.get("authorization")
                .and_then(|x| x.to_str().ok())
                .and_then(|x| x.strip_prefix("Bearer "))
                == Some(self.token.as_str())
    }
    pub async fn start(port: u16, token: String) -> std::io::Result<Shared> {
        let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await?;
        let (stop, mut rx) = watch::channel(false);
        let s = Arc::new(Self {
            room: Mutex::default(),
            token,
            port: listener.local_addr()?.port(),
            start: std::time::Instant::now(),
            stop,
        });
        let app = Router::new()
            .route("/ping", get(|| async { Json(json!({"ok":true})) }))
            .route("/status", get(status))
            .route("/command", post(command))
            .route("/ext", get(upgrade))
            .route("/logs", get(logs))
            .route("/shutdown", post(shutdown))
            .layer(DefaultBodyLimit::max(1024 * 1024))
            .with_state(s.clone());
        let owner = s.clone();
        tokio::spawn(async move {
            let _ = axum::serve(listener, app)
                .with_graceful_shutdown(async move {
                    let _ = rx.changed().await;
                })
                .await;
            owner.stop.send_replace(true);
        });
        Ok(s)
    }
    pub fn close(&self) {
        self.stop.send_replace(true);
        self.room.lock().unwrap().disconnect();
    }
}
async fn status(State(s): State<Shared>) -> Json<V> {
    let r = s.room.lock().unwrap();
    let mut v = json!({"ok":true,"pid":std::process::id(),"uptime":s.start.elapsed().as_millis(),"daemonVersion":env!("CARGO_PKG_VERSION"),"extensionConnected":r.peer.is_some(),"profiles":[],"pending":r.pending.len(),"port":s.port});
    if let Some(p) = &r.peer {
        if p.report_wait {
            v["waitSession"] = json!(p.session);
        }
        v["profiles"] = json!([p.profile]);
        v["extensionVersion"] = p.version.clone();
        v["protocolVersion"] = p.protocol.clone();
    }
    Json(v)
}
fn denied() -> Reply {
    fail("", "permission_denied", "無權使用本機控制介面")
}
async fn logs(State(s): State<Shared>, h: HeaderMap) -> Reply {
    if !s.allowed(&h) {
        return denied();
    }
    result(json!({"ok":true,"logs":s.room.lock().unwrap().logs}))
}
async fn shutdown(State(s): State<Shared>, h: HeaderMap) -> Reply {
    if !s.allowed(&h) {
        return denied();
    }
    s.close();
    result(json!({"ok":true}))
}
async fn command(State(s): State<Shared>, h: HeaderMap, body: axum::body::Bytes) -> Reply {
    if !s.allowed(&h) {
        return denied();
    }
    let Ok(cmd) = serde_json::from_slice::<V>(&body) else {
        return fail("", "bad_request", "JSON 格式錯誤");
    };
    let action = cmd["action"].as_str().unwrap_or("").to_owned();
    let wait = cmd["waitForReport"] == true;
    let generation = {
        let room = s.room.lock().unwrap();
        if let Some(session) = cmd["waitSession"].as_str()
            && !room
                .peer
                .as_ref()
                .is_some_and(|p| p.report_wait && p.session == session)
        {
            return fail(
                cmd["id"].as_str().unwrap_or(""),
                "session_changed",
                "連線已變更，請確認原群聊後續等",
            );
        }
        room.generation
    };
    let (status, Json(mut response)) = dispatch(&s, cmd, generation).await;
    if response["ok"] == true {
        if matches!(
            action.as_str(),
            "task.read" | "task.wait" | "run.createAndPost"
        ) {
            archive(&s, &mut response).await;
        }
        let msg = if action == "run.createAndPost" {
            &response["data"]["taskMessage"]
        } else {
            &response["data"]["message"]
        };
        if matches!(action.as_str(), "task.post" | "run.createAndPost")
            && msg["stTask"] == true
            && msg["chatId"].is_string()
            && msg["id"].is_string()
        {
            let payload = json!({"chatId":msg["chatId"],"messageId":msg["id"],"timeoutMs":240000});
            let (tx, rx) = oneshot::channel();
            let owner = s.clone();
            tokio::spawn(async move {
                let mut first = Some(tx);
                for _ in 0..15 {
                    let v = collect(&owner, payload.clone(), generation).await;
                    let done = v["ok"] != true || v["data"]["timedOut"] != true;
                    if let Some(sender) = first.take() {
                        let _ = sender.send(v);
                    }
                    if done {
                        return;
                    }
                }
                owner.room.lock().unwrap().event("report:timeout");
            });
            if wait && let Ok(mut report) = rx.await {
                report["id"] = response["id"].take();
                report["posted"] = response["data"].take();
                return result(report);
            }
        }
    }
    (status, Json(response))
}
async fn archive(s: &Shared, v: &mut V) {
    if let Some(docs) = v["data"]["reports"].as_array()
        && !docs.is_empty()
    {
        let ok = crate::reports::archive(v).await;
        s.room.lock().unwrap().event(if ok {
            "report:saved"
        } else {
            "report:save-error"
        });
    }
}
async fn collect(s: &Shared, payload: V, generation: u64) -> V {
    let (_, Json(mut v)) = dispatch(
        s,
        json!({"action":"task.wait","payload":payload,"timeoutMs":250000}),
        generation,
    )
    .await;
    if v["ok"] == true {
        archive(s, &mut v).await
    } else {
        s.room.lock().unwrap().event("report:interrupted");
    }
    v
}
async fn dispatch(s: &Shared, mut cmd: V, generation: u64) -> Reply {
    let Some(action) = cmd["action"]
        .as_str()
        .map(str::trim)
        .filter(|x| !x.is_empty())
        .map(str::to_owned)
    else {
        return fail("", "bad_request", "缺少 action");
    };
    let id = cmd["id"]
        .as_str()
        .map(str::trim)
        .filter(|x| !x.is_empty())
        .map(str::to_owned)
        .unwrap_or_else(crate::random);
    let timeout = cmd["timeoutMs"]
        .as_u64()
        .unwrap_or(300000)
        .clamp(1, 3600000);
    cmd["id"] = json!(id);
    cmd["action"] = json!(action);
    cmd["timeoutMs"] = json!(timeout);
    let (tx, rx) = oneshot::channel();
    let wire = crate::random();
    cmd["id"] = json!(wire);
    let offline = || fail(&id, "extension_not_connected", "擴充套件未連線");
    {
        let mut r = s.room.lock().unwrap();
        if r.generation != generation {
            return offline();
        }
        let Some(peer) = &r.peer else {
            return offline();
        };

        if r.pending.values().any(|(key, _)| key == &id) || r.pending.len() >= 128 {
            return fail(&id, "busy", "重複的命令編號或佇列已滿");
        }
        if peer
            .tx
            .try_send(json!({"type":"command","command":cmd}))
            .is_err()
        {
            return offline();
        }
        r.pending.insert(wire.clone(), (id.clone(), tx));
    };
    struct Pending(Shared, String);
    impl Drop for Pending {
        fn drop(&mut self) {
            self.0.room.lock().unwrap().pending.remove(&self.1);
        }
    }
    let _pending = Pending(s.clone(), wire);
    match tokio::time::timeout(Duration::from_millis(timeout), rx).await {
        Ok(Ok(mut v)) => {
            v["id"] = json!(id);
            result(v)
        }
        Ok(Err(_)) => offline(),
        Err(_) => fail(&id, "task_timeout", "等待擴充套件回應逾時"),
    }
}
async fn upgrade(
    State(s): State<Shared>,
    h: HeaderMap,
    Query(q): Query<HashMap<String, String>>,
    ws: WebSocketUpgrade,
) -> Response {
    if let Some(origin) = h.get("origin") {
        let o = origin.to_str().unwrap_or("");
        if !["moz-extension://", "chrome-extension://"].iter().any(|p| {
            o.strip_prefix(p).is_some_and(|x| {
                !x.is_empty() && x.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
            })
        }) {
            return StatusCode::FORBIDDEN.into_response();
        }
    }
    let manage = match h.get("origin").and_then(|v| v.to_str().ok()) {
        Some("chrome-extension://cnccbifloajlkjglmiojkpimjciamlpe") => true,
        Some(o) if o.starts_with("moz-extension://") => q.get("profileId").is_some_and(|id| id=="openteam-3web-local@openteam.invalid"),
        _ => false,
    };
    ws.max_message_size(32 * 1024 * 1024)
        .on_upgrade(move |socket| {
            session(
                s,
                socket, manage,
                q.get("profileId").cloned().unwrap_or("default".into()),
            )
        })
}
async fn session(s: Shared, mut socket: WebSocket, manage: bool, profile: String) {
    let (tx, mut rx) = mpsc::channel(128);
    let generation = {
        let mut r = s.room.lock().unwrap();
        if r.peer.is_some() {
            r.disconnect()
        }
        r.generation += 1;
        r.peer = Some(Peer {
            session: crate::random(),
            report_wait: false,
            tx,
            profile: json!({"profileId":profile,"connected":true,"lastSeenAt":now(),"capabilities":[]}),
            version: V::Null,
            protocol: V::Null,
        });
        r.event("extension:connected");
        r.generation
    };
    loop {
        tokio::select! {
        item=rx.recv()=>{let Some(v)=item else{break};if socket.send(Message::Text(v.to_string().into())).await.is_err(){break}},
        msg=socket.recv()=>{
        let text=match msg{Some(Ok(Message::Text(t)))=>t,Some(Ok(Message::Close(_)))|None|Some(Err(_))=>break,_=>continue};
        let Ok(mut v)=serde_json::from_str::<V>(&text) else{break};
        if v["type"]=="reportFiles" {
            if generation!=s.room.lock().unwrap().generation {break}
            let id=v["id"].take();
            let answer=tokio::task::spawn_blocking(move || {
                if !manage {return json!({"ok":false})}
                crate::reports::manage(&v).unwrap_or_else(|_|json!({"ok":false}))
            }).await.unwrap_or_else(|_|json!({"ok":false}));
            let packet=json!({"type":"reportFilesResult","id":id,"result":answer});
            if socket.send(Message::Text(packet.to_string().into())).await.is_err(){break}
            continue
        }
        let mut r=s.room.lock().unwrap();
        if generation!=r.generation{break}
        let Some(peer)=r.peer.as_mut() else{break};
        peer.profile["lastSeenAt"]=json!(now());
        if v["type"]=="hello"{
        peer.report_wait=v["reportWait"]==1;
        peer.version=v["extensionVersion"].take();peer.protocol=v["protocolVersion"].take();
        if v["profileId"].is_string(){peer.profile["profileId"]=v["profileId"].take()}
        if v["capabilities"].is_array(){peer.profile["capabilities"]=v["capabilities"].take()}
        r.event("extension:hello");
        }else if v["type"]=="result"{
        if let Some(id)=v["result"]["id"].as_str() && let Some((_,tx))=r.pending.remove(id){let _=tx.send(v["result"].take());}
        }
        }}
    }
    let mut r = s.room.lock().unwrap();
    if r.generation == generation {
        r.disconnect()
    }
}
