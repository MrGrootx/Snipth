
using System;
using System.IO;
using System.Runtime.InteropServices;

internal static class Program
{
    private const uint SRCCOPY = 0x00CC0020;
    private const int BMP_HEADER_SIZE = 14 + 40;

    [StructLayout(LayoutKind.Sequential)]
    private struct BITMAPINFOHEADER
    {
        public uint biSize;
        public int biWidth;
        public int biHeight;
        public ushort biPlanes;
        public ushort biBitCount;
        public uint biCompression;
        public uint biSizeImage;
        public int biXPelsPerMeter;
        public int biYPelsPerMeter;
        public uint biClrUsed;
        public uint biClrImportant;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr GetDC(IntPtr window);

    [DllImport("user32.dll")]
    private static extern int ReleaseDC(IntPtr window, IntPtr dc);

    [DllImport("user32.dll")]
    private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

    [DllImport("user32.dll")]
    private static extern bool SetProcessDPIAware();

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateCompatibleDC(IntPtr dc);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteDC(IntPtr dc);

    [DllImport("gdi32.dll")]
    private static extern IntPtr SelectObject(IntPtr dc, IntPtr gdiObject);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr gdiObject);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern bool BitBlt(
        IntPtr destination, int x, int y, int width, int height,
        IntPtr source, int sourceX, int sourceY, uint operation);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateDIBSection(
        IntPtr dc, ref BITMAPINFOHEADER info, uint usage,
        out IntPtr bits, IntPtr section, uint offset);

    private const int DWMWA_TRANSITIONS_FORCEDISABLED = 3;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(
        IntPtr window, int attribute, ref int value, int size);

    private static int Main()
    {
        UsePhysicalPixels();
        Reply("ready");

        string line;
        while ((line = Console.In.ReadLine()) != null)
        {
            string[] parts = line.Split(' ');
            if (parts[0] == "quit")
            {
                break;
            }
            if (parts[0] == "noanim" && parts.Length == 3)
            {
                // Overlays must appear at once, without Windows' zoom-in animation.
                int disabled = 1;
                int result = DwmSetWindowAttribute(
                    new IntPtr(long.Parse(parts[2])),
                    DWMWA_TRANSITIONS_FORCEDISABLED, ref disabled, sizeof(int));
                Reply(result == 0
                    ? "done " + parts[1]
                    : "fail " + parts[1] + " DwmSetWindowAttribute 0x" + result.ToString("X8"));
                continue;
            }
            if (parts[0] != "grab" || parts.Length < 7)
            {
                continue;
            }

            string id = parts[1];
            try
            {
                int x = int.Parse(parts[2]);
                int y = int.Parse(parts[3]);
                int width = int.Parse(parts[4]);
                int height = int.Parse(parts[5]);
                // The path is last and may contain spaces.
                string path = string.Join(" ", parts, 6, parts.Length - 6);
                Grab(x, y, width, height, path);
                Reply("done " + id);
            }
            catch (Exception error)
            {
                Reply("fail " + id + " " + error.Message.Replace('\n', ' '));
            }
        }
        return 0;
    }

    /// <summary>
    /// Coordinates and sizes in real screen pixels on every monitor, whatever
    /// its scaling, matching what the app asks for.
    /// </summary>
    private static void UsePhysicalPixels()
    {
        try
        {
            if (SetProcessDpiAwarenessContext(new IntPtr(-4)))
            {
                return;
            }
        }
        catch (EntryPointNotFoundException)
        {
        }
        SetProcessDPIAware();
    }

    private static unsafe void Grab(int x, int y, int width, int height, string path)
    {
        if (width <= 0 || height <= 0)
        {
            throw new ArgumentException("empty rectangle");
        }

        IntPtr screen = GetDC(IntPtr.Zero);
        IntPtr memory = CreateCompatibleDC(screen);
        var info = new BITMAPINFOHEADER
        {
            biSize = 40,
            biWidth = width,
            biHeight = -height,
            biPlanes = 1,
            biBitCount = 32,
            biSizeImage = (uint)(width * height * 4),
        };
        IntPtr bits;
        IntPtr bitmap = CreateDIBSection(screen, ref info, 0, out bits, IntPtr.Zero, 0);
        if (bitmap == IntPtr.Zero)
        {
            DeleteDC(memory);
            ReleaseDC(IntPtr.Zero, screen);
            throw new InvalidOperationException("could not allocate the bitmap");
        }
        IntPtr previous = SelectObject(memory, bitmap);

        try
        {
            if (!BitBlt(memory, 0, 0, width, height, screen, x, y, SRCCOPY))
            {
                throw new InvalidOperationException(
                    "BitBlt failed (" + Marshal.GetLastWin32Error() + ")");
            }

            int size = width * height * 4;
            byte* pixels = (byte*)bits;
            for (int i = 3; i < size; i += 4)
            {
                pixels[i] = 255;
            }

            using (var file = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.Read, 1 << 16))
            {
                byte[] header = BmpHeader(width, height);
                file.Write(header, 0, header.Length);
                using (var source = new UnmanagedMemoryStream(pixels, size))
                {
                    source.CopyTo(file, 1 << 20);
                }
            }
        }
        finally
        {
            SelectObject(memory, previous);
            DeleteObject(bitmap);
            DeleteDC(memory);
            ReleaseDC(IntPtr.Zero, screen);
        }
    }

    private static byte[] BmpHeader(int width, int height)
    {
        int imageSize = width * height * 4;
        var header = new byte[BMP_HEADER_SIZE];
        using (var writer = new BinaryWriter(new MemoryStream(header)))
        {
            writer.Write((byte)'B');
            writer.Write((byte)'M');
            writer.Write(BMP_HEADER_SIZE + imageSize);
            writer.Write(0);
            writer.Write(BMP_HEADER_SIZE);
            writer.Write(40);
            writer.Write(width);
            writer.Write(-height);
            writer.Write((short)1);
            writer.Write((short)32);
            writer.Write(0);
            writer.Write(imageSize);
            writer.Write(2835);
            writer.Write(2835);
            writer.Write(0);
            writer.Write(0);
        }
        return header;
    }

    private static void Reply(string message)
    {
        Console.Out.WriteLine(message);
        Console.Out.Flush();
    }
}
