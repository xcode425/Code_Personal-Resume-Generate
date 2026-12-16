#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use keyring::Entry;
use reqwest::{Client, StatusCode};
use serde::{Deserialize, Serialize};
use std::time::Duration;
use zeroize::Zeroize;

const CREDENTIAL_SERVICE: &str = "com.xlstudio.resumeagent";
const CREDENTIAL_ACCOUNT: &str = "deepseek-api-key";
const DEEPSEEK_ENDPOINT: &str = "https://api.deepseek.com/chat/completions";

fn credential_entry() -> Result<Entry, String> {
    Entry::new(CREDENTIAL_SERVICE, CREDENTIAL_ACCOUNT)
        .map_err(|_| "Windows 凭据管理器不可用。".to_string())
}

#[tauri::command]
fn has_deepseek_key() -> Result<bool, String> {
    match credential_entry()?.get_password() {
        Ok(_) => Ok(true),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(_) => Err("读取 Windows 凭据管理器失败。".into()),
    }
}

#[tauri::command]
fn save_deepseek_key(mut api_key: String) -> Result<(), String> {
    let mut trimmed = api_key.trim().to_owned();
    if trimmed.is_empty() || trimmed.len() > 512 {
        api_key.zeroize();
        return Err("API Key 不能为空，且长度不能超过 512 个字符。".into());
    }
    if trimmed.chars().any(char::is_control) {
        api_key.zeroize();
        return Err("API Key 格式无效。".into());
    }
    let result = credential_entry().and_then(|entry| {
        entry
            .set_password(&trimmed)
            .map_err(|_| "写入 Windows 凭据管理器失败。".to_string())
    });
    api_key.zeroize();
    trimmed.zeroize();
    result
}

#[tauri::command]
fn clear_deepseek_key() -> Result<(), String> {
    match credential_entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("删除 Windows 凭据管理器中的密钥失败。".into()),
    }
}

fn http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(45))
        .user_agent("ResumeAgent/0.1")
        .build()
        .map_err(|_| "无法初始化 HTTPS 客户端。".into())
}

async fn read_api_key() -> Result<String, String> {
    credential_entry()?
        .get_password()
        .map_err(|error| match error {
            keyring::Error::NoEntry => "请先在设置中保存 DeepSeek API Key。".into(),
            _ => "读取 Windows 凭据管理器失败。".into(),
        })
}

fn map_status(status: StatusCode) -> String {
    match status.as_u16() {
        401 | 403 => "DeepSeek 拒绝了请求，请检查 API Key 是否有效。".into(),
        429 => "DeepSeek 请求频率或额度受限，请稍后重试。".into(),
        500..=599 => format!("DeepSeek 服务暂时异常（HTTP {}）。", status.as_u16()),
        _ => format!("DeepSeek 请求失败（HTTP {}）。", status.as_u16()),
    }
}

async fn post_completion(
    endpoint: &str,
    api_key: &str,
    request_body: &serde_json::Value,
) -> Result<serde_json::Value, String> {
    let response = http_client()?
        .post(endpoint)
        .bearer_auth(api_key)
        .json(request_body)
        .send()
        .await
        .map_err(|error| {
            if error.is_timeout() {
                String::from("DeepSeek 请求超时，请重试。")
            } else {
                String::from("无法连接 DeepSeek，请检查网络连接。")
            }
        })?;
    if !response.status().is_success() {
        return Err(map_status(response.status()));
    }
    response
        .json()
        .await
        .map_err(|_| "DeepSeek 返回内容无法解析。".to_string())
}

#[tauri::command]
async fn test_deepseek_connection(model: String) -> Result<String, String> {
    let key = read_api_key().await?;
    let model = validate_model(&model)?;
    let body = serde_json::json!({
        "model": model,
        "messages": [{"role": "user", "content": "Reply with OK."}],
        "max_tokens": 8,
        "stream": false
    });
    let response = post_completion(DEEPSEEK_ENDPOINT, &key, &body).await?;
    if response["choices"][0]["message"]["content"]
        .as_str()
        .is_none()
    {
        return Err("DeepSeek 返回内容缺少模型答复。".into());
    }
    Ok(format!("连接正常 · {model} 就绪"))
}

fn validate_model(model: &str) -> Result<&str, String> {
    if model.chars().any(char::is_control) {
        return Err("模型 ID 无效。".into());
    }
    let model = model.trim();
    if model.is_empty() || model.len() > 128 {
        return Err("模型 ID 无效。".into());
    }
    Ok(model)
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct ChatRequest {
    model: String,
    messages: Vec<ChatTurn>,
    response_format: serde_json::Value,
    max_tokens: u32,
    stream: bool,
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct ChatTurn {
    role: String,
    content: String,
}

#[derive(Deserialize, Serialize)]
struct ChatResult {
    reply: String,
    #[serde(default)]
    checklist: Vec<String>,
    #[serde(default)]
    #[serde(rename = "followUps")]
    follow_ups: Vec<String>,
    #[serde(default)]
    #[serde(rename = "jdMatchScore")]
    jd_match_score: Option<u8>,
    #[serde(default)]
    #[serde(rename = "updatedResume")]
    updated_resume: Option<serde_json::Value>,
}

#[tauri::command]
async fn deepseek_chat(request: ChatRequest) -> Result<ChatResult, String> {
    validate_model(&request.model)?;
    if request.messages.is_empty()
        || request.messages.len() > 42
        || request.max_tokens == 0
        || request.max_tokens > 32_768
    {
        return Err("对话或档案内容超出单次请求限制。".into());
    }
    if request.stream || request.response_format != serde_json::json!({"type": "json_object"}) {
        return Err("模型请求格式无效。".into());
    }
    let mut total_chars = 0usize;
    for (index, message) in request.messages.iter().enumerate() {
        let valid_role = if index == 0 {
            message.role == "system"
        } else {
            matches!(message.role.as_str(), "user" | "assistant")
        };
        if !valid_role || message.content.is_empty() || message.content.len() > 100_000 {
            return Err("模型请求消息格式无效。".into());
        }
        total_chars = total_chars.saturating_add(message.content.len());
    }
    if total_chars > 200_000 {
        return Err("单次模型请求内容超过 200,000 字节限制。".into());
    }
    let key = read_api_key().await?;

    let request_body =
        serde_json::to_value(&request).map_err(|_| "模型请求格式无效。".to_string())?;
    let envelope = post_completion(DEEPSEEK_ENDPOINT, &key, &request_body).await?;
    if envelope["choices"][0]["finish_reason"] == "length" {
        return Err("模型回复达到长度上限，请精简本次请求内容后重试。".into());
    }
    let content = envelope["choices"][0]["message"]["content"]
        .as_str()
        .ok_or_else(|| "DeepSeek 返回内容缺少模型答复。".to_string())?;
    let parsed: ChatResult =
        serde_json::from_str(content).map_err(|_| "模型返回格式异常，请重试。".to_string())?;
    Ok(parsed)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            has_deepseek_key,
            save_deepseek_key,
            clear_deepseek_key,
            test_deepseek_connection,
            deepseek_chat
        ])
        .run(tauri::generate_context!())
        .expect("error running preview");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::sync::mpsc;
    use std::thread;

    fn mock_http_server(
        status: u16,
        response_body: &'static str,
    ) -> (String, mpsc::Receiver<Vec<u8>>, thread::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind local mock server");
        let address = listener.local_addr().expect("mock server address");
        let (sender, receiver) = mpsc::channel();
        let worker = thread::spawn(move || {
            let (mut stream, _) = listener.accept().expect("accept mock request");
            let mut bytes = Vec::new();
            let mut header_end = None;
            let mut content_length = 0usize;
            loop {
                let mut chunk = [0u8; 4096];
                let count = stream.read(&mut chunk).expect("read mock request");
                if count == 0 {
                    break;
                }
                bytes.extend_from_slice(&chunk[..count]);
                if header_end.is_none() {
                    if let Some(index) = bytes.windows(4).position(|window| window == b"\r\n\r\n") {
                        let end = index + 4;
                        let headers = String::from_utf8_lossy(&bytes[..index]);
                        content_length = headers
                            .lines()
                            .find_map(|line| {
                                let (name, value) = line.split_once(':')?;
                                name.eq_ignore_ascii_case("content-length")
                                    .then(|| value.trim().parse::<usize>().ok())
                                    .flatten()
                            })
                            .unwrap_or(0);
                        header_end = Some(end);
                    }
                }
                if header_end.is_some_and(|end| bytes.len() >= end + content_length) {
                    break;
                }
            }
            sender.send(bytes).expect("send captured mock request");
            let reason = if status == 200 { "OK" } else { "Unauthorized" };
            let response = format!(
                "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                response_body.len(),
                response_body
            );
            stream
                .write_all(response.as_bytes())
                .expect("write mock response");
        });
        (
            format!("http://{address}/chat/completions"),
            receiver,
            worker,
        )
    }

    #[test]
    fn rejects_empty_and_control_character_models() {
        assert!(validate_model(" ").is_err());
        assert!(validate_model("deepseek-flash\n").is_err());
        assert_eq!(validate_model("deepseek-flash").unwrap(), "deepseek-flash");
    }

    #[test]
    fn maps_auth_and_rate_limit_failures_without_response_body() {
        assert!(map_status(StatusCode::UNAUTHORIZED).contains("API Key"));
        assert!(map_status(StatusCode::TOO_MANY_REQUESTS).contains("额度"));
        assert!(map_status(StatusCode::BAD_GATEWAY).contains("502"));
    }

    #[test]
    fn windows_credential_store_round_trip_uses_only_synthetic_value() {
        let service = format!("com.xlstudio.resumeagent.test.{}", std::process::id());
        let entry = Entry::new(&service, "synthetic-test-key").expect("test credential entry");
        entry
            .set_password("synthetic-only-value")
            .expect("store synthetic key");
        assert_eq!(
            entry.get_password().expect("read synthetic key"),
            "synthetic-only-value"
        );
        entry.delete_credential().expect("remove synthetic key");
    }

    #[test]
    fn backend_posts_exact_json_with_bearer_auth_to_mock_endpoint() {
        let response_body = r#"{"choices":[{"message":{"content":"{\"reply\":\"mock ok\"}"},"finish_reason":"stop"}]}"#;
        let (endpoint, captured_request, worker) = mock_http_server(200, response_body);
        let request_body = serde_json::json!({
            "model": "deepseek-flash",
            "messages": [
                {"role": "system", "content": "synthetic system instruction"},
                {"role": "user", "content": "synthetic resume prompt"}
            ],
            "response_format": {"type": "json_object"},
            "max_tokens": 128,
            "stream": false
        });

        let result = tauri::async_runtime::block_on(post_completion(
            &endpoint,
            "synthetic-only-value",
            &request_body,
        ))
        .expect("mock completion succeeds");
        let captured = captured_request.recv().expect("captured HTTP request");
        worker.join().expect("mock server exits");
        let split = captured
            .windows(4)
            .position(|window| window == b"\r\n\r\n")
            .expect("HTTP headers end");
        let headers = String::from_utf8_lossy(&captured[..split]);
        let sent_body: serde_json::Value =
            serde_json::from_slice(&captured[split + 4..]).expect("valid request JSON");

        assert!(headers
            .to_ascii_lowercase()
            .contains("authorization: bearer synthetic-only-value"));
        assert_eq!(sent_body, request_body);
        assert_eq!(result["choices"][0]["finish_reason"], "stop");
    }

    #[test]
    fn backend_maps_mock_unauthorized_response() {
        let (endpoint, captured_request, worker) =
            mock_http_server(401, r#"{"error":"synthetic"}"#);
        let request_body = serde_json::json!({"model":"deepseek-flash"});
        let result = tauri::async_runtime::block_on(post_completion(
            &endpoint,
            "synthetic-only-value",
            &request_body,
        ));
        let _captured = captured_request.recv().expect("captured HTTP request");
        worker.join().expect("mock server exits");
        assert_eq!(
            result.unwrap_err(),
            "DeepSeek 拒绝了请求，请检查 API Key 是否有效。"
        );
    }
}
