using System;
using System.Runtime.InteropServices;
using System.Threading;

internal static class Program
{
    private const int WH_KEYBOARD_LL = 13;
    private const int HC_ACTION = 0;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const uint WM_QUIT = 0x0012;
    private const int VK_SHIFT = 0x10;
    private const int VK_CONTROL = 0x11;
    private const int VK_MENU = 0x12;
    private const int VK_LWIN = 0x5B;
    private const int VK_RWIN = 0x5C;
    private const uint VK_S = 0x53;
    private const ushort VK_DUMMY = 0xFF;
    private const int INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_KEYUP = 0x0002;

    [StructLayout(LayoutKind.Sequential)]
    private struct KBDLLHOOKSTRUCT
    {
        public uint vkCode;
        public uint scanCode;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public int x;
        public int y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KEYBDINPUT
    {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct InputUnion
    {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT
    {
        public int type;
        public InputUnion u;
    }

    private delegate IntPtr LowLevelKeyboardProc(int code, IntPtr message, IntPtr data);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SetWindowsHookExW(int idHook, LowLevelKeyboardProc callback, IntPtr module, uint threadId);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnhookWindowsHookEx(IntPtr hook);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr message, IntPtr data);

    [DllImport("user32.dll")]
    private static extern short GetAsyncKeyState(int virtualKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint count, INPUT[] inputs, int size);

    [DllImport("user32.dll")]
    private static extern int GetMessageW(out MSG message, IntPtr window, uint min, uint max);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG message);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessageW(ref MSG message);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessageW(uint threadId, uint message, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr GetModuleHandleW(string moduleName);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);

    [DllImport("user32.dll")]
    private static extern bool BringWindowToTop(IntPtr window);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr window);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr window, IntPtr processId);

    [DllImport("user32.dll")]
    private static extern bool AttachThreadInput(uint attach, uint attachTo, bool join);


    private static readonly LowLevelKeyboardProc Callback = OnKeyEvent;
    private static readonly AutoResetEvent ShortcutSignal = new AutoResetEvent(false);
    private static readonly object StdoutLock = new object();
    private static IntPtr hook = IntPtr.Zero;
    private static int pendingPresses;
    private static bool swallowingS;
    private static uint mainThreadId;

    private static int Main()
    {
        mainThreadId = GetCurrentThreadId();

        bool createdNew;
        using (var mutex = new Mutex(true, @"Local\SniplyKeyhook", out createdNew))
        {
            if (!createdNew)
            {
                WriteLine("error busy 0");
                return 3;
            }

            Thread.CurrentThread.Priority = ThreadPriority.AboveNormal;

            hook = SetWindowsHookExW(WH_KEYBOARD_LL, Callback, GetModuleHandleW(null), 0);
            if (hook == IntPtr.Zero)
            {
                WriteLine("error hook " + Marshal.GetLastWin32Error());
                return 2;
            }

            StartBackground(ReportShortcuts);
            StartBackground(WatchStdin);
            WriteLine("ready " + System.Diagnostics.Process.GetCurrentProcess().Id);

            MSG message;
            while (GetMessageW(out message, IntPtr.Zero, 0, 0) > 0)
            {
                TranslateMessage(ref message);
                DispatchMessageW(ref message);
            }

            UnhookWindowsHookEx(hook);
            WriteLine("bye");
            mutex.ReleaseMutex();
        }
        return 0;
    }

    private static IntPtr OnKeyEvent(int code, IntPtr message, IntPtr data)
    {
        if (code == HC_ACTION)
        {
            var key = (KBDLLHOOKSTRUCT)Marshal.PtrToStructure(data, typeof(KBDLLHOOKSTRUCT));
            if (key.vkCode == VK_S)
            {
                int kind = message.ToInt32();
                bool isKeyDown = kind == WM_KEYDOWN || kind == WM_SYSKEYDOWN;
                if (isKeyDown)
                {
                    if (swallowingS)
                    {
                        return (IntPtr)1; 
                    }
                    bool win = IsDown(VK_LWIN) || IsDown(VK_RWIN);
                    bool otherModifier = IsDown(VK_CONTROL) || IsDown(VK_MENU);
                    if (win && IsDown(VK_SHIFT) && !otherModifier)
                    {
                        swallowingS = true;
                        TapDummyKey();
                        Interlocked.Increment(ref pendingPresses);
                        ShortcutSignal.Set();
                        return (IntPtr)1;
                    }
                }
                else if (swallowingS)
                {
                    swallowingS = false;
                    return (IntPtr)1;  
                }
            }
        }
        return CallNextHookEx(hook, code, message, data);
    }

    private static bool IsDown(int virtualKey)
    {
        return (GetAsyncKeyState(virtualKey) & 0x8000) != 0;
    }

    private static void TapDummyKey()
    {
        var inputs = new INPUT[2];
        inputs[0].type = INPUT_KEYBOARD;
        inputs[0].u.ki.wVk = VK_DUMMY;
        inputs[1].type = INPUT_KEYBOARD;
        inputs[1].u.ki.wVk = VK_DUMMY;
        inputs[1].u.ki.dwFlags = KEYEVENTF_KEYUP;
        SendInput(2, inputs, Marshal.SizeOf(typeof(INPUT)));
    }

    private static void ReportShortcuts()
    {
        while (ShortcutSignal.WaitOne())
        {
            while (Interlocked.CompareExchange(ref pendingPresses, 0, 0) > 0)
            {
                Interlocked.Decrement(ref pendingPresses);
                WriteLine("shortcut");
            }
        }
    }

    private static void WatchStdin()
    {
        try
        {
            string line;
            while ((line = Console.In.ReadLine()) != null)
            {
                string command = line.Trim();
                if (command == "quit")
                {
                    break;
                }
                if (command.StartsWith("focus ", StringComparison.Ordinal))
                {
                    long handle;
                    if (long.TryParse(command.Substring(6), out handle))
                    {
                        Focus(new IntPtr(handle));
                    }
                }
            }
        }
        catch (Exception)
        {
        }
        PostThreadMessageW(mainThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
    }

    // Windows only lets the app that received the last key press take the
    // foreground. The shortcut came to this helper, not to Sniply, so the
    // helper brings Sniply's window forward: joining the foreground thread's
    // input queue lets SetForegroundWindow succeed.
    private static void Focus(IntPtr window)
    {
        if (!IsWindow(window))
        {
            WriteLine("focus missing");
            return;
        }
        uint self = GetCurrentThreadId();
        uint foreground = GetWindowThreadProcessId(GetForegroundWindow(), IntPtr.Zero);
        bool attached = foreground != 0 && foreground != self && AttachThreadInput(self, foreground, true);
        try
        {
            BringWindowToTop(window);
            SetForegroundWindow(window);
        }
        finally
        {
            if (attached)
            {
                AttachThreadInput(self, foreground, false);
            }
        }
        WriteLine(GetForegroundWindow() == window ? "focus ok" : "focus failed");
    }

    private static void StartBackground(ThreadStart work)
    {
        var thread = new Thread(work);
        thread.IsBackground = true;
        thread.Start();
    }

    private static void WriteLine(string line)
    {
        lock (StdoutLock)
        {
            try
            {
                Console.Out.WriteLine(line);
                Console.Out.Flush();
            }
            catch (Exception)
            {
            }
        }
    }
}
