use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HardwareInfo {
    pub total_ram_mb: u64,
    pub available_ram_mb: u64,
    pub cpu_cores: usize,
    pub free_disk_mb: u64,
    pub gpu_name: Option<String>,
    pub recommended_tier: String,
}

pub fn detect_hardware(models_dir: &std::path::Path) -> HardwareInfo {
    let cpu_cores = std::thread::available_parallelism()
        .map(|p| p.get())
        .unwrap_or(4);

    let mut total_ram_mb: u64 = 8192;
    let mut available_ram_mb: u64 = 4096;
    let mut free_disk_mb: u64 = 10240;
    let gpu_name: Option<String> = None;

    #[cfg(target_os = "windows")]
    unsafe {
        use std::mem::zeroed;
        use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
        use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

        // 1. RAM detection
        let mut mem_status: MEMORYSTATUSEX = zeroed();
        mem_status.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        if GlobalMemoryStatusEx(&mut mem_status) != 0 {
            total_ram_mb = mem_status.ullTotalPhys / (1024 * 1024);
            available_ram_mb = mem_status.ullAvailPhys / (1024 * 1024);
        }

        // 2. Disk space detection
        let _ = std::fs::create_dir_all(models_dir);
        let path_str = models_dir.to_string_lossy();
        let mut wide_path: Vec<u16> = path_str.encode_utf16().collect();
        wide_path.push(0);

        let mut free_bytes_avail: u64 = 0;
        let mut total_bytes: u64 = 0;
        let mut total_free_bytes: u64 = 0;

        if GetDiskFreeSpaceExW(
            wide_path.as_ptr(),
            &mut free_bytes_avail,
            &mut total_bytes,
            &mut total_free_bytes,
        ) != 0
        {
            free_disk_mb = free_bytes_avail / (1024 * 1024);
        } else {
            // Fallback to drive root if models dir doesn't exist yet
            let drive_prefix = if path_str.len() >= 2 && path_str.as_bytes()[1] == b':' {
                format!("{}:\\\0", &path_str[0..1])
            } else {
                "C:\\\0".to_string()
            };
            let drive_root: Vec<u16> = drive_prefix.encode_utf16().collect();
            if GetDiskFreeSpaceExW(
                drive_root.as_ptr(),
                &mut free_bytes_avail,
                &mut total_bytes,
                &mut total_free_bytes,
            ) != 0
            {
                free_disk_mb = free_bytes_avail / (1024 * 1024);
            }
        }
    }

    // Determine recommended tier based on RAM
    let recommended_tier = if total_ram_mb < 5000 {
        "very-low".to_string() // e.g. 4GB devices -> Qwen 0.5B
    } else if total_ram_mb < 9000 {
        "low".to_string()      // e.g. 8GB devices -> Qwen 1.5B
    } else if total_ram_mb < 17000 {
        "medium".to_string()   // e.g. 16GB devices -> Qwen 3B
    } else {
        "high".to_string()     // e.g. 32GB+ devices -> Qwen 7B
    };

    HardwareInfo {
        total_ram_mb,
        available_ram_mb,
        cpu_cores,
        free_disk_mb,
        gpu_name,
        recommended_tier,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiskDriveInfo {
    pub drive_letter: String,
    pub total_mb: u64,
    pub free_mb: u64,
    pub is_selected: bool,
}

pub fn get_available_disks(current_models_dir: &std::path::Path) -> Vec<DiskDriveInfo> {
    let mut drives = Vec::new();

    #[cfg(target_os = "windows")]
    unsafe {
        use windows_sys::Win32::Storage::FileSystem::{
            GetDiskFreeSpaceExW, GetDriveTypeW, GetLogicalDriveStringsW,
        };
        const DRIVE_REMOVABLE: u32 = 2;
        const DRIVE_FIXED: u32 = 3;

        let mut buffer = [0u16; 512];
        let len = GetLogicalDriveStringsW(buffer.len() as u32, buffer.as_mut_ptr());
        if len > 0 && (len as usize) < buffer.len() {
            let current_upper = current_models_dir.to_string_lossy().to_uppercase();
            let mut start = 0;
            for i in 0..(len as usize) {
                if buffer[i] == 0 {
                    if start < i {
                        let drive_slice = &buffer[start..i];
                        let drive_str = String::from_utf16_lossy(drive_slice);
                        let mut drive_null = drive_slice.to_vec();
                        drive_null.push(0);

                        let drive_type = GetDriveTypeW(drive_null.as_ptr());
                        if drive_type == DRIVE_FIXED || drive_type == DRIVE_REMOVABLE {
                            let mut free_bytes: u64 = 0;
                            let mut total_bytes: u64 = 0;
                            let mut total_free: u64 = 0;
                            if GetDiskFreeSpaceExW(
                                drive_null.as_ptr(),
                                &mut free_bytes,
                                &mut total_bytes,
                                &mut total_free,
                            ) != 0 {
                                let drive_prefix = drive_str.trim_end_matches('\\').to_uppercase();
                                let is_selected = current_upper.starts_with(&drive_prefix);
                                drives.push(DiskDriveInfo {
                                    drive_letter: drive_str,
                                    total_mb: total_bytes / (1024 * 1024),
                                    free_mb: free_bytes / (1024 * 1024),
                                    is_selected,
                                });
                            }
                        }
                    }
                    start = i + 1;
                }
            }
        }
    }

    if drives.is_empty() {
        drives.push(DiskDriveInfo {
            drive_letter: "C:\\".to_string(),
            total_mb: 120_000,
            free_mb: 10_000,
            is_selected: true,
        });
    }

    drives
}

use std::sync::Mutex;
use std::time::Instant;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SystemStatus {
    pub battery_percent: Option<u8>,
    pub is_charging: Option<bool>,
    pub has_battery: bool,
    pub cpu_percent: u8,
    pub ram_percent: u8,
    pub ram_free_mb: u64,
    pub ram_total_mb: u64,
    pub disk_free_gb: f64,
    pub disk_total_gb: f64,
    pub network_connected: bool,
    pub network_down_kbps: f64,
    pub network_up_kbps: f64,
    pub ping_ms: Option<u32>,
}

static PING_CACHE_MS: std::sync::atomic::AtomicI32 = std::sync::atomic::AtomicI32::new(-1);
static PING_THREAD_STARTED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

fn ensure_ping_probe_started() {
    if PING_THREAD_STARTED.swap(true, std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    std::thread::spawn(|| {
        let targets = ["1.1.1.1:443", "8.8.8.8:53"];
        loop {
            let mut measured: i32 = -1;
            for addr_str in &targets {
                if let Ok(addr) = addr_str.parse::<std::net::SocketAddr>() {
                    let t0 = Instant::now();
                    if std::net::TcpStream::connect_timeout(&addr, std::time::Duration::from_millis(900)).is_ok() {
                        measured = (t0.elapsed().as_millis() as i32).max(1);
                        break;
                    }
                }
            }
            PING_CACHE_MS.store(measured, std::sync::atomic::Ordering::Relaxed);
            std::thread::sleep(std::time::Duration::from_secs(6));
        }
    });
}

#[derive(Copy, Clone)]
struct PrevCpuSample {
    idle: u64,
    kernel: u64,
    user: u64,
}

static PREV_CPU: Mutex<Option<PrevCpuSample>> = Mutex::new(None);

#[derive(Copy, Clone)]
struct PrevNetSample {
    in_bytes: u64,
    out_bytes: u64,
    timestamp: Instant,
}

static PREV_NET: Mutex<Option<PrevNetSample>> = Mutex::new(None);

#[cfg(target_os = "windows")]
#[repr(C)]
struct SYSTEM_POWER_STATUS {
    ac_line_status: u8,
    battery_flag: u8,
    battery_life_percent: u8,
    system_status_flag: u8,
    battery_life_time: u32,
    battery_full_life_time: u32,
}

#[cfg(target_os = "windows")]
#[repr(C)]
#[derive(Copy, Clone, Default)]
struct FILETIME {
    dw_low_date_time: u32,
    dw_high_date_time: u32,
}

#[cfg(target_os = "windows")]
extern "system" {
    fn GetSystemPowerStatus(lpSystemPowerStatus: *mut SYSTEM_POWER_STATUS) -> i32;
    fn GetSystemTimes(
        lpIdleTime: *mut FILETIME,
        lpKernelTime: *mut FILETIME,
        lpUserTime: *mut FILETIME,
    ) -> i32;
}

#[cfg(target_os = "windows")]
fn filetime_to_u64(ft: FILETIME) -> u64 {
    ((ft.dw_high_date_time as u64) << 32) | (ft.dw_low_date_time as u64)
}

pub fn get_system_status() -> SystemStatus {
    let mut battery_percent: Option<u8> = None;
    let mut is_charging: Option<bool> = None;
    let mut has_battery = false;
    let mut cpu_percent = 0u8;
    let mut ram_percent = 0u8;
    let mut ram_free_mb = 0u64;
    let mut ram_total_mb = 0u64;
    let mut disk_free_gb = 0.0;
    let mut disk_total_gb = 0.0;
    let mut network_connected = true;
    let mut network_down_kbps = 0.0;
    let mut network_up_kbps = 0.0;

    #[cfg(target_os = "windows")]
    unsafe {
        use std::mem::zeroed;
        use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
        use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

        // 1. Battery via GetSystemPowerStatus
        let mut pwr: SYSTEM_POWER_STATUS = zeroed();
        if GetSystemPowerStatus(&mut pwr) != 0 {
            if pwr.battery_flag != 128 && pwr.battery_flag != 255 && pwr.battery_life_percent <= 100 {
                has_battery = true;
                battery_percent = Some(pwr.battery_life_percent);
                is_charging = Some(pwr.ac_line_status == 1);
            }
        }

        // 2. CPU load via GetSystemTimes delta
        let mut idle_ft = FILETIME::default();
        let mut kernel_ft = FILETIME::default();
        let mut user_ft = FILETIME::default();
        if GetSystemTimes(&mut idle_ft, &mut kernel_ft, &mut user_ft) != 0 {
            let idle = filetime_to_u64(idle_ft);
            let kernel = filetime_to_u64(kernel_ft);
            let user = filetime_to_u64(user_ft);

            if let Ok(mut lock) = PREV_CPU.lock() {
                if let Some(prev) = *lock {
                    let kernel_delta = kernel.saturating_sub(prev.kernel);
                    let user_delta = user.saturating_sub(prev.user);
                    let idle_delta = idle.saturating_sub(prev.idle);
                    let total = kernel_delta + user_delta;
                    if total > 0 {
                        let used = total.saturating_sub(idle_delta);
                        cpu_percent = ((used as f64 / total as f64) * 100.0).round().clamp(0.0, 100.0) as u8;
                    }
                }
                *lock = Some(PrevCpuSample { idle, kernel, user });
            }
        }

        // 3. RAM via GlobalMemoryStatusEx
        let mut mem: MEMORYSTATUSEX = zeroed();
        mem.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        if GlobalMemoryStatusEx(&mut mem) != 0 {
            ram_percent = mem.dwMemoryLoad.min(100) as u8;
            ram_total_mb = mem.ullTotalPhys / (1024 * 1024);
            ram_free_mb = mem.ullAvailPhys / (1024 * 1024);
        }

        // 4. Disk (C:\ drive)
        let drive: Vec<u16> = "C:\\\0".encode_utf16().collect();
        let mut free_avail: u64 = 0;
        let mut total_bytes: u64 = 0;
        let mut total_free: u64 = 0;
        if GetDiskFreeSpaceExW(drive.as_ptr(), &mut free_avail, &mut total_bytes, &mut total_free) != 0 {
            disk_free_gb = (free_avail as f64) / (1024.0 * 1024.0 * 1024.0);
            disk_total_gb = (total_bytes as f64) / (1024.0 * 1024.0 * 1024.0);
        }

        // 5. Network throughput & status via GetIfTable2 (64-bit MIB_IF_ROW2, no raw byte offsets)
        use windows_sys::Win32::NetworkManagement::IpHelper::{FreeMibTable, GetIfTable2, MIB_IF_TABLE2};
        use windows_sys::Win32::NetworkManagement::Ndis::{IfOperStatusUp, MediaConnectStateConnected};

        let mut table_ptr: *mut MIB_IF_TABLE2 = std::ptr::null_mut();
        if GetIfTable2(&mut table_ptr) == 0 && !table_ptr.is_null() {
            let num_entries = (*table_ptr).NumEntries as usize;
            let rows = std::slice::from_raw_parts((*table_ptr).Table.as_ptr(), num_entries);

            let mut total_in = 0u64;
            let mut total_out = 0u64;
            let mut any_connected = false;

            for row in rows {
                // Skip loopback (24) and software tunnel (131) unless needed; track Wi-Fi (71), Ethernet (6), etc.
                if row.Type == 24 || row.Type == 131 {
                    continue;
                }
                let is_hw = (row.InterfaceAndOperStatusFlags._bitfield & 0x01) != 0;
                let is_up = row.OperStatus == IfOperStatusUp
                    || row.MediaConnectState == MediaConnectStateConnected;
                if is_up && (is_hw || row.Type == 71 || row.Type == 6) {
                    any_connected = true;
                    total_in = total_in.saturating_add(row.InOctets);
                    total_out = total_out.saturating_add(row.OutOctets);
                }
            }
            FreeMibTable(table_ptr as *const core::ffi::c_void);

            if !any_connected && PING_CACHE_MS.load(std::sync::atomic::Ordering::Relaxed) >= 0 {
                any_connected = true;
            }
            network_connected = any_connected;

            let now = Instant::now();
            if let Ok(mut lock) = PREV_NET.lock() {
                if let Some(prev) = *lock {
                    let elapsed_sec = now.duration_since(prev.timestamp).as_secs_f64();
                    if elapsed_sec > 0.1 {
                        let in_delta = total_in.saturating_sub(prev.in_bytes);
                        let out_delta = total_out.saturating_sub(prev.out_bytes);
                        network_down_kbps = ((in_delta as f64) / 1024.0 / elapsed_sec).max(0.0);
                        network_up_kbps = ((out_delta as f64) / 1024.0 / elapsed_sec).max(0.0);
                    }
                }
                *lock = Some(PrevNetSample {
                    in_bytes: total_in,
                    out_bytes: total_out,
                    timestamp: now,
                });
            }
        }
    }

    ensure_ping_probe_started();
    let ping_raw = PING_CACHE_MS.load(std::sync::atomic::Ordering::Relaxed);
    if !network_connected && ping_raw >= 0 {
        network_connected = true;
    }
    let ping_ms = if network_connected && ping_raw >= 0 { Some(ping_raw as u32) } else { None };

    SystemStatus {
        battery_percent,
        is_charging,
        has_battery,
        cpu_percent,
        ram_percent,
        ram_free_mb,
        ram_total_mb,
        disk_free_gb,
        disk_total_gb,
        network_connected,
        network_down_kbps,
        network_up_kbps,
        ping_ms,
    }
}

