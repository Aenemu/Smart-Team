use crate::*;
use std::io;
fn root() -> Result<PathBuf> {
    Ok(
        PathBuf::from(env::var_os("USERPROFILE").ok_or("USERPROFILE")?)
            .join(".openteam")
            .join("Reports"),
    )
}
fn save(doc: &V) -> Result<PathBuf> {
    let id = doc["id"].as_str().ok_or("id")?;
    if id.len() != 36 || !id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-') {
        return Err("id".into());
    }
    let text = doc["text"]
        .as_str()
        .filter(|x| !x.is_empty() && x.len() <= 2097152)
        .ok_or("text")?;
    let dir = root()?;
    fs::create_dir_all(&dir)?;
    // Older extensions send no format. Never use a supplied name as a path.
    let ext = match doc["format"].as_str() {
        Some("md") => "md",
        None | Some("txt") => "txt",
        _ => return Err("format".into()),
    };
    let path = dir.join(format!("report-{id}.{ext}"));
    let bytes = format!("\u{feff}{text}");
    if path.exists() {
        if fs::read(&path)? == bytes.as_bytes() {
            return Ok(path);
        }
        return Err("conflict".into());
    }
    let temp = dir.join(format!("{}.tmp", random()));
    let mut f = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&temp)?;
    let outcome = (|| -> io::Result<()> {
        f.write_all(bytes.as_bytes())?;
        f.sync_all()?;
        drop(f);
        // Publish a complete file without replacing an existing report.
        use std::os::windows::ffi::OsStrExt;
        let wide = |p: &PathBuf| p.as_os_str().encode_wide().chain([0]).collect::<Vec<u16>>();
        if unsafe {
            windows_sys::Win32::Storage::FileSystem::MoveFileW(
                wide(&temp).as_ptr(),
                wide(&path).as_ptr(),
            )
        } == 0
        {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    })();
    let _ = fs::remove_file(temp);
    if let Err(err) = outcome
        && fs::read(&path).ok().as_deref() != Some(bytes.as_bytes())
    {
        return Err(err.into());
    }
    Ok(path)
}
pub async fn archive(v: &mut V) -> bool {
    let Some(docs) = v["data"]["reports"].as_array() else {
        return true;
    };
    let copies = docs.clone();
    let Ok((saved, ok)) = tokio::task::spawn_blocking(move || {
        let mut docs = copies;
        let mut ok = true;
        for doc in &mut docs {
            if !doc.is_object() {
                ok = false;
                continue;
            }
            doc.as_object_mut().unwrap().remove("localPath");
            match save(doc) {
                Ok(path) => doc["localPath"] = json!(path),
                Err(_) => {
                    ok = false;
                    doc["saveError"] = json!("無法儲存任務文件")
                }
            }
        }
        (docs, ok)
    })
    .await
    else {
        return false;
    };
    v["data"]["reports"] = V::Array(saved);
    ok
}

fn valid_report(name: &str) -> bool {
    let Some(id) = name
        .strip_prefix("report-")
        .and_then(|s| s.strip_suffix(".md").or_else(|| s.strip_suffix(".txt")))
    else {
        return false;
    };
    id.len() == 36
        && id.bytes().enumerate().all(|(i, ch)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                ch == b'-'
            } else {
                ch.is_ascii_hexdigit()
            }
        })
}
pub fn manage(req: &V) -> Result<V> {
    manage_in(root()?, req)
}
fn manage_in(dir: PathBuf, req: &V) -> Result<V> {
    use std::os::windows::fs::MetadataExt;
    let reparse = |m: &fs::Metadata| m.file_attributes() & 0x400 != 0;
    for path in dir.ancestors().take(2) {
        match fs::symlink_metadata(path) {
            Ok(m) if reparse(&m) || !m.is_dir() => return Err("unsafe directory".into()),
            Err(e) if e.kind() != io::ErrorKind::NotFound => return Err(e.into()),
            _ => {}
        }
    }
    if req["op"] == "list" {
        let mut names = Vec::new();
        if dir.try_exists()? {
            for entry in fs::read_dir(dir)? {
                let entry = entry?;
                let name = entry.file_name().to_string_lossy().into_owned();
                if valid_report(&name)
                    && entry.file_type()?.is_file()
                    && !reparse(&entry.metadata()?)
                {
                    names.push(name)
                }
            }
        }
        return Ok(json!({"ok":true,"names":names}));
    }
    if req["op"] != "delete" {
        return Err("operation".into());
    }
    let names = req["names"].as_array().ok_or("names")?;
    if names.iter().any(|n| !n.as_str().is_some_and(valid_report)) {
        return Err("invalid name".into());
    }
    for name in names {
        let path = dir.join(name.as_str().unwrap());
        match fs::symlink_metadata(&path) {
            Ok(m) if m.is_file() && !reparse(&m) => fs::remove_file(&path)?,
            Err(e) if e.kind() == io::ErrorKind::NotFound => {}
            _ => return Err("unsafe file".into()),
        }
    }
    Ok(json!({"ok":true}))
}
#[test]
fn report_cleanup() {
    let dir = env::temp_dir().join(random());
    fs::create_dir(&dir).unwrap();
    let name = "report-12345678-1234-1234-1234-123456789abc.md";
    fs::write(dir.join(name), "test").unwrap();
    fs::write(dir.join("other.txt"), "keep").unwrap();
    assert_eq!(
        manage_in(dir.clone(), &json!({"op":"list"})).unwrap()["names"],
        json!([name])
    );
    assert!(
        manage_in(
            dir.clone(),
            &json!({"op":"delete","names":[name,"../other.txt"]})
        )
        .is_err()
    );
    assert!(dir.join(name).exists());
    for _ in 0..2 {
        manage_in(dir.clone(), &json!({"op":"delete","names":[name]})).unwrap();
    }
    assert!(!dir.join(name).exists() && dir.join("other.txt").exists());
    fs::remove_file(dir.join("other.txt")).unwrap();
    fs::remove_dir(dir).unwrap();
}
