use super::*;
use std::{collections::HashMap, io::Read, net::TcpStream, time::Duration};
pub(crate) fn http(path: &str, body: Option<V>) -> Result<V> {
    let mut stream =
        TcpStream::connect_timeout(&([127, 0, 0, 1], port()).into(), Duration::from_secs(2))?;
    stream.set_read_timeout(Some(Duration::from_secs(310)))?;
    stream.set_write_timeout(Some(Duration::from_secs(5)))?;
    let method = if body.is_some() { "POST" } else { "GET" };
    let auth = if path == "/status" {
        String::new()
    } else {
        format!(
            "X-OpenTeam: 1\r\nAuthorization: Bearer {}\r\n",
            token(false)?
        )
    };
    let text = body.map(|v| v.to_string()).unwrap_or_default();
    write!(
        stream,
        "{method} {path} HTTP/1.0\r\nHost: 127.0.0.1:{}\r\n{auth}Content-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{text}",
        port(),
        text.len()
    )?;
    let mut response = String::new();
    stream
        .take(34 * 1024 * 1024)
        .read_to_string(&mut response)?;
    Ok(serde_json::from_str(
        response.split_once("\r\n\r\n").ok_or("無效的服務回應")?.1,
    )?)
}
fn start() -> Result<V> {
    if let Ok(status) = http("/status", None) {
        return Ok(json!({"ok":true,"alreadyRunning":true,"status":status}));
    }
    use std::process::{Command, Stdio};
    let mut child = Command::new(env::current_exe()?)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()?;
    for _ in 0..50 {
        std::thread::sleep(Duration::from_millis(80));
        if let Ok(status) = http("/status", None) {
            return Ok(json!({"ok":true,"started":true,"status":status}));
        }
        if child.try_wait()?.is_some() {
            break;
        }
    }
    Err("無法啟動 Smart Team".into())
}
fn payload(a: &[String]) -> Result<(String, V)> {
    let mut opts = HashMap::new();
    let mut pos = None;
    let mut wait = false;
    let mut args = a.iter().skip(2);
    while let Some(key) = args.next() {
        if matches!(key.as_str(), "--wait" | "--forever" | "--follow") {
            wait |= key == "--wait"
        } else if let Some(k) = key.strip_prefix("--") {
            let v = args
                .next()
                .filter(|x| !x.starts_with("--") && !x.trim().is_empty())
                .ok_or(format!("缺少 {key} 的值"))?;
            opts.insert(k, v.as_str());
        } else {
            pos = Some(key.as_str())
        }
    }
    let need = |k: &str| opts.get(k).copied().ok_or(format!("缺少 --{k}"));
    let file = || -> Result<V> {
        Ok(serde_json::from_str(
            fs::read_to_string(need("file")?)?.trim_start_matches('\u{feff}'),
        )?)
    };
    let mut action = format!("{}.{}", a[0], a[1]);
    let mut p = match action.as_str() {
        "chat.list" => V::Null,
        "chat.get" | "chat.activate" => {
            json!({"chatId":pos.or(opts.get("chat").copied()).ok_or("缺少群聊 ID")?})
        }
        "chat.create" => {
            json!({"name":need("name")?,"description":opts.get("description"),"mode":opts.get("mode")})
        }
        "chat.initialize" => json!({"chatId":need("chat")?,"waitForReady":true}),
        "role.list" => {
            action = "chat.get".into();
            json!({"chatId":need("chat")?})
        }
        "role.batch-add" => {
            action = "roles.batchAdd".into();
            let mut v = file()?;
            if v.is_array() {
                v = json!({"items":v})
            }
            if !v.is_object() {
                return Err("角色檔格式錯誤".into());
            }
            v["chatId"] = json!(need("chat")?);
            v
        }
        "task.read" | "task.wait" => json!({"chatId":need("chat")?,"messageId":need("message")?}),
        "task.post" => {
            let target = match opts.get("target").copied().unwrap_or("all").split_once(':') {
                Some(("role", id)) => json!({"roleIds":[id]}),
                Some(("name", name)) => json!({"roleNames":[name]}),
                _ => json!(opts.get("target").copied().unwrap_or("all")),
            };
            json!({"chatId":need("chat")?,"content":need("content")?,"publisherId":opts.get("publisher-id"),"requestId":opts.get("request-id"),"target":target})
        }
        "run.create-and-post" => {
            action = "run.createAndPost".into();
            let mut v = file()?;
            if !v.is_object() || !(v["options"].is_null() || v["options"].is_object()) {
                return Err("任務檔格式錯誤".into());
            }
            if wait {
                for k in [
                    "waitForReplies",
                    "waitForReady",
                    "activateChat",
                    "openTeamPage",
                ] {
                    v["options"][k] = json!(true)
                }
            }
            v
        }
        _ => return Err("未知指令".into()),
    };
    if let Some(obj) = p.as_object_mut() {
        obj.retain(|_, x| !x.is_null())
    }
    if let Some(t) = opts.get("timeout") {
        let dest = if action == "run.createAndPost" {
            &mut p["options"]
        } else {
            &mut p
        };
        dest["timeoutMs"] = json!(t.parse::<u64>()?);
    }
    Ok((action, p))
}
pub fn run(a: &[String]) -> Result<V> {
    match a[0].as_str() {
        "help" | "--help" | "-h" => {
            return Ok(
                json!({"ok":true,"commands":["doctor","daemon start|status|restart|stop|logs","chat list|get|create|activate|initialize","role list|batch-add","task post --chat ID --content TEXT [--publisher-id ID] [--target name:NAME] [--request-id ID] [--wait]","task read|wait --chat ID --message ID","task post/wait: --until all|first|name:NAME|role:ID [--forever | --timeout MS] [--follow]","task wait: --after CURSOR","run create-and-post --file FILE [--wait]"]}),
            );
        }
        "daemon" => {
            return match a.get(1).map(String::as_str) {
                Some("start") => start(),
                Some("status") => http("/status", None),
                Some("logs") => http("/logs", None),
                Some("stop") => http("/shutdown", Some(json!({}))),
                Some("restart") => {
                    if http("/status", None).is_ok() {
                        let v = http("/shutdown", Some(json!({})))?;
                        if v["ok"] != true {
                            return Ok(v);
                        }
                        for _ in 0..40 {
                            std::thread::sleep(Duration::from_millis(80));
                            if http("/status", None).is_err() {
                                break;
                            }
                        }
                    }
                    start()
                }
                _ => Err("未知服務指令".into()),
            };
        }
        "doctor" => {
            let v = start()?;
            let s = &v["status"];
            return Ok(
                json!({"ok":s["extensionConnected"],"daemon":{"reachable":s["ok"],"port":s["port"],"pid":s["pid"]},"extension":{"connected":s["extensionConnected"],"version":s["extensionVersion"],"protocolVersion":s["protocolVersion"],"profiles":s["profiles"]}}),
            );
        }
        _ => {}
    }
    if a.len() < 2 {
        return Err("缺少子命令".into());
    }
    let (action, p) = payload(a)?;
    let options = crate::waiting::Options::parse(a, &action)?;
    let started = start()?;
    if let Some(options) = options {
        return options.run(&started["status"], &action, p);
    }
    let mut cmd = json!({"id":random(),"action":action,"timeoutMs":300000});
    if action == "task.post" && a.iter().any(|x| x == "--wait") {
        cmd["waitForReport"] = json!(true);
    }
    if !p.is_null() {
        cmd["payload"] = p;
    }
    http("/command", Some(cmd))
}
