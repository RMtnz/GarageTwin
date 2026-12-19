// apps/desktop/tools/launcher/Program.cs
// Lanzador nativo de GarageTwin para Windows x64. Se compila con csc.exe de .NET Framework 4.x (C# 5),
// sin dependencias externas ni WinForms. No contiene reglas de dominio: solo arranca el runtime Node
// incluido con apps\desktop\server.ts, espera a que el puerto local acepte conexiones y abre el
// navegador del sistema. El procedimiento y el estado viven en el servidor y en packages/sim-core.
//
// Variables de entorno:
//   GT_PORT                  puerto local 1..65535 (por defecto 4173)
//   GARAGE_TWIN_NO_BROWSER=1 no abre el navegador (pruebas / arranque manual)
// El resto de variables del servidor (GT_HOST, GT_ACCESS_TOKEN, GT_ALLOWED_HOSTS) se heredan tal cual.

using System;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("GarageTwin")]
[assembly: AssemblyProduct("GarageTwin")]
[assembly: AssemblyDescription("Lanzador local de GarageTwin: arranca el servidor incluido y abre el navegador.")]
[assembly: AssemblyCompany("GarageTwin")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace GarageTwin.Launcher
{
    internal static class Program
    {
        private const int DefaultPort = 4173;
        private const int StartTimeoutMs = 20000;
        private const int PollIntervalMs = 250;
        private const int ConnectTimeoutMs = 300;

        private static int Main(string[] args)
        {
            try { Console.OutputEncoding = new UTF8Encoding(false); }
            catch { /* consola sin soporte UTF-8: se sigue con la codificación por defecto */ }

            string root = AppDomain.CurrentDomain.BaseDirectory;
            string nodePath = Path.Combine(root, "runtime", "node.exe");
            string serverRel = Path.Combine("apps", "desktop", "server.ts");
            string serverPath = Path.Combine(root, serverRel);
            string noBrowser = Environment.GetEnvironmentVariable("GARAGE_TWIN_NO_BROWSER");
            bool openBrowser = noBrowser != "1";

            // 1) Puerto: GT_PORT (por defecto 4173), entero 1..65535.
            string rawPort = Environment.GetEnvironmentVariable("GT_PORT");
            int port;
            if (rawPort == null || rawPort.Length == 0)
            {
                port = DefaultPort;
            }
            else if (!TryParsePort(rawPort, out port))
            {
                Console.Error.WriteLine("Puerto inválido en GT_PORT: \"" + rawPort + "\". Usa un entero entre 1 y 65535 (por ejemplo 4173).");
                return 2;
            }

            // 2) Piezas obligatorias de la app.
            if (!File.Exists(nodePath))
            {
                Console.Error.WriteLine("No se encuentra el runtime incluido: " + nodePath);
                Console.Error.WriteLine("Descomprime la carpeta completa de GarageTwin (GarageTwin.exe y runtime\\node.exe deben estar juntos).");
                return 1;
            }
            if (!File.Exists(serverPath))
            {
                Console.Error.WriteLine("No se encuentra el servidor de la app: " + serverPath);
                Console.Error.WriteLine("Descomprime la carpeta completa de GarageTwin manteniendo su estructura de carpetas.");
                return 1;
            }

            string url = "http://127.0.0.1:" + port.ToString() + "/";

            // 3) Si el puerto ya acepta conexiones en 127.0.0.1, ya hay un GarageTwin en marcha:
            //    se abre el navegador y se sale sin arrancar otro servidor.
            if (IsPortOpen(port))
            {
                Console.WriteLine("GarageTwin ya está en marcha en " + url);
                if (openBrowser)
                {
                    OpenBrowser(url);
                }
                else
                {
                    Console.WriteLine("GARAGE_TWIN_NO_BROWSER=1: no se abre el navegador.");
                }
                return 0;
            }

            // 4) Arrancar el servidor con el Node incluido (hereda entorno y consola).
            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = nodePath;
            psi.Arguments = "\"" + serverRel + "\" " + port.ToString();
            psi.WorkingDirectory = root;
            psi.UseShellExecute = false;
            psi.CreateNoWindow = false;

            Process child = null;
            bool interrupted = false;
            ConsoleCancelEventHandler cancelHandler = delegate(object sender, ConsoleCancelEventArgs e)
            {
                // Ctrl+C: se marca la interrupción y se detiene el hijo; la salida ordenada la hace Main.
                e.Cancel = true;
                interrupted = true;
                StopChild(child);
            };
            Console.CancelKeyPress += cancelHandler;

            try
            {
                try
                {
                    child = Process.Start(psi);
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("No se pudo iniciar el servidor con " + nodePath + ": " + ex.Message);
                    return 1;
                }
                if (child == null)
                {
                    Console.Error.WriteLine("No se pudo iniciar el servidor con " + nodePath + ".");
                    return 1;
                }

                // 5) Esperar a que el puerto acepte conexión (hasta ~20 s, sondeo cada 250 ms).
                bool ready = false;
                Stopwatch sw = Stopwatch.StartNew();
                while (sw.ElapsedMilliseconds < StartTimeoutMs)
                {
                    if (interrupted) break;
                    if (child.HasExited) break;
                    if (IsPortOpen(port))
                    {
                        ready = true;
                        break;
                    }
                    Thread.Sleep(PollIntervalMs);
                }

                if (interrupted)
                {
                    StopChild(child);
                    return 0;
                }
                if (!ready)
                {
                    if (child.HasExited)
                    {
                        int code = child.ExitCode;
                        Console.Error.WriteLine("El servidor de GarageTwin terminó antes de abrir el puerto " + port.ToString() + " (código " + code.ToString() + ").");
                        return code;
                    }
                    Console.Error.WriteLine("El servidor de GarageTwin no respondió en " + (StartTimeoutMs / 1000).ToString() + " s en 127.0.0.1:" + port.ToString() + ". Se detiene.");
                    StopChild(child);
                    return 1;
                }

                // 6) Servidor listo: mensaje breve y navegador por defecto.
                Console.WriteLine("GarageTwin abierto en " + url + " — cierra esta ventana o pulsa Ctrl+C para detener.");
                if (openBrowser)
                {
                    OpenBrowser(url);
                }
                else
                {
                    Console.WriteLine("GARAGE_TWIN_NO_BROWSER=1: no se abre el navegador.");
                }

                // 7) Esperar al hijo y devolver su código de salida.
                child.WaitForExit();
                return interrupted ? 0 : child.ExitCode;
            }
            finally
            {
                Console.CancelKeyPress -= cancelHandler;
                StopChild(child);
            }
        }

        private static bool TryParsePort(string raw, out int port)
        {
            port = 0;
            if (raw == null) return false;
            string s = raw.Trim();
            if (s.Length == 0 || s.Length > 5) return false;
            for (int i = 0; i < s.Length; i++)
            {
                if (s[i] < '0' || s[i] > '9') return false;
            }
            int value;
            if (!Int32.TryParse(s, out value)) return false;
            if (value < 1 || value > 65535) return false;
            port = value;
            return true;
        }

        private static bool IsPortOpen(int port)
        {
            TcpClient client = null;
            try
            {
                client = new TcpClient();
                IAsyncResult ar = client.BeginConnect("127.0.0.1", port, null, null);
                bool completed = ar.AsyncWaitHandle.WaitOne(ConnectTimeoutMs, false);
                if (!completed) return false;
                client.EndConnect(ar);
                return client.Connected;
            }
            catch
            {
                return false;
            }
            finally
            {
                if (client != null)
                {
                    try { client.Close(); }
                    catch { }
                }
            }
        }

        private static void OpenBrowser(string url)
        {
            try
            {
                ProcessStartInfo info = new ProcessStartInfo(url);
                info.UseShellExecute = true;
                Process.Start(info);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("No se pudo abrir el navegador automáticamente (" + ex.Message + "). Abre esta dirección: " + url);
            }
        }

        private static void StopChild(Process child)
        {
            if (child == null) return;
            try
            {
                if (!child.HasExited)
                {
                    child.Kill();
                    child.WaitForExit(3000);
                }
            }
            catch
            {
                // el hijo ya terminó o no se puede señalar: nada que hacer
            }
        }
    }
}
