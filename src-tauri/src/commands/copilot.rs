use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_opener::OpenerExt;

use crate::state::AppState;

const GITHUB_CLIENT_ID: &str = "Iv1.b507a08c87ecfe98";
const USER_AGENT: &str = "StudyX/1.4.2";
const EDITOR_VERSION: &str = "vscode/1.96.0";
const COPILOT_INTEGRATION_ID: &str = "vscode-chat";
const DEFAULT_COPILOT_MODEL: &str = "gpt-4o";

static HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
static LOGIN_VERIFICATION_URI: OnceLock<StdMutex<Option<String>>> = OnceLock::new();
static ACTIVE_LOGIN_CANCEL: OnceLock<StdMutex<Option<Arc<AtomicBool>>>> = OnceLock::new();
static CACHED_COPILOT_TOKEN: OnceLock<StdMutex<Option<CachedCopilotToken>>> = OnceLock::new();

#[derive(Debug, Clone)]
struct CachedCopilotToken {
    oauth_token: String,
    bearer_token: String,
    expires_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredAccount {
    key: String,
    login: String,
    host: String,
    oauth_token: String,
    auth_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct AccountsStore {
    active_account_key: Option<String>,
    accounts: Vec<StoredAccount>,
}

fn http_client() -> &'static reqwest::Client {
    HTTP_CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(120))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new())
    })
}

fn verification_uri_slot() -> &'static StdMutex<Option<String>> {
    LOGIN_VERIFICATION_URI.get_or_init(|| StdMutex::new(None))
}

fn active_login_cancel_slot() -> &'static StdMutex<Option<Arc<AtomicBool>>> {
    ACTIVE_LOGIN_CANCEL.get_or_init(|| StdMutex::new(None))
}

fn cached_token_slot() -> &'static StdMutex<Option<CachedCopilotToken>> {
    CACHED_COPILOT_TOKEN.get_or_init(|| StdMutex::new(None))
}

fn clear_cached_copilot_token() {
    if let Ok(mut guard) = cached_token_slot().lock() {
        *guard = None;
    }
}

fn now_unix_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn state_file(user_data_dir: &Path) -> PathBuf {
    user_data_dir.join("copilot-state.json")
}

fn accounts_file(user_data_dir: &Path) -> PathBuf {
    user_data_dir.join("copilot-accounts.json")
}

fn read_disconnected(user_data_dir: &Path) -> bool {
    let Ok(raw) = fs::read_to_string(state_file(user_data_dir)) else {
        return false;
    };
    serde_json::from_str::<Value>(&raw)
        .ok()
        .and_then(|v| v.get("disconnected").and_then(|d| d.as_bool()))
        .unwrap_or(false)
}

fn write_disconnected(user_data_dir: &Path, disconnected: bool) {
    let path = state_file(user_data_dir);
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let payload = json!({ "disconnected": disconnected });
    if let Ok(s) = serde_json::to_string_pretty(&payload) {
        let _ = fs::write(path, s.as_bytes());
    }
}

fn read_accounts_store(user_data_dir: &Path) -> AccountsStore {
    let Ok(raw) = fs::read_to_string(accounts_file(user_data_dir)) else {
        return AccountsStore::default();
    };
    serde_json::from_str::<AccountsStore>(&raw).unwrap_or_default()
}

fn write_accounts_store(user_data_dir: &Path, store: &AccountsStore) -> Result<(), String> {
    let path = accounts_file(user_data_dir);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Nu am putut crea directorul: {e}"))?;
    }
    let serialized = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Nu am putut serializa conturile: {e}"))?;
    fs::write(path, serialized.as_bytes())
        .map_err(|e| format!("Nu am putut salva conturile: {e}"))?;
    Ok(())
}

fn upsert_account(user_data_dir: &Path, account: StoredAccount) -> Result<(), String> {
    let mut store = read_accounts_store(user_data_dir);
    let key = account.key.clone();
    if let Some(existing) = store.accounts.iter_mut().find(|a| a.key == key) {
        *existing = account;
    } else {
        store.accounts.push(account);
    }
    store.active_account_key = Some(key);
    write_accounts_store(user_data_dir, &store)
}

fn sanitize_accounts(store: &AccountsStore) -> Vec<Value> {
    let active_key = store.active_account_key.as_deref();
    store
        .accounts
        .iter()
        .map(|acc| {
            json!({
                "key": acc.key,
                "login": acc.login,
                "source": acc.auth_type,
                "active": active_key == Some(acc.key.as_str()),
                "switchable": true
            })
        })
        .collect()
}

async fn read_gh_cli_token() -> Option<String> {
    tokio::task::spawn_blocking(|| {
        let mut cmd = Command::new("gh");
        cmd.args(["auth", "token"]);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
        let output = cmd.output().ok()?;
        if !output.status.success() {
            return None;
        }
        let token = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if token.is_empty() {
            None
        } else {
            Some(token)
        }
    })
    .await
    .ok()
    .flatten()
}

struct ResolvedAuth {
    oauth_token: String,
    login: Option<String>,
    auth_type: String,
    accounts: Vec<Value>,
    active_account_key: Option<String>,
}

async fn resolve_active_auth(user_data_dir: &Path) -> Option<ResolvedAuth> {
    let store = read_accounts_store(user_data_dir);
    if !store.accounts.is_empty() {
        let active = store
            .active_account_key
            .as_deref()
            .and_then(|key| store.accounts.iter().find(|a| a.key == key))
            .or_else(|| store.accounts.first());

        if let Some(acc) = active {
            let accounts = sanitize_accounts(&store);
            let active_key = Some(acc.key.clone());
            return Some(ResolvedAuth {
                oauth_token: acc.oauth_token.clone(),
                login: Some(acc.login.clone()),
                auth_type: acc.auth_type.clone(),
                accounts,
                active_account_key: active_key,
            });
        }
    }

    let gh_token = read_gh_cli_token().await?;
    Some(ResolvedAuth {
        oauth_token: gh_token,
        login: None,
        auth_type: "gh-cli".to_string(),
        accounts: Vec::new(),
        active_account_key: None,
    })
}

async fn fetch_github_login(oauth_token: &str) -> Result<String, String> {
    let resp = http_client()
        .get("https://api.github.com/user")
        .header("Authorization", format!("Bearer {oauth_token}"))
        .header("Accept", "application/json")
        .header("User-Agent", USER_AGENT)
        .send()
        .await
        .map_err(|e| format!("Nu am putut citi profilul GitHub: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "GitHub a returnat status {} la citirea profilului.",
            resp.status().as_u16()
        ));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("Răspuns invalid de la GitHub /user: {e}"))?;

    body.get("login")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
        .ok_or_else(|| "GitHub nu a returnat numele contului (login).".to_string())
}

enum TokenExchangeError {
    AuthRequired(String),
    Other(String),
}

async fn exchange_copilot_token(
    oauth_token: &str,
    use_cache: bool,
) -> Result<String, TokenExchangeError> {
    if use_cache {
        if let Ok(guard) = cached_token_slot().lock() {
            if let Some(cached) = guard.as_ref() {
                if cached.oauth_token == oauth_token
                    && cached.expires_at > now_unix_secs().saturating_add(60)
                {
                    return Ok(cached.bearer_token.clone());
                }
            }
        }
    }

    let resp = http_client()
        .get("https://api.github.com/copilot_internal/v2/token")
        .header("Authorization", format!("token {oauth_token}"))
        .header("Accept", "application/json")
        .header("User-Agent", USER_AGENT)
        .header("Editor-Version", EDITOR_VERSION)
        .send()
        .await
        .map_err(|e| TokenExchangeError::Other(format!("Eroare de rețea la Copilot: {e}")))?;

    let status = resp.status();
    if status.as_u16() == 401 || status.as_u16() == 403 {
        return Err(TokenExchangeError::AuthRequired(
            "Contul GitHub nu este autentificat sau nu are acces la GitHub Copilot.".to_string(),
        ));
    }
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(TokenExchangeError::Other(format!(
            "GitHub Copilot a returnat HTTP {}: {}",
            status.as_u16(),
            text.chars().take(200).collect::<String>()
        )));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| TokenExchangeError::Other(format!("Răspuns invalid Copilot token: {e}")))?;

    let bearer = body
        .get("token")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToString::to_string)
        .ok_or_else(|| {
            TokenExchangeError::AuthRequired(
                "GitHub nu a emis un jeton Copilot valid pentru acest cont.".to_string(),
            )
        })?;

    let expires_at = body
        .get("expires_at")
        .and_then(|v| v.as_u64())
        .unwrap_or_else(|| now_unix_secs().saturating_add(1500));

    if let Ok(mut guard) = cached_token_slot().lock() {
        *guard = Some(CachedCopilotToken {
            oauth_token: oauth_token.to_string(),
            bearer_token: bearer.clone(),
            expires_at,
        });
    }

    Ok(bearer)
}

fn unauthenticated_status(message: &str) -> Value {
    json!({
        "state": "disconnected",
        "isAuthenticated": false,
        "login": null,
        "authType": null,
        "host": null,
        "quota": null,
        "lastModel": null,
        "accounts": [],
        "activeAccountKey": null,
        "statusMessage": message
    })
}

fn disconnected_status() -> Value {
    json!({
        "state": "disconnected",
        "isAuthenticated": false,
        "login": null,
        "authType": null,
        "host": null,
        "quota": null,
        "lastModel": null,
        "accounts": [],
        "activeAccountKey": null,
        "statusMessage": "Deconectat în StudyX"
    })
}

#[tauri::command]
pub async fn copilot_status(
    state: State<'_, AppState>,
    options: Option<Value>,
) -> Result<Value, String> {
    let wants_connect = options
        .as_ref()
        .and_then(|v| v.get("connect"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if wants_connect {
        write_disconnected(&state.user_data_dir, false);
    } else if read_disconnected(&state.user_data_dir) {
        return Ok(disconnected_status());
    }

    let Some(resolved) = resolve_active_auth(&state.user_data_dir).await else {
        return Ok(unauthenticated_status(
            "Nu am găsit niciun cont GitHub conectat pe acest calculator.",
        ));
    };

    if let Err(err) = exchange_copilot_token(&resolved.oauth_token, false).await {
        let msg = match err {
            TokenExchangeError::AuthRequired(m) | TokenExchangeError::Other(m) => m,
        };
        return Ok(unauthenticated_status(&msg));
    }

    let login = match resolved.login {
        Some(l) => l,
        None => fetch_github_login(&resolved.oauth_token)
            .await
            .unwrap_or_else(|_| "github-user".to_string()),
    };

    Ok(json!({
        "state": "connected",
        "isAuthenticated": true,
        "login": login,
        "authType": resolved.auth_type,
        "host": "github.com",
        "quota": null,
        "lastModel": null,
        "accounts": resolved.accounts,
        "activeAccountKey": resolved.active_account_key,
        "statusMessage": "Conectat"
    }))
}

fn build_chat_messages(payload: &Value) -> Vec<Value> {
    let mut out = Vec::new();
    if let Some(sys) = payload.get("systemPrompt").and_then(|v| v.as_str()) {
        let trimmed = sys.trim();
        if !trimmed.is_empty() {
            out.push(json!({ "role": "system", "content": trimmed }));
        }
    }

    if let Some(list) = payload.get("messages").and_then(|v| v.as_array()) {
        for msg in list {
            let role = msg
                .get("role")
                .and_then(|v| v.as_str())
                .unwrap_or("user");
            let content = msg
                .get("content")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .unwrap_or("");
            if content.is_empty() {
                continue;
            }
            let normalized_role = match role {
                "system" => "system",
                "assistant" => "assistant",
                _ => "user",
            };
            out.push(json!({ "role": normalized_role, "content": content }));
        }
    }
    out
}

fn stream_error_response(
    app: &AppHandle,
    request_id: &str,
    error_code: &str,
    error: &str,
    aborted: bool,
) -> Value {
    if !aborted && !request_id.is_empty() {
        let _ = app.emit(
            "copilot:stream-event",
            json!({
                "requestId": request_id,
                "type": "error",
                "error": error
            }),
        );
    }
    json!({
        "ok": false,
        "aborted": aborted,
        "errorCode": error_code,
        "error": error
    })
}

async fn cleanup_abort_flag(state: &State<'_, AppState>, request_id: &str) {
    if !request_id.is_empty() {
        state.copilot_aborts.lock().await.remove(request_id);
    }
}

#[tauri::command]
pub async fn copilot_stream(
    app: AppHandle,
    state: State<'_, AppState>,
    payload: Value,
) -> Result<Value, String> {
    let request_id = payload
        .get("requestId")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .unwrap_or("")
        .to_string();

    if read_disconnected(&state.user_data_dir) {
        return Ok(stream_error_response(
            &app,
            &request_id,
            "auth_required",
            "GitHub Copilot este deconectat în StudyX.",
            false,
        ));
    }

    let api_messages = build_chat_messages(&payload);
    let has_non_system = api_messages
        .iter()
        .any(|m| m.get("role").and_then(|r| r.as_str()) != Some("system"));
    if !has_non_system {
        return Ok(stream_error_response(
            &app,
            &request_id,
            "error",
            "Mesajul pentru GitHub Copilot este gol.",
            false,
        ));
    }

    let Some(resolved) = resolve_active_auth(&state.user_data_dir).await else {
        return Ok(stream_error_response(
            &app,
            &request_id,
            "auth_required",
            "Nu am găsit niciun cont GitHub conectat pe acest calculator.",
            false,
        ));
    };

    let bearer_token = match exchange_copilot_token(&resolved.oauth_token, true).await {
        Ok(tok) => tok,
        Err(TokenExchangeError::AuthRequired(msg)) => {
            return Ok(stream_error_response(
                &app,
                &request_id,
                "auth_required",
                &msg,
                false,
            ));
        }
        Err(TokenExchangeError::Other(msg)) => {
            return Ok(stream_error_response(&app, &request_id, "error", &msg, false));
        }
    };

    let abort_flag = Arc::new(AtomicBool::new(false));
    if !request_id.is_empty() {
        state
            .copilot_aborts
            .lock()
            .await
            .insert(request_id.clone(), abort_flag.clone());
    }

    let requested_model = payload
        .get("model")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|m| !m.is_empty() && *m != "copilot-auto")
        .unwrap_or(DEFAULT_COPILOT_MODEL)
        .to_string();

    let resp = match http_client()
        .post("https://api.githubcopilot.com/chat/completions")
        .header("Authorization", format!("Bearer {bearer_token}"))
        .header("Content-Type", "application/json")
        .header("Accept", "text/event-stream")
        .header("User-Agent", USER_AGENT)
        .header("Editor-Version", EDITOR_VERSION)
        .header("Copilot-Integration-Id", COPILOT_INTEGRATION_ID)
        .json(&json!({
            "model": requested_model,
            "messages": api_messages,
            "stream": true
        }))
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            cleanup_abort_flag(&state, &request_id).await;
            return Ok(stream_error_response(
                &app,
                &request_id,
                "error",
                &format!("Eroare la conectarea cu GitHub Copilot: {e}"),
                abort_flag.load(Ordering::SeqCst),
            ));
        }
    };

    let status = resp.status();
    if !status.is_success() {
        let code = status.as_u16();
        if code == 401 || code == 403 {
            clear_cached_copilot_token();
            cleanup_abort_flag(&state, &request_id).await;
            return Ok(stream_error_response(
                &app,
                &request_id,
                "auth_required",
                "Contul GitHub nu mai este conectat sau nu are acces la Copilot.",
                false,
            ));
        }
        if code == 402 || code == 429 {
            cleanup_abort_flag(&state, &request_id).await;
            return Ok(stream_error_response(
                &app,
                &request_id,
                "quota_exhausted",
                "Cota GitHub Copilot pentru chat a fost atinsă.",
                false,
            ));
        }
        let body_text = resp.text().await.unwrap_or_default();
        cleanup_abort_flag(&state, &request_id).await;
        return Ok(stream_error_response(
            &app,
            &request_id,
            "error",
            &format!(
                "GitHub Copilot a returnat HTTP {code}: {}",
                body_text.chars().take(200).collect::<String>()
            ),
            false,
        ));
    }

    let mut stream = resp.bytes_stream();
    let mut buffer: Vec<u8> = Vec::new();
    let mut full_content = String::new();
    let mut served_model = requested_model;
    let mut done = false;

    while let Some(chunk_res) = stream.next().await {
        if abort_flag.load(Ordering::SeqCst) {
            cleanup_abort_flag(&state, &request_id).await;
            return Ok(stream_error_response(
                &app,
                &request_id,
                "aborted",
                "Cerere oprită.",
                true,
            ));
        }

        let chunk = match chunk_res {
            Ok(c) => c,
            Err(e) => {
                cleanup_abort_flag(&state, &request_id).await;
                return Ok(stream_error_response(
                    &app,
                    &request_id,
                    "error",
                    &format!("Eroare în stream-ul Copilot: {e}"),
                    false,
                ));
            }
        };

        buffer.extend_from_slice(&chunk);

        while let Some(pos) = buffer.iter().position(|&b| b == b'\n') {
            let line_bytes: Vec<u8> = buffer.drain(..=pos).collect();
            let line = String::from_utf8_lossy(&line_bytes);
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let Some(data) = trimmed.strip_prefix("data:").map(str::trim) else {
                continue;
            };
            if data == "[DONE]" {
                done = true;
                break;
            }

            if let Ok(parsed) = serde_json::from_str::<Value>(data) {
                if let Some(m) = parsed.get("model").and_then(|v| v.as_str()) {
                    if !m.is_empty() {
                        served_model = m.to_string();
                    }
                }
                if let Some(delta) = parsed
                    .get("choices")
                    .and_then(|c| c.get(0))
                    .and_then(|c0| c0.get("delta"))
                    .and_then(|d| d.get("content"))
                    .and_then(|s| s.as_str())
                {
                    if !delta.is_empty() {
                        full_content.push_str(delta);
                        if !request_id.is_empty() {
                            let _ = app.emit(
                                "copilot:stream-event",
                                json!({
                                    "requestId": request_id,
                                    "type": "delta",
                                    "deltaContent": delta
                                }),
                            );
                        }
                    }
                }
            }
        }

        if done {
            break;
        }
    }

    cleanup_abort_flag(&state, &request_id).await;

    if abort_flag.load(Ordering::SeqCst) {
        return Ok(stream_error_response(
            &app,
            &request_id,
            "aborted",
            "Cerere oprită.",
            true,
        ));
    }

    if full_content.is_empty() {
        return Ok(stream_error_response(
            &app,
            &request_id,
            "error",
            "GitHub Copilot nu a returnat niciun răspuns.",
            false,
        ));
    }

    Ok(json!({
        "ok": true,
        "content": full_content,
        "model": served_model,
        "modelDisplayName": served_model
    }))
}

#[tauri::command]
pub async fn copilot_abort(
    state: State<'_, AppState>,
    request_id: String,
) -> Result<Value, String> {
    let guard = state.copilot_aborts.lock().await;
    if let Some(flag) = guard.get(&request_id) {
        flag.store(true, Ordering::SeqCst);
        return Ok(json!({ "ok": true }));
    }
    Ok(json!({ "ok": false }))
}

#[tauri::command]
pub async fn copilot_switch_account(
    state: State<'_, AppState>,
    account_key: String,
) -> Result<Value, String> {
    let key = account_key.trim().to_string();
    if key.is_empty() {
        return Ok(json!({ "ok": false, "error": "Cont necunoscut." }));
    }

    let mut store = read_accounts_store(&state.user_data_dir);
    if !store.accounts.iter().any(|a| a.key == key) {
        return Ok(json!({ "ok": false, "error": "Contul selectat nu a fost găsit." }));
    }

    store.active_account_key = Some(key);
    if let Err(err) = write_accounts_store(&state.user_data_dir, &store) {
        return Ok(json!({ "ok": false, "error": err }));
    }

    write_disconnected(&state.user_data_dir, false);
    clear_cached_copilot_token();
    Ok(json!({ "ok": true }))
}

fn cancel_active_login_flow(global_cancel: &Arc<AtomicBool>) {
    global_cancel.store(true, Ordering::SeqCst);
    if let Ok(mut guard) = active_login_cancel_slot().lock() {
        if let Some(prev) = guard.take() {
            prev.store(true, Ordering::SeqCst);
        }
    }
}

#[tauri::command]
pub async fn copilot_login_start(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    cancel_active_login_flow(&state.copilot_login_cancel);
    state.copilot_login_cancel.store(false, Ordering::SeqCst);

    let resp = match http_client()
        .post("https://github.com/login/device/code")
        .header("Accept", "application/json")
        .header("User-Agent", USER_AGENT)
        .form(&[("client_id", GITHUB_CLIENT_ID), ("scope", "read:user")])
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Nu am putut iniția conectarea GitHub: {e}")
            }));
        }
    };

    if !resp.status().is_success() {
        return Ok(json!({
            "ok": false,
            "error": format!("GitHub a returnat status {} la cererea de cod.", resp.status().as_u16())
        }));
    }

    let body: Value = match resp.json().await {
        Ok(v) => v,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Răspuns invalid de la GitHub: {e}")
            }));
        }
    };

    let device_code = body
        .get("device_code")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let user_code = body
        .get("user_code")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let verification_uri = body
        .get("verification_uri")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let expires_in = body
        .get("expires_in")
        .and_then(|v| v.as_u64())
        .unwrap_or(900);
    let initial_interval = body.get("interval").and_then(|v| v.as_u64()).unwrap_or(5);

    if device_code.is_empty() || user_code.is_empty() || verification_uri.is_empty() {
        return Ok(json!({
            "ok": false,
            "error": "GitHub nu a oferit conectarea cu cod. Încearcă din nou peste puțin."
        }));
    }

    if let Ok(mut guard) = verification_uri_slot().lock() {
        *guard = Some(verification_uri.clone());
    }

    let _ = app.opener().open_url(&verification_uri, None::<&str>);

    let flow_cancel = Arc::new(AtomicBool::new(false));
    if let Ok(mut guard) = active_login_cancel_slot().lock() {
        *guard = Some(flow_cancel.clone());
    }

    let global_cancel = state.copilot_login_cancel.clone();
    let user_data_dir = state.user_data_dir.clone();
    let app_handle = app.clone();

    tokio::spawn(async move {
        let mut interval_secs = initial_interval.max(5);
        let deadline = tokio::time::Instant::now() + Duration::from_secs(expires_in);

        loop {
            let sleep_until = tokio::time::Instant::now() + Duration::from_secs(interval_secs);
            while tokio::time::Instant::now() < sleep_until {
                if global_cancel.load(Ordering::SeqCst) || flow_cancel.load(Ordering::SeqCst) {
                    return;
                }
                if tokio::time::Instant::now() >= deadline {
                    break;
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }

            if global_cancel.load(Ordering::SeqCst) || flow_cancel.load(Ordering::SeqCst) {
                return;
            }
            if tokio::time::Instant::now() >= deadline {
                let _ = app_handle.emit(
                    "copilot:login-event",
                    json!({
                        "type": "error",
                        "error": "Codul a expirat. Apasă din nou „Conectează GitHub Copilot”."
                    }),
                );
                return;
            }

            let poll_resp = http_client()
                .post("https://github.com/login/oauth/access_token")
                .header("Accept", "application/json")
                .header("User-Agent", USER_AGENT)
                .form(&[
                    ("client_id", GITHUB_CLIENT_ID),
                    ("device_code", device_code.as_str()),
                    (
                        "grant_type",
                        "urn:ietf:params:oauth:grant-type:device_code",
                    ),
                ])
                .send()
                .await;

            let Ok(resp) = poll_resp else {
                continue;
            };
            let Ok(json_body) = resp.json::<Value>().await else {
                continue;
            };

            if let Some(access_token) = json_body
                .get("access_token")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let login = match fetch_github_login(access_token).await {
                    Ok(l) => l,
                    Err(err) => {
                        let _ = app_handle.emit(
                            "copilot:login-event",
                            json!({ "type": "error", "error": err }),
                        );
                        return;
                    }
                };

                let account = StoredAccount {
                    key: format!("github.com|{login}"),
                    login,
                    host: "github.com".to_string(),
                    oauth_token: access_token.to_string(),
                    auth_type: "oauth".to_string(),
                };

                if let Err(err) = upsert_account(&user_data_dir, account) {
                    let _ = app_handle.emit(
                        "copilot:login-event",
                        json!({ "type": "error", "error": err }),
                    );
                    return;
                }

                write_disconnected(&user_data_dir, false);
                clear_cached_copilot_token();
                if let Ok(mut guard) = verification_uri_slot().lock() {
                    *guard = None;
                }

                let _ = app_handle.emit("copilot:login-event", json!({ "type": "done" }));
                return;
            }

            if let Some(err_code) = json_body.get("error").and_then(|v| v.as_str()) {
                match err_code {
                    "authorization_pending" => continue,
                    "slow_down" => {
                        interval_secs = interval_secs.saturating_add(5);
                        continue;
                    }
                    "expired_token" => {
                        let _ = app_handle.emit(
                            "copilot:login-event",
                            json!({
                                "type": "error",
                                "error": "Codul a expirat. Apasă din nou „Conectează GitHub Copilot”."
                            }),
                        );
                        return;
                    }
                    "access_denied" => {
                        let _ = app_handle.emit(
                            "copilot:login-event",
                            json!({
                                "type": "error",
                                "error": "Conectarea a fost anulată pe GitHub."
                            }),
                        );
                        return;
                    }
                    other => {
                        let desc = json_body
                            .get("error_description")
                            .and_then(|v| v.as_str())
                            .unwrap_or(other);
                        let _ = app_handle.emit(
                            "copilot:login-event",
                            json!({ "type": "error", "error": desc }),
                        );
                        return;
                    }
                }
            }
        }
    });

    Ok(json!({
        "ok": true,
        "userCode": user_code,
        "verificationUri": verification_uri,
        "expiresIn": expires_in
    }))
}

#[tauri::command]
pub async fn copilot_login_cancel(state: State<'_, AppState>) -> Result<Value, String> {
    cancel_active_login_flow(&state.copilot_login_cancel);
    if let Ok(mut guard) = verification_uri_slot().lock() {
        *guard = None;
    }
    Ok(json!({ "ok": true }))
}

#[tauri::command]
pub async fn copilot_login_open_page(app: AppHandle) -> Result<Value, String> {
    let uri = verification_uri_slot()
        .lock()
        .ok()
        .and_then(|g| g.clone());

    let Some(url) = uri else {
        return Ok(json!({ "ok": false }));
    };

    if !url.starts_with("https://github.com/login/device") {
        return Ok(json!({ "ok": false }));
    }

    let ok = app.opener().open_url(&url, None::<&str>).is_ok();
    Ok(json!({ "ok": ok }))
}

#[tauri::command]
pub async fn copilot_disconnect(state: State<'_, AppState>) -> Result<Value, String> {
    write_disconnected(&state.user_data_dir, true);
    clear_cached_copilot_token();
    Ok(json!({
        "ok": true,
        "state": "disconnected",
        "isAuthenticated": false,
        "login": null,
        "authType": null,
        "host": null,
        "quota": null,
        "lastModel": null,
        "accounts": [],
        "activeAccountKey": null,
        "statusMessage": "Deconectat în StudyX"
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn status_payloads_use_frontend_contract_states() {
        let unauth = unauthenticated_status("Lipsă cont");
        assert_eq!(unauth.get("state").and_then(|v| v.as_str()), Some("disconnected"));
        assert_eq!(unauth.get("isAuthenticated").and_then(|v| v.as_bool()), Some(false));

        let disconn = disconnected_status();
        assert_eq!(disconn.get("state").and_then(|v| v.as_str()), Some("disconnected"));
        assert_eq!(disconn.get("isAuthenticated").and_then(|v| v.as_bool()), Some(false));
    }
}
