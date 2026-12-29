use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChromeExtensionEvent {
    #[serde(rename = "type")]
    pub kind: String,
    pub count: Option<u32>,
    pub title: Option<String>,
    pub url: Option<String>,
    pub playing: Option<bool>,
}

/// Starts a tiny loopback-only HTTP listener (127.0.0.1:47892) so Mintu's
/// Chrome Extension can push real-time tab count, active video, and link events.
pub fn start_extension_bridge(app: AppHandle) {
    std::thread::spawn(move || {
        let Ok(listener) = TcpListener::bind("127.0.0.1:47892") else {
            return;
        };

        for stream in listener.incoming().flatten() {
            let _ = stream.set_read_timeout(Some(std::time::Duration::from_millis(400)));
            let mut s = stream;
            let mut buf = [0u8; 8192];
            let Ok(n) = s.read(&mut buf) else {
                continue;
            };
            if n == 0 {
                continue;
            }
            let req = String::from_utf8_lossy(&buf[..n]);
            if req.starts_with("OPTIONS ") {
                let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n";
                let _ = s.write_all(resp.as_bytes());
                continue;
            }

            if let Some(body_idx) = req.find("\r\n\r\n") {
                let body = req[body_idx + 4..].trim();
                if !body.is_empty() && body.len() <= 6144 {
                    if let Ok(ev) = serde_json::from_str::<ChromeExtensionEvent>(body) {
                        let _ = app.emit("chrome-extension-event", ev);
                    }
                }
            }

            let resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n{\"ok\":true}";
            let _ = s.write_all(resp.as_bytes());
        }
    });
}
