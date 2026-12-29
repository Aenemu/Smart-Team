use super::*;
use std::{
    cell::{Cell, RefCell},
    ptr::{null, null_mut},
    sync::Arc,
};
use windows_sys::Win32::{
    Foundation::*,
    Graphics::Gdi::*,
    System::{LibraryLoader::GetModuleHandleW, Threading::CreateMutexW},
    UI::{
        HiDpi::GetDpiForWindow, Input::KeyboardAndMouse::SetFocus, Shell::*, WindowsAndMessaging::*,
    },
};
const TRAY: u32 = WM_APP + 1;
const TOP: [i32; 4] = [4, 32, 69, 106];
thread_local! {
 static OWNER:Cell<HWND>=const{Cell::new(null_mut())};
 static MENU:Cell<HWND>=const{Cell::new(null_mut())};
 static HOVER:Cell<i32>=const{Cell::new(-1)};
 static READY:Cell<bool>=const{Cell::new(false)};
 static TASKBAR:Cell<u32>=const{Cell::new(u32::MAX)};
 static RESTART:Cell<bool>=const{Cell::new(false)};
 static SERVER:RefCell<Option<Arc<service::Server>>>=const{RefCell::new(None)};
}
fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}
pub fn error(s: &str) {
    unsafe {
        MessageBoxW(
            null_mut(),
            wide(s).as_ptr(),
            wide("Smart Team").as_ptr(),
            MB_ICONERROR,
        );
    }
}
fn label() -> &'static str {
    if READY.get() {
        "已連線"
    } else {
        "等待擴充套件連線"
    }
}
fn icon(h: HWND, op: u32) {
    unsafe {
        let mut n = NOTIFYICONDATAW {
            cbSize: size_of::<NOTIFYICONDATAW>() as u32,
            hWnd: h,
            uID: 1,
            uFlags: NIF_ICON | NIF_MESSAGE | NIF_TIP,
            uCallbackMessage: TRAY,
            hIcon: LoadIconW(GetModuleHandleW(null()), 1usize as _),
            ..Default::default()
        };
        let tip = wide(&format!("Smart Team · {}", label()));
        n.szTip[..tip.len()].copy_from_slice(&tip);
        Shell_NotifyIconW(op, &n);
    }
}
fn px(h: HWND, n: i32) -> i32 {
    (n * unsafe { GetDpiForWindow(h) } as i32 + 48) / 96
}
fn hit(h: HWND, y: i32) -> i32 {
    TOP.iter()
        .position(|&t| y >= px(h, t) && y < px(h, t + 28))
        .map_or(-1, |i| i as i32)
}
fn draw(h: HWND) {
    unsafe {
        let mut ps = PAINTSTRUCT::default();
        let dc = BeginPaint(h, &mut ps);
        let mut r = RECT::default();
        GetClientRect(h, &mut r);
        let menu = h == MENU.get();
        let p = |n| px(h, n);
        let fill = |x, y, w, ht, d, color| {
            let b = CreateSolidBrush(color);
            let old = SelectObject(dc, b);
            let pen = SelectObject(dc, GetStockObject(NULL_PEN));
            RoundRect(dc, p(x), p(y), p(x + w) + 1, p(y + ht) + 1, p(d), p(d));
            SelectObject(dc, old);
            SelectObject(dc, pen);
            DeleteObject(b);
        };
        let text = |s: &str, x, y, w, ht, size, weight, color| {
            let font = CreateFontW(
                -p(size),
                0,
                0,
                0,
                weight,
                0,
                0,
                0,
                DEFAULT_CHARSET as _,
                0,
                0,
                CLEARTYPE_QUALITY as _,
                0,
                wide("Microsoft JhengHei UI").as_ptr(),
            );
            let old = SelectObject(dc, font);
            SetTextColor(dc, color);
            SetBkMode(dc, TRANSPARENT as _);
            let mut rect = RECT {
                left: p(x),
                top: p(y),
                right: p(x + w),
                bottom: p(y + ht),
            };
            DrawTextW(
                dc,
                wide(s).as_ptr(),
                -1,
                &mut rect,
                DT_SINGLELINE | DT_VCENTER | DT_NOPREFIX | DT_END_ELLIPSIS,
            );
            SelectObject(dc, old);
            DeleteObject(font);
        };
        let tone = if READY.get() { 0x719822 } else { 0x2a8ac8 };
        FillRect(dc, &r, GetSysColorBrush(COLOR_WINDOW));
        if menu {
            fill(0, 0, 220, 138, 12, 0xdedede);
            fill(1, 1, 218, 136, 12, 0xf9f9f9);
            for (i, name) in [label(), "查看狀態", "重新啟動", "停止並退出"]
                .iter()
                .enumerate()
            {
                let y = TOP[i];
                if i as i32 == HOVER.get() {
                    fill(5, y + 1, 210, 26, 8, 0xededed)
                }
                text(name, 42, y, 171, 28, 14, 400, 0x1c1c1c);
            }
            for y in [64, 101] {
                fill(10, y, 200, 1, 0, 0xdddddd)
            }
            fill(16, 14, 8, 8, 8, tone);
        } else {
            fill(22, 29, 11, 11, 11, tone);
            text(label(), 42, 21, 290, 26, 16, 700, 0x181818);
            text(
                &format!("127.0.0.1:{}", port()),
                42,
                49,
                290,
                22,
                14,
                400,
                0x6e645d,
            );
        }
        EndPaint(h, &ps);
    }
}
fn popup() {
    unsafe {
        let m = MENU.get();
        let mut pt = POINT::default();
        GetCursorPos(&mut pt);
        let mut info = MONITORINFO {
            cbSize: size_of::<MONITORINFO>() as _,
            ..Default::default()
        };
        GetMonitorInfoW(MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST), &mut info);
        let r = info.rcWork;
        SetWindowPos(
            m,
            HWND_TOPMOST,
            pt.x,
            pt.y,
            0,
            0,
            SWP_NOSIZE | SWP_NOACTIVATE,
        );
        let (w, ht) = (px(m, 220), px(m, 138));
        let d = px(m, 12);
        SetWindowRgn(m, CreateRoundRectRgn(0, 0, w + 1, ht + 1, d, d), 1);
        HOVER.set(-1);
        SetWindowPos(
            m,
            HWND_TOPMOST,
            (pt.x - w / 2).min(r.right - w).max(r.left),
            (pt.y - ht).min(r.bottom - ht).max(r.top),
            w,
            ht,
            SWP_SHOWWINDOW,
        );
        SetForegroundWindow(m);
        SetFocus(m);
        InvalidateRect(m, null(), 0);
    }
}
fn act(i: i32) {
    unsafe {
        ShowWindow(MENU.get(), SW_HIDE);
        let h = OWNER.get();
        match i {
            0 | 1 => {
                ShowWindow(h, SW_SHOWNORMAL);
                SetForegroundWindow(h);
            }
            2 => {
                RESTART.set(true);
                PostQuitMessage(0);
            }
            3 => PostQuitMessage(0),
            _ => {}
        }
    }
}
unsafe extern "system" fn proc(h: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    unsafe {
        let menu = h == MENU.get();
        match msg {
            WM_PAINT => draw(h),
            WM_CLOSE => {
                ShowWindow(h, SW_HIDE);
            }
            WM_KILLFOCUS if menu => {
                ShowWindow(h, SW_HIDE);
            }
            WM_MOUSEMOVE if menu => {
                let i = hit(h, (l >> 16) as i16 as i32);
                if HOVER.replace(i) != i {
                    InvalidateRect(h, null(), 0);
                }
            }
            WM_LBUTTONUP if menu => act(hit(h, (l >> 16) as i16 as i32)),
            WM_KEYDOWN if menu => match w {
                27 => act(-1),
                13 => act(HOVER.get()),
                38 | 40 => {
                    HOVER.set(if w == 40 {
                        (HOVER.get() + 1) % 4
                    } else {
                        (HOVER.get().max(0) + 3) % 4
                    });
                    InvalidateRect(h, null(), 0);
                }
                _ => {}
            },
            WM_KEYDOWN if w == 27 => {
                ShowWindow(h, SW_HIDE);
            }
            TRAY => match l as u32 {
                WM_RBUTTONUP => popup(),
                WM_LBUTTONDBLCLK => act(1),
                _ => {}
            },
            WM_TIMER => {
                let s = SERVER.with_borrow(|s| s.clone());
                if let Some(s) = s {
                    if *s.stop.borrow() {
                        PostQuitMessage(0)
                    }
                    let ready = s.connected();
                    if READY.replace(ready) != ready {
                        icon(h, NIM_MODIFY);
                        InvalidateRect(h, null(), 0);
                        InvalidateRect(MENU.get(), null(), 0);
                    }
                }
            }
            WM_DPICHANGED if !menu && l != 0 => {
                let r = &*(l as *const RECT);
                SetWindowPos(
                    h,
                    null_mut(),
                    r.left,
                    r.top,
                    r.right - r.left,
                    r.bottom - r.top,
                    SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
            _ if msg == TASKBAR.get() && !menu => icon(h, NIM_ADD),
            _ => return DefWindowProcW(h, msg, w, l),
        }
        0
    }
}
pub fn run(rt: &tokio::runtime::Runtime) -> Result<()> {
    unsafe {
        let guard = CreateMutexW(
            null(),
            0,
            wide(&format!("Local\\SmartTeamPublicTray-{}", port())).as_ptr(),
        );
        if guard.is_null() {
            return Err(std::io::Error::last_os_error().into());
        }
        if GetLastError() == ERROR_ALREADY_EXISTS {
            return Err("Smart Team 已在通知區執行。".into());
        }
        let inst = GetModuleHandleW(null());
        let class = wide("SmartTeamTrayRust");
        let wc = WNDCLASSW {
            lpfnWndProc: Some(proc),
            hInstance: inst,
            lpszClassName: class.as_ptr(),
            hCursor: LoadCursorW(null_mut(), IDC_ARROW),
            hIcon: LoadIconW(inst, 1usize as _),
            ..Default::default()
        };
        if RegisterClassW(&wc) == 0 {
            return Err(std::io::Error::last_os_error().into());
        }
        let create = |ex_style, style, owner| {
            CreateWindowExW(
                ex_style,
                class.as_ptr(),
                wide("Smart Team").as_ptr(),
                style,
                0,
                0,
                100,
                100,
                owner,
                null_mut(),
                inst,
                null(),
            )
        };
        // A hidden owner keeps the dialog off the taskbar without a small tool caption.
        let host = create(WS_EX_TOOLWINDOW, WS_POPUP, null_mut());
        let h = create(WS_EX_DLGMODALFRAME, WS_CAPTION | WS_SYSMENU, host);
        let m = create(WS_EX_TOOLWINDOW, WS_POPUP, null_mut());
        if host.is_null() || h.is_null() || m.is_null() {
            return Err(std::io::Error::last_os_error().into());
        }
        OWNER.set(h);
        MENU.set(m);
        let (w, ht) = (px(h, 360), px(h, 134));
        SetWindowPos(
            h,
            null_mut(),
            (GetSystemMetrics(SM_CXSCREEN) - w) / 2,
            (GetSystemMetrics(SM_CYSCREEN) - ht) / 2,
            w,
            ht,
            SWP_NOZORDER | SWP_NOACTIVATE,
        );
        TASKBAR.set(RegisterWindowMessageW(wide("TaskbarCreated").as_ptr()));
        SetTimer(h, 1, 400, None);
        loop {
            let s = rt
                .block_on(service::Server::start(port(), token(true)?))
                .map_err(|e| {
                    if e.kind() == std::io::ErrorKind::AddrInUse {
                        format!("連接埠 {} 使用中，請先退出舊版。", port())
                    } else {
                        e.to_string()
                    }
                })?;
            SERVER.set(Some(s.clone()));
            READY.set(false);
            icon(h, NIM_ADD);
            let mut msg = MSG::default();
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            icon(h, NIM_DELETE);
            SERVER.set(None);
            s.close();
            if !RESTART.replace(false) {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(150));
            InvalidateRect(h, null(), 0);
        }
        DestroyWindow(m);
        DestroyWindow(h);
        DestroyWindow(host);
        CloseHandle(guard);
        Ok(())
    }
}
