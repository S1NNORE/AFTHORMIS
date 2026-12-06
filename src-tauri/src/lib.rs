/// Сколько миллисекунд пользователь не трогал мышь и клавиатуру во всей системе.
/// Нужно для AFK-трекера: можно сидеть в Roblox Studio или Blender, а хаб это видит.
#[cfg(windows)]
fn system_idle_ms() -> u64 {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    unsafe {
        let mut lii = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
        if GetLastInputInfo(&mut lii) != 0 {
            GetTickCount().wrapping_sub(lii.dwTime) as u64
        } else {
            0
        }
    }
}

#[cfg(not(windows))]
fn system_idle_ms() -> u64 {
    0
}

#[tauri::command]
fn idle_ms() -> u64 {
    system_idle_ms()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // Обновления «по кнопке» — только на ПК; телефоны обновляются через магазин/APK
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());
    builder
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![idle_ms])
        .run(tauri::generate_context!())
        .expect("error while running AFTHORMIS");
}
