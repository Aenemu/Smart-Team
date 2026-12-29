use std::{env, fs, path::PathBuf, process::Command};
fn main() {
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    for f in ["Smart-Team.ico", "SmartTeamTray.manifest"] {
        println!("cargo:rerun-if-changed={f}");
    }
    let manifest = fs::read_to_string("SmartTeamTray.manifest").unwrap();
    fs::write(out.join("app.manifest"), manifest).unwrap();
    fs::copy("Smart-Team.ico", out.join("app.ico")).unwrap();
    fs::write(
        out.join("app.rc"),
        r#"
1 ICON "app.ico"
1 24 "app.manifest"
1 VERSIONINFO
FILEVERSION 1,5,14,0
PRODUCTVERSION 1,5,14,0
FILETYPE 1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
 BLOCK "040904B0"
 BEGIN
 VALUE "FileDescription", "Smart Team\0"
 VALUE "FileVersion", "1.5.14\0"
 VALUE "ProductName", "Smart Team\0"
 VALUE "ProductVersion", "1.5.14\0"
 END
 END
 BLOCK "VarFileInfo"
 BEGIN
 VALUE "Translation", 0x409, 1200
 END
END"#,
    )
    .unwrap();
    assert!(
        Command::new("rc.exe")
            .current_dir(&out)
            .args(["/nologo", "app.rc"])
            .status()
            .unwrap()
            .success()
    );
    println!("cargo:rustc-link-arg=/MANIFEST:NO");
    println!("cargo:rustc-link-arg={}", out.join("app.res").display());
}
