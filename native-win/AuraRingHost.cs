using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace AuraRing
{
    static class Native
    {
        public const int WM_INPUT = 0x00FF;
        public const uint RID_INPUT = 0x10000003;
        public const uint RIDEV_INPUTSINK = 0x00000100;
        public const uint RIM_TYPEMOUSE = 0;
        public const ushort RI_MOUSE_LEFT_BUTTON_DOWN = 0x0001;
        public const ushort RI_MOUSE_LEFT_BUTTON_UP = 0x0002;
        public const ushort RI_MOUSE_RIGHT_BUTTON_DOWN = 0x0004;
        public const ushort RI_MOUSE_RIGHT_BUTTON_UP = 0x0008;
        public const ushort RI_MOUSE_MIDDLE_BUTTON_DOWN = 0x0010;
        public const ushort RI_MOUSE_MIDDLE_BUTTON_UP = 0x0020;
        public const ushort RI_MOUSE_WHEEL = 0x0400;

        public const int WH_MOUSE_LL = 14;
        public const int WM_MOUSEMOVE = 0x0200;
        public const int WM_LBUTTONDOWN = 0x0201;
        public const int WM_LBUTTONUP = 0x0202;
        public const int WM_RBUTTONDOWN = 0x0204;
        public const int WM_RBUTTONUP = 0x0205;
        public const int WM_MBUTTONDOWN = 0x0207;
        public const int WM_MBUTTONUP = 0x0208;
        public const int WM_MOUSEWHEEL = 0x020A;

        public const int VK_LBUTTON = 0x01;
        public const int VK_RBUTTON = 0x02;
        public const int VK_MBUTTON = 0x04;
        public const int VK_ESCAPE = 0x1B;
        public const int VK_MENU = 0x12;
        public const int VK_LMENU = 0xA4;
        public const int VK_RMENU = 0xA5;
        public const int VK_CONTROL = 0x11;
        public const int VK_SHIFT = 0x10;
        public const int VK_LWIN = 0x5B;
        public const int VK_SPACE = 0x20;
        public const int VK_LEFT = 0x25;
        public const int VK_RIGHT = 0x27;
        public const int VK_DELETE = 0x2E;
        public const int VK_OEM_3 = 0xC0;
        public const int VK_VOLUME_MUTE = 0xAD;
        public const int VK_MEDIA_PLAY_PAUSE = 0xB3;

        public const int WS_EX_TOPMOST = 0x00000008;
        public const int WS_EX_TOOLWINDOW = 0x00000080;
        public const int WS_EX_NOACTIVATE = 0x08000000;
        public const int GWL_EXSTYLE = -20;

        public const int SW_SHOWNOACTIVATE = 4;
        public const int SW_HIDE = 0;

        public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        public static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);
        public static readonly IntPtr HWND_BROADCAST = new IntPtr(0xFFFF);
        public const uint SWP_NOMOVE = 0x0002;
        public const uint SWP_NOSIZE = 0x0001;
        public const uint SWP_NOACTIVATE = 0x0010;
        public const uint SWP_SHOWWINDOW = 0x0040;

        public const uint INPUT_KEYBOARD = 1;
        public const uint KEYEVENTF_KEYUP = 0x0002;
        public const uint KEYEVENTF_EXTENDEDKEY = 0x0001;

        public delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int x; public int y; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSLLHOOKSTRUCT
        {
            public POINT pt;
            public uint mouseData;
            public uint flags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MARGINS
        {
            public int cxLeftWidth;
            public int cxRightWidth;
            public int cyTopHeight;
            public int cyBottomHeight;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct INPUT
        {
            public uint type;
            public InputUnion U;
        }

        [StructLayout(LayoutKind.Explicit)]
        public struct InputUnion
        {
            [FieldOffset(0)] public MOUSEINPUT mi;
            [FieldOffset(0)] public KEYBDINPUT ki;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MOUSEINPUT
        {
            public int dx;
            public int dy;
            public uint mouseData;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct KEYBDINPUT
        {
            public ushort wVk;
            public ushort wScan;
            public uint dwFlags;
            public uint time;
            public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RAWINPUTDEVICE
        {
            public ushort usUsagePage;
            public ushort usUsage;
            public uint dwFlags;
            public IntPtr hwndTarget;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RAWINPUTHEADER
        {
            public uint dwType;
            public uint dwSize;
            public IntPtr hDevice;
            public IntPtr wParam;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RAWMOUSE
        {
            public ushort usFlags;
            public uint ulButtons; // low 16 bits = usButtonFlags, high 16 bits = usButtonData
            public uint ulRawButtons;
            public int lLastX;
            public int lLastY;
            public uint ulExtraInformation;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RAWINPUT
        {
            public RAWINPUTHEADER header;
            public RAWMOUSE mouse;
        }

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool RegisterRawInputDevices(RAWINPUTDEVICE[] pRawInputDevices, uint uiNumDevices, uint cbSize);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern uint GetRawInputData(IntPtr hRawInput, uint uiCommand, IntPtr pData, ref uint pcbSize, uint cbSizeHeader);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);

        [DllImport("user32.dll", SetLastError = true)]
        [return: MarshalAs(UnmanagedType.Bool)]
        public static extern bool UnhookWindowsHookEx(IntPtr hhk);

        [DllImport("user32.dll")]
        public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

        [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
        public static extern IntPtr GetModuleHandle(string lpModuleName);

        [DllImport("user32.dll")]
        public static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        public static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        public static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll", EntryPoint = "GetWindowLong")]
        private static extern IntPtr GetWindowLong32(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")]
        private static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

        public static long GetWindowExStyle(IntPtr hWnd)
        {
            return IntPtr.Size == 8 ? GetWindowLongPtr64(hWnd, GWL_EXSTYLE).ToInt64() : GetWindowLong32(hWnd, GWL_EXSTYLE).ToInt64();
        }

        [DllImport("user32.dll", SetLastError = true)]
        public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

        [DllImport("user32.dll")]
        public static extern bool LockWorkStation();

        [DllImport("dwmapi.dll")]
        public static extern int DwmExtendFrameIntoClientArea(IntPtr hWnd, ref MARGINS pMarInset);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("user32.dll")]
        public static extern uint GetDpiForWindow(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern uint RegisterWindowMessage(string lpString);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        public static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);
        public static readonly uint WM_AURARING_SHOW_STUDIO = RegisterWindowMessage("AuraRing_ShowStudio_v1");

        public static bool IsKeyDown(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }
        public static bool IsAltDown()
        {
            return IsKeyDown(VK_MENU) || IsKeyDown(VK_LMENU) || IsKeyDown(VK_RMENU);
        }

        public static void SendKeyChord(ushort[] modifiers, ushort key)
        {
            var inputs = new List<INPUT>();
            foreach (var m in modifiers) inputs.Add(MakeKey(m, false));
            inputs.Add(MakeKey(key, false));
            inputs.Add(MakeKey(key, true));
            for (int i = modifiers.Length - 1; i >= 0; i--) inputs.Add(MakeKey(modifiers[i], true));
            SendInput((uint)inputs.Count, inputs.ToArray(), Marshal.SizeOf(typeof(INPUT)));
        }

        public static void ReleaseAltKeys()
        {
            var inputs = new INPUT[]
            {
                MakeKey(VK_LMENU, true),
                MakeKey(VK_RMENU, true),
                MakeKey(VK_MENU, true)
            };
            SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
        }

        private static INPUT MakeKey(ushort vk, bool keyUp)
        {
            uint flags = keyUp ? KEYEVENTF_KEYUP : 0;
            if (vk == VK_LEFT || vk == VK_RIGHT || vk == VK_DELETE || vk == VK_LWIN)
                flags |= KEYEVENTF_EXTENDEDKEY;
            return new INPUT
            {
                type = INPUT_KEYBOARD,
                U = new InputUnion
                {
                    ki = new KEYBDINPUT { wVk = vk, wScan = 0, dwFlags = flags, time = 0, dwExtraInfo = IntPtr.Zero }
                }
            };
        }
    }

    static class IconFactory
    {
        public static Icon CreateAppIcon()
        {
            using (var bmp = new Bitmap(64, 64))
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.Clear(Color.Transparent);

                using (var path = RoundedRect(new Rectangle(4, 4, 56, 56), 14))
                using (var brush = new LinearGradientBrush(new Point(0, 0), new Point(64, 64),
                    Color.FromArgb(255, 253, 248), Color.FromArgb(232, 224, 210)))
                {
                    g.FillPath(brush, path);
                }

                using (var path = RoundedRect(new Rectangle(5, 5, 54, 54), 13))
                using (var pen = new Pen(Color.FromArgb(200, 184, 107, 53), 2f))
                {
                    g.DrawPath(pen, path);
                }

                using (var amber = new SolidBrush(Color.FromArgb(184, 107, 53)))
                {
                    g.FillRectangle(amber, 16, 51, 32, 3);
                }

                using (var pen = new Pen(Color.FromArgb(42, 35, 28), 4.5f))
                {
                    g.DrawEllipse(pen, 18, 17, 28, 28);
                }

                return Icon.FromHandle(bmp.GetHicon());
            }
        }

        private static GraphicsPath RoundedRect(Rectangle r, int rad)
        {
            int d = rad * 2;
            var gp = new GraphicsPath();
            gp.AddArc(r.X, r.Y, d, d, 180, 90);
            gp.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            gp.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            gp.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            gp.CloseFigure();
            return gp;
        }
    }

    /// <summary>
    /// Fixed-size 580x580 transparent non-activating overlay window.
    /// Zero ExecuteScriptAsync on mouse move — WebView2 handles 120Hz pointermove natively!
    /// </summary>
    class OverlayForm : Form
    {
        private const int OVERLAY_LOGICAL_SIZE = 580;

        public WebView2 WebView { get; private set; }
        public bool IsReady { get; private set; }
        public volatile bool IsVisibleOverlay;
        public Rectangle CurrentScreenBounds { get; private set; }

        private readonly string _distPath;
        private readonly string _userDataDir;
        private readonly Action<string> _onMessage;
        private readonly Action _onReady;
        private double _dpiScale = 1.0;
        private int _physSize = OVERLAY_LOGICAL_SIZE;
        private string _lastProfileId = "global";

        public OverlayForm(string distPath, string userDataDir, Action<string> onMessage, Action onReady)
        {
            _distPath = distPath;
            _userDataDir = userDataDir;
            _onMessage = onMessage;
            _onReady = onReady;

            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
            BackColor = Color.Black;
            Bounds = new Rectangle(-3000, -3000, OVERLAY_LOGICAL_SIZE, OVERLAY_LOGICAL_SIZE);

            WebView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.Transparent
            };
            Controls.Add(WebView);

            Load += async (s, e) => await InitAsync();
        }

        protected override bool ShowWithoutActivation { get { return true; } }

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ExStyle |= Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE;
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            var margins = new Native.MARGINS { cxLeftWidth = -1, cxRightWidth = -1, cyTopHeight = -1, cyBottomHeight = -1 };
            Native.DwmExtendFrameIntoClientArea(Handle, ref margins);
            try
            {
                uint dpi = Native.GetDpiForWindow(Handle);
                _dpiScale = dpi > 0 ? dpi / 96.0 : 1.0;
            }
            catch { _dpiScale = 1.0; }
            _physSize = (int)Math.Round(OVERLAY_LOGICAL_SIZE * _dpiScale);
            Native.SetWindowPos(Handle, Native.HWND_TOPMOST, -3000, -3000, _physSize, _physSize, Native.SWP_NOACTIVATE);
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            e.Graphics.Clear(Color.Transparent);
        }

        private async Task InitAsync()
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, _userDataDir);
                await WebView.EnsureCoreWebView2Async(env);
                WebView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                WebView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                WebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "auraring.local", _distPath, CoreWebView2HostResourceAccessKind.Allow);
                WebView.CoreWebView2.WebMessageReceived += (s, ev) => _onMessage(ev.WebMessageAsJson);
                WebView.CoreWebView2.NavigationCompleted += (s, ev) =>
                {
                    IsReady = true;
                    Log("OVERLAY_READY success=" + ev.IsSuccess + " status=" + ev.WebErrorStatus);
                    HideOverlay();
                    if (_onReady != null) _onReady();
                };
                Log("OVERLAY_NAVIGATE_START");
                WebView.CoreWebView2.Navigate("https://auraring.local/index.html?mode=overlay");
            }
            catch (Exception ex)
            {
                Log("OVERLAY_INIT_ERROR " + ex.Message);
                Debug.WriteLine("Overlay init error: " + ex);
            }
        }

        private static void Log(string line)
        {
            try
            {
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AuraRing");
                Directory.CreateDirectory(dir);
                File.AppendAllText(Path.Combine(dir, "auraring.log"),
                    DateTime.Now.ToString("HH:mm:ss.fff") + " " + line + Environment.NewLine, Encoding.UTF8);
            }
            catch { }
        }

        public void ShowAtCursor(int screenX, int screenY, string profileId)
        {
            if (!IsReady) return;
            var workArea = Screen.FromPoint(new Point(screenX, screenY)).WorkingArea;

            int left = Math.Max(workArea.Left, Math.Min(workArea.Right - _physSize, screenX - _physSize / 2));
            int top = Math.Max(workArea.Top, Math.Min(workArea.Bottom - _physSize, screenY - _physSize / 2));
            CurrentScreenBounds = new Rectangle(left, top, _physSize, _physSize);

            double localX = (screenX - left) / _dpiScale;
            double localY = (screenY - top) / _dpiScale;

            // Only switch profile when foreground app ACTUALLY changed (avoids redundant React re-render)
            if (!string.IsNullOrEmpty(profileId) && profileId != _lastProfileId)
            {
                _lastProfileId = profileId;
                PostHostJson("{\"type\":\"switch_profile\",\"profileId\":\"" + profileId + "\"}");
            }

            Location = new Point(left, top);
            if (Width != _physSize || Height != _physSize)
            {
                Size = new Size(_physSize, _physSize);
            }

            IsVisibleOverlay = true;
            Native.ShowWindow(Handle, Native.SW_SHOWNOACTIVATE);
            Native.SetWindowPos(Handle, Native.HWND_TOPMOST, left, top, _physSize, _physSize,
                Native.SWP_NOACTIVATE | Native.SWP_SHOWWINDOW);

            string openJson = "{\"type\":\"native_open\",\"x\":" +
                localX.ToString("F1", System.Globalization.CultureInfo.InvariantCulture) +
                ",\"y\":" +
                localY.ToString("F1", System.Globalization.CultureInfo.InvariantCulture) + "}";
            Log(string.Format("SHOW_AT_CURSOR screen=({0},{1}) win=({2},{3},{4}x{4}) json={5}",
                screenX, screenY, left, top, _physSize, openJson));

            PostHostJson(openJson);
        }

        public void SignalUp()
        {
            if (!IsVisibleOverlay || !IsReady) return;
            PostHostJson("{\"type\":\"native_up\"}");
        }

        public void SignalWheel(int deltaY)
        {
            if (!IsVisibleOverlay || !IsReady) return;
            PostHostJson("{\"type\":\"native_wheel\",\"deltaY\":" + deltaY + "}");
        }

        public void ForceCancelAndHide()
        {
            if (IsReady)
            {
                PostHostJson("{\"type\":\"native_cancel\"}");
            }
            HideOverlay();
        }

        public void HideOverlay()
        {
            IsVisibleOverlay = false;
            if (IsHandleCreated)
            {
                // Park off-screen instead of SW_HIDE so WebView2 stays 100% hot & never drops first frame!
                Location = new Point(-10000, -10000);
                CurrentScreenBounds = new Rectangle(-10000, -10000, _physSize, _physSize);
            }
        }

        public void PostHostJson(string json)
        {
            if (IsReady && WebView.CoreWebView2 != null)
            {
                try { WebView.CoreWebView2.PostWebMessageAsJson(json); }
                catch (Exception ex) { Log("POST_ERR " + ex.Message + " json=" + json); }
            }
            else
            {
                Log("POST_SKIPPED ready=" + IsReady);
            }
        }
    }

    /// <summary>
    /// Lazy Settings Studio Window — ONLY created when user clicks the tray icon!
    /// </summary>
    class StudioForm : Form
    {
        public WebView2 WebView { get; private set; }
        public bool IsReady { get; private set; }

        private readonly string _distPath;
        private readonly string _userDataDir;
        private readonly Action<string> _onMessage;
        private readonly Action _onReady;

        public StudioForm(string distPath, string userDataDir, Icon appIcon, Action<string> onMessage, Action onReady)
        {
            _distPath = distPath;
            _userDataDir = userDataDir;
            _onMessage = onMessage;
            _onReady = onReady;

            Text = "AuraRing 设置";
            Width = 1140;
            Height = 740;
            MinimumSize = new Size(960, 640);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(243, 239, 231);
            Icon = appIcon;

            WebView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(243, 239, 231)
            };
            Controls.Add(WebView);

            Load += async (s, e) => await InitAsync();
            FormClosing += (s, e) =>
            {
                if (e.CloseReason == CloseReason.UserClosing)
                {
                    e.Cancel = true;
                    Hide();
                }
            };
        }

        private async Task InitAsync()
        {
            var env = await CoreWebView2Environment.CreateAsync(null, _userDataDir);
            await WebView.EnsureCoreWebView2Async(env);
            WebView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            WebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "auraring.local", _distPath, CoreWebView2HostResourceAccessKind.Allow);
            WebView.CoreWebView2.WebMessageReceived += (s, ev) => _onMessage(ev.WebMessageAsJson);
            WebView.CoreWebView2.NavigationCompleted += (s, ev) =>
            {
                IsReady = true;
                if (_onReady != null) _onReady();
            };
            WebView.CoreWebView2.Navigate("https://auraring.local/index.html");
        }

        public void PostHostJson(string json)
        {
            if (IsReady && WebView.CoreWebView2 != null)
            {
                try { WebView.CoreWebView2.PostWebMessageAsJson(json); } catch { }
            }
        }
    }

    /// <summary>
    /// Tray-first Silent Background Daemon — launches directly into System Tray with ZERO startup window!
    /// </summary>
    class AuraRingTrayContext : ApplicationContext
    {
        private readonly string _distPath;
        private readonly string _appDataDir;
        private readonly string _configPath;
        private readonly string _webViewDataDir;
        private readonly Icon _appIcon;

        private readonly OverlayForm _overlay;
        private StudioForm _studio; // Lazy-created only when user asks for Settings!
        private readonly NotifyIcon _tray;
        private readonly System.Windows.Forms.Timer _watchdogTimer;
        private readonly MessageListenerWindow _ipcWindow;

        private IntPtr _mouseHookId = IntPtr.Zero;
        private Native.LowLevelMouseProc _hookDelegate;

        private string _triggerMode = "alt-left";
        private IntPtr _lastForegroundHwnd = IntPtr.Zero;
        private volatile bool _isDragging = false;
        private long _dragStartedTicks = 0;
        private long _lastTriggerDownTicks = 0;
        private long _lastTriggerUpTicks = 0;

        // Hook heartbeat & self-healing state (detects Windows silent WH_MOUSE_LL eviction)
        private long _lastHookTicks = 0;
        private Native.POINT _lastPolledCursor;
        private long _cursorMovedWithoutHookSince = 0;
        private System.Windows.Forms.Timer _hookHealthTimer;

        private readonly JavaScriptSerializer _json = new JavaScriptSerializer { MaxJsonLength = 8 * 1024 * 1024 };

        private class MessageListenerWindow : NativeWindow
        {
            private readonly Action _onShowStudio;
            private readonly Action<ushort, short> _onRawMouse;

            public MessageListenerWindow(Action onShowStudio, Action<ushort, short> onRawMouse)
            {
                _onShowStudio = onShowStudio;
                _onRawMouse = onRawMouse;
                CreateHandle(new CreateParams());

                // Register HID Mouse Raw Input (RIDEV_INPUTSINK) — bypasses conflicting WH_MOUSE_LL hooks (e.g. screen recorders)!
                var rid = new Native.RAWINPUTDEVICE[]
                {
                    new Native.RAWINPUTDEVICE
                    {
                        usUsagePage = 0x01,
                        usUsage = 0x02,
                        dwFlags = Native.RIDEV_INPUTSINK,
                        hwndTarget = Handle
                    }
                };
                Native.RegisterRawInputDevices(rid, 1, (uint)Marshal.SizeOf(typeof(Native.RAWINPUTDEVICE)));
            }

            protected override void WndProc(ref Message m)
            {
                if (m.Msg == (int)Native.WM_AURARING_SHOW_STUDIO)
                {
                    _onShowStudio();
                    return;
                }
                if (m.Msg == Native.WM_INPUT)
                {
                    HandleRawInput(m.LParam);
                    return;
                }
                base.WndProc(ref m);
            }

            private void HandleRawInput(IntPtr hRawInput)
            {
                uint dwSize = 0;
                uint headerSize = (uint)Marshal.SizeOf(typeof(Native.RAWINPUTHEADER));
                Native.GetRawInputData(hRawInput, Native.RID_INPUT, IntPtr.Zero, ref dwSize, headerSize);
                if (dwSize == 0 || dwSize > 256) return;

                IntPtr buffer = Marshal.AllocHGlobal((int)dwSize);
                try
                {
                    if (Native.GetRawInputData(hRawInput, Native.RID_INPUT, buffer, ref dwSize, headerSize) == dwSize)
                    {
                        var raw = (Native.RAWINPUT)Marshal.PtrToStructure(buffer, typeof(Native.RAWINPUT));
                        if (raw.header.dwType == Native.RIM_TYPEMOUSE)
                        {
                            ushort btnFlags = (ushort)(raw.mouse.ulButtons & 0xFFFF);
                            short btnData = (short)((raw.mouse.ulButtons >> 16) & 0xFFFF);
                            if (btnFlags != 0)
                            {
                                _onRawMouse(btnFlags, btnData);
                            }
                        }
                    }
                }
                finally
                {
                    Marshal.FreeHGlobal(buffer);
                }
            }
        }

        public AuraRingTrayContext(string distPath, bool openSettingsOnStart)
        {
            _distPath = distPath;
            _appDataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "AuraRing");
            _configPath = Path.Combine(_appDataDir, "config.json");
            _webViewDataDir = Path.Combine(_appDataDir, "WebView2Cache");
            Directory.CreateDirectory(_appDataDir);
            _appIcon = IconFactory.CreateAppIcon();

            LoadSavedTrigger();

            _ipcWindow = new MessageListenerWindow(OpenStudio, HandleRawMouseFallback);

            // 1. Pre-warm ONLY the tiny 580x580 transparent overlay off-screen (-3000,-3000).
            // IMPORTANT: Do NOT call HideOverlay() before NavigationCompleted finishes,
            // otherwise WebView2 suspends initialization and IsReady never becomes true!
            _overlay = new OverlayForm(_distPath, _webViewDataDir, HandleWebMessage, OnOverlayReady);
            _overlay.Show();

            // 2. Setup System Tray (click or double-click opens Settings; right-click for menu)
            var menu = new ContextMenuStrip();
            menu.Items.Add("打开设置工作台", null, (s, e) => OpenStudio());
            menu.Items.Add("重新挂接热键", null, (s, e) => ReinstallGlobalHook("manual"));
            var autoStartItem = new ToolStripMenuItem("开机自动启动", null, (s, e) => ToggleAutoStart((ToolStripMenuItem)s));
            autoStartItem.Checked = IsAutoStartEnabled();
            menu.Items.Add(autoStartItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("退出 AuraRing", null, (s, e) => ExitCleanly());

            _tray = new NotifyIcon
            {
                Icon = _appIcon,
                Text = "AuraRing — 按住 Alt + 左键 呼出 · 点击打开设置",
                Visible = true,
                ContextMenuStrip = menu
            };
            _tray.MouseClick += (s, e) =>
            {
                if (e.Button == MouseButtons.Left) OpenStudio();
            };

            // 3. Hardware failsafe watchdog (Esc hard exit + physical button release check)
            _watchdogTimer = new System.Windows.Forms.Timer { Interval = 80 };
            _watchdogTimer.Tick += WatchdogTick;
            _watchdogTimer.Start();

            // 4. Install low-level global mouse hook + auto self-healing monitors
            InstallGlobalHook();
            SetupHookSelfHealing();

            if (openSettingsOnStart)
            {
                OpenStudio();
            }
        }

        /// <summary>
        /// Raw Input fallback: fires directly from HID mouse driver even when a screen recorder
        /// or other tool swallows WH_MOUSE_LL events ahead of AuraRing in the hook chain!
        /// Deduplicated against WH_MOUSE_LL via _lastTriggerDownTicks / _lastTriggerUpTicks.
        /// </summary>
        private void HandleRawMouseFallback(ushort btnFlags, short btnData)
        {
            long now = Stopwatch.GetTimestamp();

            bool rawTriggerDown =
                (_triggerMode == "alt-left" && (btnFlags & Native.RI_MOUSE_LEFT_BUTTON_DOWN) != 0 && Native.IsAltDown()) ||
                (_triggerMode == "alt-right" && (btnFlags & Native.RI_MOUSE_RIGHT_BUTTON_DOWN) != 0 && Native.IsAltDown()) ||
                (_triggerMode == "middle-click" && (btnFlags & Native.RI_MOUSE_MIDDLE_BUTTON_DOWN) != 0);

            bool rawTriggerUp =
                (_triggerMode == "alt-left" && (btnFlags & Native.RI_MOUSE_LEFT_BUTTON_UP) != 0) ||
                (_triggerMode == "alt-right" && (btnFlags & Native.RI_MOUSE_RIGHT_BUTTON_UP) != 0) ||
                (_triggerMode == "middle-click" && (btnFlags & Native.RI_MOUSE_MIDDLE_BUTTON_UP) != 0);

            if (rawTriggerDown && !_overlay.IsVisibleOverlay && _overlay.IsReady)
            {
                // If WH_MOUSE_LL already handled this press within 150ms, skip duplicate
                double sinceHookDownMs = (now - Interlocked.Read(ref _lastTriggerDownTicks)) * 1000.0 / Stopwatch.Frequency;
                if (sinceHookDownMs < 150) return;

                IntPtr fg = Native.GetForegroundWindow();
                bool isStudioFg = _studio != null && !_studio.IsDisposed && fg == _studio.Handle;
                if (!isStudioFg && fg != _overlay.Handle)
                {
                    Native.POINT pt;
                    if (!Native.GetCursorPos(out pt)) return;
                    _lastForegroundHwnd = fg;
                    _isDragging = true;
                    _dragStartedTicks = now;
                    Interlocked.Exchange(ref _lastTriggerDownTicks, now);
                    string profId = DetectForegroundProfileId(fg);
                    LogHostAsync("RAWINPUT_TRIGGER_DOWN x=" + pt.x + " y=" + pt.y + " prof=" + profId);
                    _overlay.ShowAtCursor(pt.x, pt.y, profId);
                    // Also climb back to the head of the WH_MOUSE_LL chain
                    ReinstallGlobalHook("rawinput_fallback");
                }
            }
            else if (_isDragging && _overlay.IsVisibleOverlay)
            {
                if (rawTriggerUp)
                {
                    double sinceHookUpMs = (now - Interlocked.Read(ref _lastTriggerUpTicks)) * 1000.0 / Stopwatch.Frequency;
                    if (sinceHookUpMs < 120) return;
                    _isDragging = false;
                    Interlocked.Exchange(ref _lastTriggerUpTicks, now);
                    LogHostAsync("RAWINPUT_TRIGGER_UP");
                    _overlay.SignalUp();
                }
                else if ((btnFlags & Native.RI_MOUSE_RIGHT_BUTTON_DOWN) != 0 && _triggerMode != "alt-right")
                {
                    _isDragging = false;
                    _overlay.ForceCancelAndHide();
                }
                else if ((btnFlags & Native.RI_MOUSE_WHEEL) != 0)
                {
                    int deltaY = btnData > 0 ? -120 : 120;
                    _overlay.SignalWheel(deltaY);
                }
            }
            else if (_overlay.IsVisibleOverlay && !_isDragging)
            {
                if ((btnFlags & Native.RI_MOUSE_RIGHT_BUTTON_DOWN) != 0)
                {
                    _overlay.ForceCancelAndHide();
                }
                else if ((btnFlags & Native.RI_MOUSE_LEFT_BUTTON_DOWN) != 0)
                {
                    Native.POINT pt;
                    if (Native.GetCursorPos(out pt) && !_overlay.CurrentScreenBounds.Contains(pt.x, pt.y))
                    {
                        _overlay.ForceCancelAndHide();
                    }
                }
            }
        }

        private void SetupHookSelfHealing()
        {
            Native.GetCursorPos(out _lastPolledCursor);
            _lastHookTicks = Stopwatch.GetTimestamp();

            SystemEvents.SessionSwitch += OnSessionSwitch;
            SystemEvents.PowerModeChanged += OnPowerModeChanged;

            // Every 2s: if physical cursor moved on screen while our WH_MOUSE_LL hook received
            // zero callbacks for > 2.5s, Windows silently evicted the hook -> auto re-hook immediately!
            _hookHealthTimer = new System.Windows.Forms.Timer { Interval = 2000 };
            _hookHealthTimer.Tick += (s, e) =>
            {
                Native.POINT pt;
                if (!Native.GetCursorPos(out pt)) return;
                bool cursorMoved = (pt.x != _lastPolledCursor.x || pt.y != _lastPolledCursor.y);
                _lastPolledCursor = pt;

                long now = Stopwatch.GetTimestamp();
                double sinceLastHookSec = (now - Interlocked.Read(ref _lastHookTicks)) / (double)Stopwatch.Frequency;

                if (cursorMoved)
                {
                    if (sinceLastHookSec > 2.5)
                    {
                        if (_cursorMovedWithoutHookSince == 0)
                        {
                            _cursorMovedWithoutHookSince = now;
                        }
                        else if ((now - _cursorMovedWithoutHookSince) / (double)Stopwatch.Frequency >= 1.5)
                        {
                            _cursorMovedWithoutHookSince = 0;
                            ReinstallGlobalHook("silent_eviction_detected");
                        }
                    }
                    else
                    {
                        _cursorMovedWithoutHookSince = 0;
                    }
                }
            };
            _hookHealthTimer.Start();
        }

        private void OnSessionSwitch(object sender, SessionSwitchEventArgs e)
        {
            if (e.Reason == SessionSwitchReason.SessionUnlock || e.Reason == SessionSwitchReason.ConsoleConnect)
            {
                _overlay.BeginInvoke((Action)(() => ReinstallGlobalHook("session_unlock")));
            }
        }

        private void OnPowerModeChanged(object sender, PowerModeChangedEventArgs e)
        {
            if (e.Mode == PowerModes.Resume)
            {
                _overlay.BeginInvoke((Action)(() => ReinstallGlobalHook("power_resume")));
            }
        }

        private void ReinstallGlobalHook(string reason)
        {
            UninstallGlobalHook();
            InstallGlobalHook();
            Interlocked.Exchange(ref _lastHookTicks, Stopwatch.GetTimestamp());
            LogHostAsync("HOOK_REINSTALLED reason=" + reason + " id=" + _mouseHookId.ToInt64());
        }

        private void OnOverlayReady()
        {
            PushConfigToOverlay();
            _tray.ShowBalloonTip(2000, "AuraRing 已就绪", "随时按住 Alt + 鼠标左键 呼出轮盘；单击托盘图标打开设置", ToolTipIcon.None);
        }

        private void WatchdogTick(object sender, EventArgs e)
        {
            if (!_overlay.IsVisibleOverlay) return;

            // Only Esc is checked here!
            // NEVER check GetAsyncKeyState(VK_LBUTTON) because swallowing WM_LBUTTONDOWN
            // causes Windows to report VK_LBUTTON as up even while physically held!
            if (Native.IsKeyDown(Native.VK_ESCAPE))
            {
                _isDragging = false;
                _overlay.ForceCancelAndHide();
            }
        }

        private void OpenStudio()
        {
            if (_studio == null || _studio.IsDisposed)
            {
                _studio = new StudioForm(_distPath, _webViewDataDir, _appIcon, HandleWebMessage, PushConfigToStudio);
            }
            _studio.Show();
            if (_studio.WindowState == FormWindowState.Minimized) _studio.WindowState = FormWindowState.Normal;
            _studio.Activate();
        }

        private void ExitCleanly()
        {
            _watchdogTimer.Stop();
            if (_hookHealthTimer != null) _hookHealthTimer.Stop();
            SystemEvents.SessionSwitch -= OnSessionSwitch;
            SystemEvents.PowerModeChanged -= OnPowerModeChanged;
            UninstallGlobalHook();
            _tray.Visible = false;
            _tray.Dispose();
            if (_studio != null && !_studio.IsDisposed)
            {
                _studio.Dispose();
            }
            _overlay.Close();
            _ipcWindow.DestroyHandle();
            ExitThread();
        }

        private bool IsAutoStartEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Run", false))
                {
                    return key != null && key.GetValue("AuraRing") != null;
                }
            }
            catch { return false; }
        }

        private void ToggleAutoStart(ToolStripMenuItem item)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Run", true))
                {
                    if (key == null) return;
                    if (item.Checked)
                    {
                        key.DeleteValue("AuraRing", false);
                        item.Checked = false;
                    }
                    else
                    {
                        key.SetValue("AuraRing", "\"" + Application.ExecutablePath + "\"");
                        item.Checked = true;
                    }
                }
            }
            catch { }
        }

        private void LoadSavedTrigger()
        {
            if (!File.Exists(_configPath)) return;
            try
            {
                UpdateTriggerFromJson(File.ReadAllText(_configPath, Encoding.UTF8));
            }
            catch { }
        }

        private void PushConfigToOverlay()
        {
            if (!File.Exists(_configPath)) return;
            try
            {
                string raw = File.ReadAllText(_configPath, Encoding.UTF8);
                UpdateTriggerFromJson(raw);
                _overlay.PostHostJson("{\"type\":\"load_config\",\"config\":" + raw + "}");
            }
            catch { }
        }

        private void PushConfigToStudio()
        {
            if (_studio == null || !File.Exists(_configPath)) return;
            try
            {
                string raw = File.ReadAllText(_configPath, Encoding.UTF8);
                _studio.PostHostJson("{\"type\":\"load_config\",\"config\":" + raw + "}");
            }
            catch { }
        }

        private void UpdateTriggerFromJson(string configJson)
        {
            try
            {
                var obj = _json.Deserialize<Dictionary<string, object>>(configJson);
                if (obj != null && obj.ContainsKey("trigger") && obj["trigger"] != null)
                {
                    _triggerMode = obj["trigger"].ToString();
                }
            }
            catch { }
        }

        private void InstallGlobalHook()
        {
            _hookDelegate = MouseHookCallback;
            _mouseHookId = Native.SetWindowsHookEx(Native.WH_MOUSE_LL, _hookDelegate,
                Native.GetModuleHandle(null), 0);
            Interlocked.Exchange(ref _lastHookTicks, Stopwatch.GetTimestamp());
            LogHostAsync("HOOK_INSTALLED id=" + _mouseHookId.ToInt64() + " err=" + Marshal.GetLastWin32Error());
        }

        private void UninstallGlobalHook()
        {
            if (_mouseHookId != IntPtr.Zero)
            {
                Native.UnhookWindowsHookEx(_mouseHookId);
                _mouseHookId = IntPtr.Zero;
            }
        }

        private string DetectForegroundProfileId(IntPtr hwnd)
        {
            try
            {
                uint pid;
                Native.GetWindowThreadProcessId(hwnd, out pid);
                if (pid == 0) return "global";
                var proc = Process.GetProcessById((int)pid);
                string name = (proc.ProcessName ?? "").ToLowerInvariant();
                if (name.Contains("code") || name.Contains("cursor")) return "vscode";
                if (name.Contains("premiere")) return "premiere";
                if (name.Contains("figma")) return "figma";
            }
            catch { }
            return "global";
        }

        /// <summary>
        /// Ultra-fast, ZERO-blocking low-level mouse hook (< 0.01ms per event):
        /// - NEVER does disk I/O or Process.GetProcessById inside the hook callback (prevents Windows LowLevelHooksTimeout eviction!)
        /// - Stamps _lastHookTicks heartbeat on every event for automatic self-healing
        /// </summary>
        private IntPtr MouseHookCallback(int nCode, IntPtr wParam, IntPtr lParam)
        {
            if (nCode >= 0)
            {
                Interlocked.Exchange(ref _lastHookTicks, Stopwatch.GetTimestamp());
                int msg = wParam.ToInt32();

                // Fast-path exit for normal WM_MOUSEMOVE (99% of events) -> zero struct marshal overhead!
                if (msg == Native.WM_MOUSEMOVE)
                {
                    return Native.CallNextHookEx(_mouseHookId, nCode, wParam, lParam);
                }

                var info = (Native.MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Native.MSLLHOOKSTRUCT));

                bool isTriggerDown =
                    (_triggerMode == "alt-left" && msg == Native.WM_LBUTTONDOWN && Native.IsAltDown()) ||
                    (_triggerMode == "alt-right" && msg == Native.WM_RBUTTONDOWN && Native.IsAltDown()) ||
                    (_triggerMode == "middle-click" && msg == Native.WM_MBUTTONDOWN);

                bool isTriggerUp =
                    (_triggerMode == "alt-left" && msg == Native.WM_LBUTTONUP) ||
                    (_triggerMode == "alt-right" && msg == Native.WM_RBUTTONUP) ||
                    (_triggerMode == "middle-click" && msg == Native.WM_MBUTTONUP);

                if (isTriggerDown && !_overlay.IsVisibleOverlay && _overlay.IsReady)
                {
                    IntPtr fg = Native.GetForegroundWindow();
                    bool isStudioFg = _studio != null && !_studio.IsDisposed && fg == _studio.Handle;
                    if (!isStudioFg && fg != _overlay.Handle)
                    {
                        _lastForegroundHwnd = fg;
                        int x = info.pt.x;
                        int y = info.pt.y;
                        long nowTicks = Stopwatch.GetTimestamp();
                        _isDragging = true;
                        _dragStartedTicks = nowTicks;
                        Interlocked.Exchange(ref _lastTriggerDownTicks, nowTicks);
                        _overlay.BeginInvoke((Action)(() =>
                        {
                            string profId = DetectForegroundProfileId(fg);
                            LogHostAsync("HOOK_TRIGGER_DOWN x=" + x + " y=" + y + " prof=" + profId);
                            _overlay.ShowAtCursor(x, y, profId);
                        }));
                        return (IntPtr)1;
                    }
                }
                else if (_isDragging && _overlay.IsVisibleOverlay)
                {
                    if (msg == Native.WM_MOUSEWHEEL)
                    {
                        short wheelDelta = (short)((info.mouseData >> 16) & 0xFFFF);
                        int deltaY = wheelDelta > 0 ? -120 : 120;
                        _overlay.BeginInvoke((Action)(() => _overlay.SignalWheel(deltaY)));
                        return (IntPtr)1;
                    }
                    else if (msg == Native.WM_RBUTTONDOWN && _triggerMode != "alt-right")
                    {
                        _isDragging = false;
                        _overlay.BeginInvoke((Action)(() => _overlay.ForceCancelAndHide()));
                        return (IntPtr)1;
                    }
                    else if (isTriggerUp)
                    {
                        _isDragging = false;
                        Interlocked.Exchange(ref _lastTriggerUpTicks, Stopwatch.GetTimestamp());
                        _overlay.BeginInvoke((Action)(() =>
                        {
                            LogHostAsync("HOOK_TRIGGER_UP");
                            _overlay.SignalUp();
                        }));
                    }
                }
                else if (_overlay.IsVisibleOverlay && !_isDragging)
                {
                    if (msg == Native.WM_RBUTTONDOWN)
                    {
                        _overlay.BeginInvoke((Action)(() => _overlay.ForceCancelAndHide()));
                        return (IntPtr)1;
                    }
                    else if (msg == Native.WM_LBUTTONDOWN)
                    {
                        if (!_overlay.CurrentScreenBounds.Contains(info.pt.x, info.pt.y))
                        {
                            _overlay.BeginInvoke((Action)(() => _overlay.ForceCancelAndHide()));
                        }
                    }
                }
            }
            return Native.CallNextHookEx(_mouseHookId, nCode, wParam, lParam);
        }

        private void HandleWebMessage(string jsonStr)
        {
            try
            {
                var msg = _json.Deserialize<Dictionary<string, object>>(jsonStr);
                if (msg == null || !msg.ContainsKey("type")) return;
                string type = Convert.ToString(msg["type"]);

                if (type == "sync_config" && msg.ContainsKey("config"))
                {
                    string cfgJson = _json.Serialize(msg["config"]);
                    File.WriteAllText(_configPath, cfgJson, Encoding.UTF8);
                    UpdateTriggerFromJson(cfgJson);
                    _overlay.PostHostJson("{\"type\":\"load_config\",\"config\":" + cfgJson + "}");
                }
                else if (type == "js_listener_ready")
                {
                    LogHost("JS_LISTENER_READY");
                }
                else if (type == "js_error")
                {
                    LogHost("JS_ERROR " + Convert.ToString(msg.ContainsKey("message") ? msg["message"] : ""));
                }
                else if (type == "overlay_opened_ack")
                {
                    LogHost("JS_OPENED_ACK");
                }
                else if (type == "overlay_closed")
                {
                    _isDragging = false;
                    LogHost("JS_OVERLAY_CLOSED");
                    _overlay.HideOverlay();
                }
                else if (type == "open_studio")
                {
                    OpenStudio();
                }
                else if (type == "execute_action" && msg.ContainsKey("slot"))
                {
                    _isDragging = false;
                    _overlay.HideOverlay();
                    var slot = msg["slot"] as Dictionary<string, object>;
                    if (slot != null) ExecuteNativeSlot(slot);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine("WebMessage error: " + ex);
            }
        }

        private void ExecuteNativeSlot(Dictionary<string, object> slot)
        {
            string kind = slot.ContainsKey("kind") ? Convert.ToString(slot["kind"]) : "";
            string payload = slot.ContainsKey("payload") ? Convert.ToString(slot["payload"]) : "";

            Task.Run(() =>
            {
                try
                {
                    Native.ReleaseAltKeys();
                    Thread.Sleep(20);

                    if (kind == "prompt" || kind == "ai_pipeline") ExecutePastePrompt(payload);
                    else if (kind == "launch") ExecuteLaunch(payload);
                    else if (kind == "shortcut") ExecuteShortcut(payload);
                    else if (kind == "system") ExecuteSystemCommand(payload);
                }
                catch (Exception ex)
                {
                    Debug.WriteLine("ExecuteNativeSlot error: " + ex);
                }
            });
        }

        private void ExecutePastePrompt(string template)
        {
            string originalClip = GetClipboardTextSafe();
            string selectedText = "";

            if (template.Contains("{{selection}}"))
            {
                if (_lastForegroundHwnd != IntPtr.Zero) Native.SetForegroundWindow(_lastForegroundHwnd);
                Thread.Sleep(20);
                Native.SendKeyChord(new ushort[] { Native.VK_CONTROL }, (ushort)'C');
                Thread.Sleep(70);
                selectedText = GetClipboardTextSafe();
                if (selectedText == originalClip) selectedText = "";
            }

            string finalText = template
                .Replace("{{selection}}", selectedText)
                .Replace("{{clipboard}}", originalClip)
                .Replace("{{date}}", DateTime.Now.ToString("yyyy-MM-dd"))
                .Trim();

            if (string.IsNullOrEmpty(finalText)) return;

            SetClipboardTextSafe(finalText);
            if (_lastForegroundHwnd != IntPtr.Zero) Native.SetForegroundWindow(_lastForegroundHwnd);
            Thread.Sleep(30);
            Native.SendKeyChord(new ushort[] { Native.VK_CONTROL }, (ushort)'V');
        }

        private void ExecuteLaunch(string target)
        {
            if (string.IsNullOrWhiteSpace(target)) return;
            Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
        }

        private void ExecuteShortcut(string chord)
        {
            if (string.IsNullOrWhiteSpace(chord)) return;
            if (_lastForegroundHwnd != IntPtr.Zero) Native.SetForegroundWindow(_lastForegroundHwnd);
            Thread.Sleep(20);

            var parts = chord.Split(new[] { '+' }, StringSplitOptions.RemoveEmptyEntries);
            var mods = new List<ushort>();
            ushort mainKey = 0;

            foreach (var raw in parts)
            {
                string p = raw.Trim().ToLowerInvariant();
                if (p == "ctrl" || p == "control") mods.Add(Native.VK_CONTROL);
                else if (p == "alt") mods.Add(Native.VK_MENU);
                else if (p == "shift") mods.Add(Native.VK_SHIFT);
                else if (p == "win" || p == "meta") mods.Add(Native.VK_LWIN);
                else if (p == "space") mainKey = Native.VK_SPACE;
                else if (p == "delete" || p == "del") mainKey = Native.VK_DELETE;
                else if (p == "left") mainKey = Native.VK_LEFT;
                else if (p == "right") mainKey = Native.VK_RIGHT;
                else if (p == "`") mainKey = Native.VK_OEM_3;
                else if (p.Length == 1) mainKey = (ushort)char.ToUpperInvariant(p[0]);
            }

            if (mainKey != 0) Native.SendKeyChord(mods.ToArray(), mainKey);
        }

        private void ExecuteSystemCommand(string cmd)
        {
            if (cmd == "window.pin" && _lastForegroundHwnd != IntPtr.Zero)
            {
                long ex = Native.GetWindowExStyle(_lastForegroundHwnd);
                bool isTop = (ex & Native.WS_EX_TOPMOST) != 0;
                Native.SetWindowPos(_lastForegroundHwnd,
                    isTop ? Native.HWND_NOTOPMOST : Native.HWND_TOPMOST,
                    0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            }
            else if (cmd == "window.snap.left") ExecuteShortcut("Win+Left");
            else if (cmd == "window.snap.right") ExecuteShortcut("Win+Right");
            else if (cmd == "media.mute") Native.SendKeyChord(new ushort[0], Native.VK_VOLUME_MUTE);
            else if (cmd == "media.playpause") Native.SendKeyChord(new ushort[0], Native.VK_MEDIA_PLAY_PAUSE);
            else if (cmd == "system.lock") Native.LockWorkStation();
        }

        private void LogHostAsync(string line)
        {
            string path = Path.Combine(_appDataDir, "auraring.log");
            string entry = DateTime.Now.ToString("HH:mm:ss.fff") + " " + line + Environment.NewLine;
            ThreadPool.QueueUserWorkItem(_ =>
            {
                try { File.AppendAllText(path, entry, Encoding.UTF8); } catch { }
            });
        }

        private void LogHost(string line)
        {
            LogHostAsync(line);
        }

        private string GetClipboardTextSafe()
        {
            string res = "";
            _overlay.Invoke((Action)(() =>
            {
                try { if (Clipboard.ContainsText()) res = Clipboard.GetText(); } catch { }
            }));
            return res;
        }

        private void SetClipboardTextSafe(string text)
        {
            _overlay.Invoke((Action)(() =>
            {
                try { Clipboard.SetText(text); } catch { }
            }));
        }
    }

    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            try { Native.SetProcessDpiAwarenessContext(Native.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); } catch { }

            bool createdNew;
            using (var mutex = new Mutex(true, "AuraRing_SingleInstance_v1", out createdNew))
            {
                if (!createdNew)
                {
                    // Already running in tray -> silently signal it to open the Settings window!
                    Native.PostMessage(Native.HWND_BROADCAST, Native.WM_AURARING_SHOW_STUDIO, IntPtr.Zero, IntPtr.Zero);
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                string exeDir = AppDomain.CurrentDomain.BaseDirectory;
                string distPath = Path.Combine(exeDir, "dist");
                if (!Directory.Exists(distPath))
                {
                    MessageBox.Show("未找到前端资源目录：\n" + distPath, "AuraRing 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return;
                }

                bool openSettings = false;
                foreach (var a in args)
                {
                    if (a == "--settings") openSettings = true;
                }

                Application.Run(new AuraRingTrayContext(distPath, openSettings));
            }
        }
    }
}
