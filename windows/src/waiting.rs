use crate::{Result, V, cli::http, json, random};
use std::{
    io::{self, Write},
    time::Instant,
};

pub struct Options {
    until: String,
    after: String,
    follow: bool,
    limit: Option<u64>,
}
impl Options {
    pub fn parse(args: &[String], action: &str) -> Result<Option<Self>> {
        let has = |flag: &str| args.iter().any(|a| a == flag);
        let value = |flag: &str| {
            args.windows(2)
                .find(|pair| pair[0] == flag)
                .map(|pair| pair[1].as_str())
        };
        let follow = has("--follow");
        let forever = has("--forever");
        let extended = follow || forever || has("--until") || has("--after");
        if !extended && !(matches!(action, "task.post" | "task.wait") && has("--timeout")) {
            return Ok(None);
        }
        if !matches!(action, "task.wait" | "task.post") {
            return Err("等待選項只適用於 task post 或 task wait".into());
        }
        if has("--after") && action == "task.post" {
            return Err("續等請使用 task wait，不要再發一次任務".into());
        }
        if forever && has("--timeout") {
            return Err("--forever 與 --timeout 不能一起使用".into());
        }
        let limit = match value("--timeout") {
            Some(s) => Some(s.parse::<u64>()?),
            None if forever || follow => None,
            None => Some(240000),
        };
        if limit == Some(0) {
            return Err("等待時間須大於零，無限等待請用 --forever".into());
        }
        let until = value("--until").unwrap_or(if follow || has("--after") {
            "first"
        } else {
            "all"
        });
        if until == "all" && (follow || has("--after")) {
            return Err("逐份交件請用 --until first 或指定成員".into());
        }
        if !matches!(until, "all" | "first")
            && !until
                .split_once(':')
                .is_some_and(|(k, v)| matches!(k, "name" | "role") && !v.trim().is_empty())
        {
            return Err("請指定 --until all、first、name:名稱 或 role:ID".into());
        }
        Ok(Some(Self {
            until: until.into(),
            after: value("--after").unwrap_or("").into(),
            follow,
            limit,
        }))
    }
    pub fn run(mut self, status: &V, action: &str, mut payload: V) -> Result<V> {
        let session = status["waitSession"]
            .as_str()
            .ok_or("請啟動新版 EXE、載入 1.4.3 以上擴充套件並確認本機控制已連線")?;
        let chat = payload["chatId"].clone();
        let mut posted = V::Null;
        let message = if action == "task.post" {
            payload.as_object_mut().unwrap().remove("timeoutMs");
            payload["waitUntil"] = json!(self.until);
            let mut v = http(
                "/command",
                Some(
                    json!({"id":random(),"waitSession":session,"action":"task.post","payload":payload}),
                ),
            )?;
            if v["ok"] != true {
                return Ok(v);
            }
            posted = v["data"].take();
            if let Some(role) = posted["waitRoleId"].as_str() {
                self.until = format!("role:{role}");
            }
            posted["message"]["id"].clone()
        } else {
            payload["messageId"].clone()
        };
        if !message.is_string() {
            return Err("沒有收到任務 ID，請核對原群聊，勿重送".into());
        }
        if self.follow && !posted.is_null() {
            emit(&json!({"ok":true,"event":"posted","chatId":chat,"messageId":message}))?;
        }
        // Send exactly once. Renewal and resume only issue read-only task.wait commands.
        let start = Instant::now();
        loop {
            let left = self
                .limit
                .map(|ms| ms.saturating_sub(start.elapsed().as_millis() as u64));
            let slice = left.unwrap_or(30000).clamp(1, 30000);
            let cmd = json!({"id":random(),"action":"task.wait","waitSession":session,"timeoutMs":slice+10000,
          "payload":{"chatId":chat,"messageId":message,"until":self.until,"after":self.after,"timeoutMs":slice}});
            let mut v=http("/command",Some(cmd)).unwrap_or_else(|err|json!({"ok":false,"error":{"code":"connection_failed","message":err.to_string()}}));
            if v["ok"] != true {
                v["resume"] = json!({"chatId":chat,"messageId":message,"after":self.after,"until":self.until});
            } else {
                let data = &v["data"];
                if let Some(role) = data["waitRoleId"].as_str() {
                    self.until = format!("role:{role}")
                }
                if data["timedOut"] == true
                    && self
                        .limit
                        .is_none_or(|ms| start.elapsed().as_millis() < ms as u128)
                {
                    continue;
                }
                if self.follow && data["waitState"] == "report" && data["complete"] != true {
                    let cursor = data["cursor"].as_str().ok_or("未收到進度")?;
                    if cursor == self.after {
                        return Err("進度未更新，已停止重複讀取".into());
                    }
                    self.after = cursor.into();
                    emit(&v)?;
                    continue;
                }
            }
            if !self.follow && !posted.is_null() {
                v["posted"] = posted
            }
            return Ok(v);
        }
    }
}
fn emit(v: &V) -> Result<()> {
    let mut stdout = io::stdout().lock();
    writeln!(stdout, "{v}")?;
    stdout.flush()?;
    Ok(())
}
