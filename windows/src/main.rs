#![windows_subsystem = "windows"]
mod cli;
mod reports;
mod service;
mod ui;
mod waiting;
use serde_json::{Value as V, json};
use std::{env, fs, io::Write, path::PathBuf};
type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
fn random() -> String {
    let mut buf = [0u8; 32];
    getrandom::fill(&mut buf).expect("Windows RNG");
    buf.iter().map(|b| format!("{b:02x}")).collect()
}
fn port() -> u16 {
    env::var("OPENTEAM_DAEMON_PORT")
        .ok()
        .and_then(|x| x.parse().ok())
        .filter(|x| *x > 0)
        .unwrap_or(19305)
}
fn token(create: bool) -> Result<String> {
    let path = PathBuf::from(env::var_os("USERPROFILE").ok_or("USERPROFILE")?)
        .join(".openteam/control-token");
    if create && !path.exists() {
        fs::create_dir_all(path.parent().unwrap())?;
        let mut file = fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(&path)?;
        writeln!(file, "{}", random())?;
    }
    let t = fs::read_to_string(path)?.trim().to_owned();
    if t.is_empty() || !t.bytes().all(|x| x.is_ascii_graphic()) {
        return Err("權杖格式錯誤".into());
    }
    Ok(t)
}
fn main() {
    let args: Vec<_> = env::args().skip(1).collect();
    if args.is_empty() || args == ["--headless"] {
        let rt = tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .unwrap();
        let result = if args.is_empty() {
            ui::run(&rt)
        } else {
            rt.block_on(async {
                let s = service::Server::start(port(), token(true)?).await?;
                let mut rx = s.stop.subscribe();
                rx.wait_for(|x| *x).await.ok();
                Ok::<_, Box<dyn std::error::Error>>(())
            })
        };
        if let Err(e) = result {
            if args.is_empty() {
                ui::error(&e.to_string())
            }
            std::process::exit(1)
        }
        return;
    }
    unsafe {
        use windows_sys::Win32::System::Console::*;
        if GetStdHandle(STD_OUTPUT_HANDLE).is_null() {
            AttachConsole(ATTACH_PARENT_PROCESS);
        }
    }
    let v = cli::run(&args).unwrap_or_else(
        |e| json!({"ok":false,"error":{"code":"cli_error","message":e.to_string()}}),
    );
    println!("{v}");
    if v["ok"] == false {
        std::process::exit(1)
    }
}
