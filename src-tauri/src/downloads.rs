use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::PathBuf;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadCompletedPayload {
    pub name: String,
    pub path: String,
    pub size_bytes: u64,
    pub ext: String,
}

fn resolve_downloads_dir() -> Option<PathBuf> {
    #[cfg(target_os = "windows")]
    {
        if let Some(up) = std::env::var_os("USERPROFILE") {
            let p = PathBuf::from(up).join("Downloads");
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    if let Some(home) = std::env::var_os("HOME") {
        let p = PathBuf::from(home).join("Downloads");
        if p.is_dir() {
            return Some(p);
        }
    }
    None
}

fn is_partial_download(name_lower: &str) -> bool {
    name_lower.ends_with(".crdownload")
        || name_lower.ends_with(".part")
        || name_lower.ends_with(".tmp")
        || name_lower.ends_with(".opdownload")
        || name_lower.ends_with(".download")
        || name_lower.starts_with('.')
        || name_lower == "desktop.ini"
}

pub fn start_downloads_watcher(app: AppHandle) {
    let Some(dir) = resolve_downloads_dir() else {
        return;
    };

    std::thread::spawn(move || {
        let mut known: HashSet<String> = HashSet::new();
        if let Ok(entries) = std::fs::read_dir(&dir) {
            for ent in entries.flatten() {
                if let Some(name) = ent.file_name().to_str() {
                    known.insert(name.to_string());
                }
            }
        }

        loop {
            std::thread::sleep(Duration::from_millis(2800));
            let Ok(entries) = std::fs::read_dir(&dir) else {
                continue;
            };
            for ent in entries.flatten() {
                let path = ent.path();
                if !path.is_file() {
                    continue;
                }
                let Some(name) = ent.file_name().to_str().map(|s| s.to_string()) else {
                    continue;
                };
                if known.contains(&name) {
                    continue;
                }
                let lower = name.to_lowercase();
                if is_partial_download(&lower) {
                    continue;
                }
                let Ok(meta) = ent.metadata() else {
                    continue;
                };
                let size_bytes = meta.len();
                if size_bytes == 0 {
                    continue;
                }

                known.insert(name.clone());
                let ext = path
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("FILE")
                    .to_uppercase();
                let payload = DownloadCompletedPayload {
                    name,
                    path: path.to_string_lossy().to_string(),
                    size_bytes,
                    ext,
                };
                let _ = app.emit("download-completed", payload);
            }
        }
    });
}
