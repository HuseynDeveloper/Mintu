use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter};

static TYPING_PULSE_ENABLED: AtomicBool = AtomicBool::new(true);

pub fn set_typing_pulse_enabled(enabled: bool) {
    TYPING_PULSE_ENABLED.store(enabled, Ordering::Relaxed);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceEventPayload {
    pub kind: String,     // "connected" | "disconnected"
    pub name: String,
    pub category: String, // "audio" | "usb"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrightnessPayload {
    pub percent: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LockKeyPayload {
    pub key: String, // "CAPS" | "NUM"
    pub enabled: bool,
}

/// Reads the RGB pixel directly under the current Windows mouse cursor as `#RRGGBB`.
pub fn pick_cursor_color() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        unsafe {
            use windows_sys::Win32::Foundation::POINT;
            use windows_sys::Win32::Graphics::Gdi::{GetDC, GetPixel, ReleaseDC};
            use windows_sys::Win32::UI::WindowsAndMessaging::GetCursorPos;

            let mut pt = POINT { x: 0, y: 0 };
            if GetCursorPos(&mut pt) == 0 {
                return Err("GetCursorPos failed".to_string());
            }
            let hdc = GetDC(std::ptr::null_mut());
            if hdc.is_null() {
                return Err("GetDC failed".to_string());
            }
            let color = GetPixel(hdc, pt.x, pt.y);
            ReleaseDC(std::ptr::null_mut(), hdc);
            if color == u32::MAX {
                return Err("GetPixel failed".to_string());
            }
            let r = (color & 0xFF) as u8;
            let g = ((color >> 8) & 0xFF) as u8;
            let b = ((color >> 16) & 0xFF) as u8;
            return Ok(format!("#{:02X}{:02X}{:02X}", r, g, b));
        }
    }
    #[cfg(not(target_os = "windows"))]
    Err("Unsupported platform".to_string())
}

/// Captures a crisp screen crop around (cx, cy) or the current cursor as `data:image/bmp;base64,...`.
pub fn capture_screen_snippet(
    cx: Option<i32>,
    cy: Option<i32>,
    width: i32,
    height: i32,
) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        unsafe {
            use base64::Engine;
            use windows_sys::Win32::Foundation::POINT;
            use windows_sys::Win32::Graphics::Gdi::{
                BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject,
                GetDC, GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER,
                BI_RGB, DIB_RGB_COLORS, SRCCOPY,
            };
            use windows_sys::Win32::UI::WindowsAndMessaging::{
                GetCursorPos, GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
                SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
            };

            let w = width.clamp(80, 640);
            let h = height.clamp(60, 420);

            let (center_x, center_y) = match (cx, cy) {
                (Some(x), Some(y)) => (x, y),
                _ => {
                    let mut pt = POINT { x: 0, y: 0 };
                    if GetCursorPos(&mut pt) != 0 {
                        (pt.x, pt.y)
                    } else {
                        (400, 300)
                    }
                }
            };

            let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
            let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
            let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN).max(800);
            let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN).max(600);

            let src_x = (center_x - w / 2).clamp(vx, vx + vw - w);
            let src_y = (center_y - h / 2).clamp(vy, vy + vh - h);

            let hdc_screen = GetDC(std::ptr::null_mut());
            if hdc_screen.is_null() {
                return Err("GetDC failed".to_string());
            }
            let hdc_mem = CreateCompatibleDC(hdc_screen);
            let hbmp = CreateCompatibleBitmap(hdc_screen, w, h);
            if hdc_mem.is_null() || hbmp.is_null() {
                if !hbmp.is_null() { DeleteObject(hbmp as _); }
                if !hdc_mem.is_null() { DeleteDC(hdc_mem); }
                ReleaseDC(std::ptr::null_mut(), hdc_screen);
                return Err("Bitmap creation failed".to_string());
            }

            let old_obj = SelectObject(hdc_mem, hbmp as _);
            let ok = BitBlt(hdc_mem, 0, 0, w, h, hdc_screen, src_x, src_y, SRCCOPY);
            SelectObject(hdc_mem, old_obj);

            if ok == 0 {
                DeleteObject(hbmp as _);
                DeleteDC(hdc_mem);
                ReleaseDC(std::ptr::null_mut(), hdc_screen);
                return Err("BitBlt failed".to_string());
            }

            let row_stride = ((w * 3 + 3) & !3) as usize;
            let pixel_bytes_len = row_stride * (h as usize);
            let mut pixels = vec![0u8; pixel_bytes_len];

            let mut bmi: BITMAPINFO = std::mem::zeroed();
            bmi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
            bmi.bmiHeader.biWidth = w;
            bmi.bmiHeader.biHeight = h; // bottom-up standard BMP
            bmi.bmiHeader.biPlanes = 1;
            bmi.bmiHeader.biBitCount = 24;
            bmi.bmiHeader.biCompression = BI_RGB;

            let lines = GetDIBits(
                hdc_mem,
                hbmp,
                0,
                h as u32,
                pixels.as_mut_ptr() as *mut _,
                &mut bmi,
                DIB_RGB_COLORS,
            );

            DeleteObject(hbmp as _);
            DeleteDC(hdc_mem);
            ReleaseDC(std::ptr::null_mut(), hdc_screen);

            if lines == 0 {
                return Err("GetDIBits failed".to_string());
            }

            let file_size = 54 + pixel_bytes_len as u32;
            let mut bmp = Vec::with_capacity(file_size as usize);
            // 14-byte BITMAPFILEHEADER
            bmp.extend_from_slice(b"BM");
            bmp.extend_from_slice(&file_size.to_le_bytes());
            bmp.extend_from_slice(&[0u8; 4]);
            bmp.extend_from_slice(&54u32.to_le_bytes());
            // 40-byte BITMAPINFOHEADER
            bmp.extend_from_slice(&40u32.to_le_bytes());
            bmp.extend_from_slice(&w.to_le_bytes());
            bmp.extend_from_slice(&h.to_le_bytes());
            bmp.extend_from_slice(&1u16.to_le_bytes());
            bmp.extend_from_slice(&24u16.to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&(pixel_bytes_len as u32).to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&0u32.to_le_bytes());
            bmp.extend_from_slice(&pixels);

            let b64 = base64::engine::general_purpose::STANDARD.encode(&bmp);
            return Ok(format!("data:image/bmp;base64,{}", b64));
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (cx, cy, width, height);
        Err("Unsupported platform".to_string())
    }
}

#[cfg(target_os = "windows")]
fn read_laptop_brightness() -> Option<u8> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::{CloseHandle, GENERIC_READ, HANDLE, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::Storage::FileSystem::{
        FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
    };
    use windows_sys::Win32::System::IO::DeviceIoControl;

    #[link(name = "kernel32")]
    extern "system" {
        fn CreateFileW(
            lpfilename: *const u16,
            dwdesiredaccess: u32,
            dwsharemode: u32,
            lpsecurityattributes: *const std::ffi::c_void,
            dwcreationdisposition: u32,
            dwflagsandattributes: u32,
            htemplatefile: HANDLE,
        ) -> HANDLE;
    }

    #[repr(C)]
    struct DisplayBrightness {
        policy: u8,
        ac_brightness: u8,
        dc_brightness: u8,
    }

    const IOCTL_VIDEO_QUERY_DISPLAY_BRIGHTNESS: u32 = 0x0023_0498;
    let wide: Vec<u16> = OsStr::new(r"\\.\LCD")
        .encode_wide()
        .chain(Some(0))
        .collect();

    unsafe {
        let handle = CreateFileW(
            wide.as_ptr(),
            GENERIC_READ,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            std::ptr::null(),
            OPEN_EXISTING,
            0,
            std::ptr::null_mut(),
        );
        if handle == INVALID_HANDLE_VALUE || handle.is_null() {
            return None;
        }
        let mut out = DisplayBrightness {
            policy: 0,
            ac_brightness: 0,
            dc_brightness: 0,
        };
        let mut bytes_ret: u32 = 0;
        let ok = DeviceIoControl(
            handle,
            IOCTL_VIDEO_QUERY_DISPLAY_BRIGHTNESS,
            std::ptr::null(),
            0,
            &mut out as *mut _ as *mut _,
            std::mem::size_of::<DisplayBrightness>() as u32,
            &mut bytes_ret,
            std::ptr::null_mut(),
        );
        CloseHandle(handle);
        if ok != 0 {
            // Policy 1 = AC, 2 = DC; both values are usually synced to current level
            let level = if out.policy == 2 {
                out.dc_brightness
            } else {
                out.ac_brightness
            };
            Some(level.min(100))
        } else {
            None
        }
    }
}

#[cfg(target_os = "windows")]
fn query_audio_endpoint_count() -> Option<u32> {
    use windows::Win32::Media::Audio::{
        eRender, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
        let collection = enumerator
            .EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE)
            .ok()?;
        collection.GetCount().ok()
    }
}

#[cfg(target_os = "windows")]
fn query_raw_input_device_count() -> u32 {
    #[repr(C)]
    struct RawInputDeviceList {
        hdevice: *mut std::ffi::c_void,
        dwtype: u32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetRawInputDeviceList(
            prawinputdevicelist: *mut RawInputDeviceList,
            puinumdevices: *mut u32,
            cbsize: u32,
        ) -> u32;
    }

    unsafe {
        let mut count: u32 = 0;
        let _ = GetRawInputDeviceList(
            std::ptr::null_mut(),
            &mut count,
            std::mem::size_of::<RawInputDeviceList>() as u32,
        );
        count
    }
}

#[cfg(target_os = "windows")]
pub fn is_fullscreen_app_active() -> bool {
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::Graphics::Gdi::{GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTOPRIMARY};
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_RUNNING_D3D_FULL_SCREEN};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowRect,
        GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_STYLE, WS_CAPTION, WS_THICKFRAME,
    };

    unsafe {
        // 1. Direct3D exclusive fullscreen check (Never use QUNS_BUSY, which fires on normal video/browser tabs!)
        let mut state: i32 = 0;
        if SHQueryUserNotificationState(&mut state) == 0 && state == QUNS_RUNNING_D3D_FULL_SCREEN {
            return true;
        }

        // 2. Verify actual foreground window bounds against full monitor rect (e.g. F11 video or borderless fullscreen game)
        let fg = GetForegroundWindow();
        if fg.is_null() || IsWindowVisible(fg) == 0 || IsIconic(fg) != 0 {
            return false;
        }

        let mut fg_pid: u32 = 0;
        GetWindowThreadProcessId(fg, &mut fg_pid);
        if fg_pid == 0 || fg_pid == GetCurrentProcessId() {
            return false;
        }

        let mut class_buf = [0u16; 128];
        let clen = GetClassNameW(fg, class_buf.as_mut_ptr(), 128);
        let cls = String::from_utf16_lossy(&class_buf[..clen as usize]).to_lowercase();
        if cls == "progman" || cls == "workerw" || cls == "shell_traywnd" || cls == "shell_secondarytraywnd" {
            return false;
        }

        let style = GetWindowLongW(fg, GWL_STYLE) as u32;
        // Normal windows with caption + resize frame (e.g. maximized Chrome/Explorer) are NOT fullscreen
        if (style & WS_CAPTION) == WS_CAPTION && (style & WS_THICKFRAME) == WS_THICKFRAME {
            return false;
        }

        let mut wrect: RECT = std::mem::zeroed();
        if GetWindowRect(fg, &mut wrect) == 0 {
            return false;
        }

        let hmon = MonitorFromWindow(fg, MONITOR_DEFAULTTOPRIMARY);
        if hmon.is_null() {
            return false;
        }
        let mut mi: MONITORINFO = std::mem::zeroed();
        mi.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(hmon, &mut mi) == 0 {
            return false;
        }

        let mon = mi.rcMonitor;
        wrect.left <= mon.left
            && wrect.top <= mon.top
            && wrect.right >= mon.right
            && wrect.bottom >= mon.bottom
    }
}

pub fn start_system_monitors(app: AppHandle) {
    #[cfg(target_os = "windows")]
    {
        // Thread 1: Fast keyboard lock keys (Caps/Num) + Brightness + Bongo-Cat Typing Pulse
        let fast_app = app.clone();
        std::thread::spawn(move || unsafe {
            use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
                GetAsyncKeyState, GetKeyState, VK_CAPITAL, VK_NUMLOCK,
            };

            let mut last_caps = (GetKeyState(VK_CAPITAL as i32) & 1) != 0;
            let mut last_num = (GetKeyState(VK_NUMLOCK as i32) & 1) != 0;
            let mut last_brightness = read_laptop_brightness();
            let mut brightness_supported = last_brightness.is_some();
            let mut tick_count: u32 = 0;
            let mut last_pulse_ms: u128 = 0;

            loop {
                std::thread::sleep(std::time::Duration::from_millis(90));
                tick_count = tick_count.wrapping_add(1);

                // Caps Lock & Num Lock detection
                let caps = (GetKeyState(VK_CAPITAL as i32) & 1) != 0;
                if caps != last_caps {
                    last_caps = caps;
                    let _ = fast_app.emit(
                        "lock-key-changed",
                        LockKeyPayload {
                            key: "CAPS".to_string(),
                            enabled: caps,
                        },
                    );
                }
                let num = (GetKeyState(VK_NUMLOCK as i32) & 1) != 0;
                if num != last_num {
                    last_num = num;
                    let _ = fast_app.emit(
                        "lock-key-changed",
                        LockKeyPayload {
                            key: "NUM".to_string(),
                            enabled: num,
                        },
                    );
                }

                // Laptop Screen Brightness check (~every 270ms)
                if brightness_supported && tick_count % 3 == 0 {
                    if let Some(cur_b) = read_laptop_brightness() {
                        if let Some(prev_b) = last_brightness {
                            if cur_b != prev_b {
                                last_brightness = Some(cur_b);
                                let _ = fast_app.emit(
                                    "brightness-changed",
                                    BrightnessPayload { percent: cur_b },
                                );
                            }
                        } else {
                            last_brightness = Some(cur_b);
                        }
                    } else {
                        brightness_supported = false;
                    }
                }

                // Privacy-safe Bongo-Cat typing pulse (ONLY detects activity, never key identity)
                if TYPING_PULSE_ENABLED.load(Ordering::Relaxed) {
                    let mut any_pressed = false;
                    // Check A-Z (0x41..=0x5A), 0-9 (0x30..=0x39), Space (0x20), Enter (0x0D)
                    for vk in [0x20i32, 0x0Di32]
                        .into_iter()
                        .chain(0x30..=0x39)
                        .chain(0x41..=0x5A)
                    {
                        if (GetAsyncKeyState(vk) as u16 & 0x0001) != 0 {
                            any_pressed = true;
                        }
                    }
                    if any_pressed {
                        let now_ms = std::time::SystemTime::now()
                            .duration_since(std::time::UNIX_EPOCH)
                            .unwrap_or_default()
                            .as_millis();
                        if now_ms.saturating_sub(last_pulse_ms) >= 160 {
                            last_pulse_ms = now_ms;
                            let _ = fast_app.emit("typing-pulse", ());
                        }
                    }
                }
            }
        });

        // Thread 2: Audio/USB Device Plug-in + Fullscreen Auto-Hide (~every 1.2s)
        let slow_app = app;
        std::thread::spawn(move || {
            let mut last_audio_count = query_audio_endpoint_count();
            let mut last_usb_count = query_raw_input_device_count();
            let mut last_fullscreen = is_fullscreen_app_active();

            loop {
                std::thread::sleep(std::time::Duration::from_millis(1200));

                // Audio endpoint connect/disconnect (headphones, speakers, Bluetooth audio)
                if let Some(cur_audio) = query_audio_endpoint_count() {
                    if let Some(prev_audio) = last_audio_count {
                        if cur_audio != prev_audio {
                            let kind = if cur_audio > prev_audio {
                                "connected"
                            } else {
                                "disconnected"
                            };
                            let _ = slow_app.emit(
                                "device-event",
                                DeviceEventPayload {
                                    kind: kind.to_string(),
                                    name: "Audio Device".to_string(),
                                    category: "audio".to_string(),
                                },
                            );
                        }
                    }
                    last_audio_count = Some(cur_audio);
                }

                // USB / HID peripheral connect/disconnect
                let cur_usb = query_raw_input_device_count();
                if cur_usb != last_usb_count && last_usb_count > 0 {
                    let kind = if cur_usb > last_usb_count {
                        "connected"
                    } else {
                        "disconnected"
                    };
                    let _ = slow_app.emit(
                        "device-event",
                        DeviceEventPayload {
                            kind: kind.to_string(),
                            name: "USB Device".to_string(),
                            category: "usb".to_string(),
                        },
                    );
                }
                last_usb_count = cur_usb;

                // Fullscreen app detection
                let fs = is_fullscreen_app_active();
                if fs != last_fullscreen {
                    last_fullscreen = fs;
                    let _ = slow_app.emit("fullscreen-changed", fs);
                }
            }
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
    }
}
