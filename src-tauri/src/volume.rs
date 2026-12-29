use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct VolumeState {
    pub percent: u8,
    pub muted: bool,
}

impl Default for VolumeState {
    fn default() -> Self {
        Self {
            percent: 50,
            muted: false,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AudioSessionInfo {
    pub pid: u32,
    pub app_name: String,
    pub display_name: String,
    pub percent: u8,
    pub muted: bool,
    pub is_active: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct PrivacyState {
    pub mic_active: bool,
    pub cam_active: bool,
    pub mic_apps: Vec<String>,
    pub cam_apps: Vec<String>,
    pub mic_muted: bool,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct AudioBeatPayload {
    pub peak: f32,
    pub bass: f32,
}

#[cfg(target_os = "windows")]
mod win_audio {
    use super::{AudioSessionInfo, PrivacyState, VolumeState};
    use std::collections::HashMap;
    use windows::core::Interface;
    use windows::Win32::Media::Audio::Endpoints::{IAudioEndpointVolume, IAudioMeterInformation};
    use windows::Win32::Media::Audio::{
        eCapture, eConsole, eMultimedia, eRender, AudioSessionStateActive,
        AudioSessionStateExpired, IAudioSessionControl2, IAudioSessionManager2,
        IMMDeviceEnumerator, ISimpleAudioVolume, MMDeviceEnumerator,
    };
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
    };

    fn get_process_exe_name(pid: u32) -> String {
        if pid == 0 {
            return "System".to_string();
        }
        unsafe {
            use windows_sys::Win32::Foundation::CloseHandle;
            use windows_sys::Win32::System::Threading::{
                OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
            };
            let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if h.is_null() {
                return format!("App ({})", pid);
            }
            let mut buf = [0u16; 1024];
            let mut len = 1024u32;
            let mut out = format!("App ({})", pid);
            if QueryFullProcessImageNameW(h, 0, buf.as_mut_ptr(), &mut len) != 0 {
                let full = String::from_utf16_lossy(&buf[..len as usize]);
                if let Some(stem) = std::path::Path::new(&full)
                    .file_stem()
                    .and_then(|s| s.to_str())
                {
                    if !stem.is_empty() {
                        out = stem.to_string();
                    }
                }
            }
            CloseHandle(h);
            out
        }
    }

    fn clean_friendly_app(raw: &str) -> String {
        let lower = raw.to_lowercase();
        if lower.contains("chrome") { return "Chrome".to_string(); }
        if lower.contains("msedge") || lower == "edge" { return "Edge".to_string(); }
        if lower.contains("firefox") { return "Firefox".to_string(); }
        if lower.contains("spotify") { return "Spotify".to_string(); }
        if lower.contains("discord") { return "Discord".to_string(); }
        if lower.contains("telegram") { return "Telegram".to_string(); }
        if lower.contains("zoom") { return "Zoom".to_string(); }
        if lower.contains("teams") { return "Teams".to_string(); }
        if lower.contains("obs64") || lower.contains("obs32") { return "OBS".to_string(); }
        if lower.contains("vlc") { return "VLC".to_string(); }
        if lower.contains("code") { return "VS Code".to_string(); }
        let mut c = raw.chars();
        match c.next() {
            None => "App".to_string(),
            Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        }
    }

    fn get_endpoint_volume() -> Result<IAudioEndpointVolume, String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("MMDeviceEnumerator failed: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eConsole)
                .map_err(|e| format!("GetDefaultAudioEndpoint failed: {e}"))?;
            let endpoint: IAudioEndpointVolume = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Activate IAudioEndpointVolume failed: {e}"))?;
            Ok(endpoint)
        }
    }

    pub fn read_render_peak() -> Option<f32> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok()?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia).ok()?;
            let meter: IAudioMeterInformation = device.Activate(CLSCTX_ALL, None).ok()?;
            meter.GetPeakValue().ok().map(|v| v.clamp(0.0, 1.0))
        }
    }

    pub fn read_volume() -> Result<VolumeState, String> {
        let ep = get_endpoint_volume()?;
        unsafe {
            let scalar = ep
                .GetMasterVolumeLevelScalar()
                .map_err(|e| format!("GetMasterVolumeLevelScalar failed: {e}"))?;
            let muted = ep
                .GetMute()
                .map_err(|e| format!("GetMute failed: {e}"))?
                .as_bool();
            let pct = (scalar.clamp(0.0, 1.0) * 100.0).round() as u8;
            Ok(VolumeState {
                percent: pct,
                muted,
            })
        }
    }

    pub fn write_volume(percent: u8, muted: Option<bool>) -> Result<VolumeState, String> {
        let ep = get_endpoint_volume()?;
        unsafe {
            let clamped = percent.min(100);
            let scalar = (clamped as f32) / 100.0;
            ep.SetMasterVolumeLevelScalar(scalar, std::ptr::null())
                .map_err(|e| format!("SetMasterVolumeLevelScalar failed: {e}"))?;
            if let Some(m) = muted {
                ep.SetMute(m, std::ptr::null())
                    .map_err(|e| format!("SetMute failed: {e}"))?;
            }
            let current_muted = ep
                .GetMute()
                .map(|b| b.as_bool())
                .unwrap_or(muted.unwrap_or(false));
            Ok(VolumeState {
                percent: clamped,
                muted: current_muted,
            })
        }
    }

    pub fn list_render_sessions() -> Result<Vec<AudioSessionInfo>, String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("MMDeviceEnumerator failed: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eMultimedia)
                .map_err(|e| format!("GetDefaultAudioEndpoint failed: {e}"))?;
            let mgr: IAudioSessionManager2 = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Activate IAudioSessionManager2 failed: {e}"))?;
            let enum_sess = mgr
                .GetSessionEnumerator()
                .map_err(|e| format!("GetSessionEnumerator failed: {e}"))?;
            let count = enum_sess.GetCount().unwrap_or(0);
            let own_pid = std::process::id();

            let mut by_pid: HashMap<u32, AudioSessionInfo> = HashMap::new();

            for i in 0..count {
                let Ok(ctl) = enum_sess.GetSession(i) else { continue };
                let state = ctl.GetState().unwrap_or(AudioSessionStateExpired);
                if state == AudioSessionStateExpired {
                    continue;
                }
                let Ok(ctl2) = ctl.cast::<IAudioSessionControl2>() else { continue };
                let pid = ctl2.GetProcessId().unwrap_or(0);
                if pid == 0 || pid == own_pid {
                    continue;
                }
                let Ok(simple) = ctl.cast::<ISimpleAudioVolume>() else { continue };
                let scalar = simple.GetMasterVolume().unwrap_or(1.0);
                let muted = simple.GetMute().map(|b| b.as_bool()).unwrap_or(false);
                let raw_name = get_process_exe_name(pid);
                let friendly = clean_friendly_app(&raw_name);
                let is_active = state == AudioSessionStateActive;

                by_pid
                    .entry(pid)
                    .and_modify(|existing| {
                        if is_active {
                            existing.is_active = true;
                        }
                    })
                    .or_insert(AudioSessionInfo {
                        pid,
                        app_name: raw_name,
                        display_name: friendly,
                        percent: (scalar.clamp(0.0, 1.0) * 100.0).round() as u8,
                        muted,
                        is_active,
                    });
            }

            let mut out: Vec<AudioSessionInfo> = by_pid.into_values().collect();
            out.sort_by(|a, b| {
                b.is_active
                    .cmp(&a.is_active)
                    .then_with(|| a.display_name.cmp(&b.display_name))
            });
            Ok(out)
        }
    }

    pub fn update_app_session_volume(
        target_pid: u32,
        percent: u8,
        muted: Option<bool>,
    ) -> Result<Vec<AudioSessionInfo>, String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("MMDeviceEnumerator failed: {e}"))?;
            let device = enumerator
                .GetDefaultAudioEndpoint(eRender, eMultimedia)
                .map_err(|e| format!("GetDefaultAudioEndpoint failed: {e}"))?;
            let mgr: IAudioSessionManager2 = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Activate IAudioSessionManager2 failed: {e}"))?;
            let enum_sess = mgr
                .GetSessionEnumerator()
                .map_err(|e| format!("GetSessionEnumerator failed: {e}"))?;
            let count = enum_sess.GetCount().unwrap_or(0);
            let scalar = (percent.min(100) as f32) / 100.0;

            for i in 0..count {
                let Ok(ctl) = enum_sess.GetSession(i) else { continue };
                let Ok(ctl2) = ctl.cast::<IAudioSessionControl2>() else { continue };
                if ctl2.GetProcessId().unwrap_or(0) == target_pid {
                    if let Ok(simple) = ctl.cast::<ISimpleAudioVolume>() {
                        let _ = simple.SetMasterVolume(scalar, std::ptr::null());
                        if let Some(m) = muted {
                            let _ = simple.SetMute(m, std::ptr::null());
                        }
                    }
                }
            }
        }
        list_render_sessions()
    }

    fn read_consent_store_active_apps(capability: &str) -> Vec<String> {
        use std::ffi::OsStr;
        use std::os::windows::ffi::OsStrExt;
        use windows_sys::Win32::System::Registry::{
            RegCloseKey, RegEnumKeyExW, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER,
            KEY_READ,
        };

        fn query_qword(hkey: HKEY, val_name: &str) -> Option<u64> {
            let wname: Vec<u16> = OsStr::new(val_name).encode_wide().chain(Some(0)).collect();
            let mut val: u64 = 0;
            let mut size: u32 = std::mem::size_of::<u64>() as u32;
            let mut rtype: u32 = 0;
            let rc = unsafe {
                RegQueryValueExW(
                    hkey,
                    wname.as_ptr(),
                    std::ptr::null_mut(),
                    &mut rtype,
                    &mut val as *mut u64 as *mut u8,
                    &mut size,
                )
            };
            if rc == 0 && size == 8 {
                Some(val)
            } else {
                None
            }
        }

        fn scan_subkey(base_path: &str, out: &mut Vec<String>) {
            let wpath: Vec<u16> = OsStr::new(base_path).encode_wide().chain(Some(0)).collect();
            let mut hroot: HKEY = std::ptr::null_mut();
            if unsafe { RegOpenKeyExW(HKEY_CURRENT_USER, wpath.as_ptr(), 0, KEY_READ, &mut hroot) } != 0 {
                return;
            }
            let mut idx = 0u32;
            loop {
                let mut name_buf = [0u16; 512];
                let mut name_len = 512u32;
                let rc = unsafe {
                    RegEnumKeyExW(
                        hroot,
                        idx,
                        name_buf.as_mut_ptr(),
                        &mut name_len,
                        std::ptr::null_mut(),
                        std::ptr::null_mut(),
                        std::ptr::null_mut(),
                        std::ptr::null_mut(),
                    )
                };
                if rc != 0 {
                    break;
                }
                idx += 1;
                let subname = String::from_utf16_lossy(&name_buf[..name_len as usize]);
                if subname.eq_ignore_ascii_case("NonPackaged") {
                    scan_subkey(&format!("{}\\{}", base_path, subname), out);
                    continue;
                }
                let full_sub: Vec<u16> = OsStr::new(&subname).encode_wide().chain(Some(0)).collect();
                let mut hsub: HKEY = std::ptr::null_mut();
                if unsafe { RegOpenKeyExW(hroot, full_sub.as_ptr(), 0, KEY_READ, &mut hsub) } == 0 {
                    let start = query_qword(hsub, "LastUsedTimeStart").unwrap_or(0);
                    let stop = query_qword(hsub, "LastUsedTimeStop").unwrap_or(1);
                    if start > 0 && stop == 0 {
                        let friendly = if subname.contains('#') {
                            let file_part = subname.split('#').last().unwrap_or(&subname);
                            let stem = file_part.strip_suffix(".exe").unwrap_or(file_part);
                            clean_friendly_app(stem)
                        } else {
                            let pkg = subname.split('_').next().unwrap_or(&subname);
                            let tail = pkg.split('.').last().unwrap_or(pkg);
                            clean_friendly_app(tail)
                        };
                        if !out.contains(&friendly) {
                            out.push(friendly);
                        }
                    }
                    unsafe { RegCloseKey(hsub) };
                }
            }
            unsafe { RegCloseKey(hroot) };
        }

        let mut apps = Vec::new();
        let path = format!(
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\{}",
            capability
        );
        scan_subkey(&path, &mut apps);
        apps
    }

    pub fn read_privacy_state() -> PrivacyState {
        let mut mic_apps = read_consent_store_active_apps("microphone");
        let cam_apps = read_consent_store_active_apps("webcam");
        let mut mic_muted = false;

        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            if let Ok(enumerator) = CoCreateInstance::<_, IMMDeviceEnumerator>(&MMDeviceEnumerator, None, CLSCTX_ALL) {
                if let Ok(cap_dev) = enumerator.GetDefaultAudioEndpoint(eCapture, eConsole) {
                    if let Ok(ep) = cap_dev.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None) {
                        mic_muted = ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
                    }
                    if let Ok(mgr) = cap_dev.Activate::<IAudioSessionManager2>(CLSCTX_ALL, None) {
                        if let Ok(enum_sess) = mgr.GetSessionEnumerator() {
                            let count = enum_sess.GetCount().unwrap_or(0);
                            for i in 0..count {
                                if let Ok(ctl) = enum_sess.GetSession(i) {
                                    if ctl.GetState().unwrap_or(AudioSessionStateExpired) == AudioSessionStateActive {
                                        if let Ok(ctl2) = ctl.cast::<IAudioSessionControl2>() {
                                            let pid = ctl2.GetProcessId().unwrap_or(0);
                                            if pid != 0 {
                                                let friendly = clean_friendly_app(&get_process_exe_name(pid));
                                                if !mic_apps.contains(&friendly) {
                                                    mic_apps.push(friendly);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        PrivacyState {
            mic_active: !mic_apps.is_empty(),
            cam_active: !cam_apps.is_empty(),
            mic_apps,
            cam_apps,
            mic_muted,
        }
    }

    pub fn set_global_mic_mute(muted: Option<bool>) -> Result<bool, String> {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let enumerator: IMMDeviceEnumerator =
                CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                    .map_err(|e| format!("MMDeviceEnumerator failed: {e}"))?;
            let cap_dev = enumerator
                .GetDefaultAudioEndpoint(eCapture, eConsole)
                .map_err(|e| format!("No capture mic device: {e}"))?;
            let ep: IAudioEndpointVolume = cap_dev
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| format!("Activate mic endpoint failed: {e}"))?;
            let cur = ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
            let next = muted.unwrap_or(!cur);
            ep.SetMute(next, std::ptr::null())
                .map_err(|e| format!("SetMute mic failed: {e}"))?;
            Ok(next)
        }
    }
}

pub fn get_master_volume() -> Result<VolumeState, String> {
    #[cfg(target_os = "windows")]
    {
        win_audio::read_volume()
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(VolumeState::default())
    }
}

pub fn set_master_volume(percent: u8, muted: Option<bool>) -> Result<VolumeState, String> {
    #[cfg(target_os = "windows")]
    {
        win_audio::write_volume(percent, muted)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(VolumeState {
            percent: percent.min(100),
            muted: muted.unwrap_or(false),
        })
    }
}

pub fn get_audio_sessions() -> Result<Vec<AudioSessionInfo>, String> {
    #[cfg(target_os = "windows")]
    {
        win_audio::list_render_sessions()
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(Vec::new())
    }
}

pub fn set_app_volume(pid: u32, percent: u8, muted: Option<bool>) -> Result<Vec<AudioSessionInfo>, String> {
    #[cfg(target_os = "windows")]
    {
        win_audio::update_app_session_volume(pid, percent, muted)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (pid, percent, muted);
        Ok(Vec::new())
    }
}

pub fn get_privacy_state() -> PrivacyState {
    #[cfg(target_os = "windows")]
    {
        win_audio::read_privacy_state()
    }
    #[cfg(not(target_os = "windows"))]
    {
        PrivacyState::default()
    }
}

pub fn toggle_global_mic_mute(muted: Option<bool>) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        win_audio::set_global_mic_mute(muted)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(muted.unwrap_or(false))
    }
}

pub fn start_volume_monitor(app: AppHandle) {
    #[cfg(target_os = "windows")]
    {
        // 1. Master Volume Monitor
        let vol_app = app.clone();
        std::thread::spawn(move || {
            let mut last = get_master_volume().ok();
            loop {
                std::thread::sleep(std::time::Duration::from_millis(140));
                if let Ok(current) = get_master_volume() {
                    if let Some(prev) = last {
                        if prev != current {
                            last = Some(current);
                            let _ = vol_app.emit("volume-changed", current);
                        }
                    } else {
                        last = Some(current);
                    }
                }
            }
        });

        // 2. Real-time WASAPI Peak / Beat Emitter (~22Hz when active, ~4Hz when silent)
        let beat_app = app.clone();
        std::thread::spawn(move || {
            let mut prev_peak: f32 = 0.0;
            let mut silent_ticks: u32 = 0;
            loop {
                let peak = win_audio::read_render_peak().unwrap_or(0.0);
                if peak > 0.015 {
                    silent_ticks = 0;
                    // Smooth exponential follow + transient bass emphasis
                    let smooth = prev_peak * 0.42 + peak * 0.58;
                    let bass = (peak - prev_peak).max(0.0) * 1.8 + smooth * 0.7;
                    prev_peak = smooth;
                    let _ = beat_app.emit(
                        "audio-beat-level",
                        AudioBeatPayload {
                            peak: smooth.clamp(0.0, 1.0),
                            bass: bass.clamp(0.0, 1.0),
                        },
                    );
                    std::thread::sleep(std::time::Duration::from_millis(45));
                } else {
                    if silent_ticks == 0 && prev_peak > 0.0 {
                        prev_peak = 0.0;
                        let _ = beat_app.emit("audio-beat-level", AudioBeatPayload { peak: 0.0, bass: 0.0 });
                    }
                    silent_ticks = silent_ticks.saturating_add(1);
                    std::thread::sleep(std::time::Duration::from_millis(240));
                }
            }
        });

        // 3. Camera & Microphone Privacy Guard Monitor
        std::thread::spawn(move || {
            let mut last_priv = get_privacy_state();
            let _ = app.emit("privacy-state-changed", &last_priv);
            loop {
                std::thread::sleep(std::time::Duration::from_millis(1100));
                let cur = get_privacy_state();
                if cur != last_priv {
                    last_priv = cur.clone();
                    let _ = app.emit("privacy-state-changed", cur);
                }
            }
        });
    }
}
