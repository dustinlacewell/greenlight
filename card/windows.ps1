# What only Windows can tell the line's broker (system.ts, presence.ts). One question a line, one line of JSON as answer; null: it can't be told.
#   began N      when program N was started      above N      the names of the programs that started it, the next one first
#   gather N NAME      from now on, all that N starts belongs together under this name, and all that those start
#   in NAME            the programs that belong there and still run, N too; [] when there is no such name
#   outside FOLDER COMMAND      starts a program that does not belong where we belong, and gives its number; both words in base64
#   senses       when somebody last touched mouse or keyboard, how loud the loudspeaker is, how hot the card is. Never what was touched or what is played
# It ends when nobody asks any more.
$ErrorActionPreference = 'Stop'
$programs = 'Win32_Process'

function Began($n) { "$([Diagnostics.Process]::GetProcessById($n).StartTime.ToFileTimeUtc())" }

function Above($n) {
  $all = @{}; $names = @(); $seen = @{}
  foreach ($p in Get-CimInstance $programs -Property ProcessId, ParentProcessId, Name) { $all[[int]$p.ProcessId] = $p }
  while ($all.ContainsKey($n) -and -not $seen.ContainsKey($n)) {
    $seen[$n] = 1; $n = [int]$all[$n].ParentProcessId
    if ($all.ContainsKey($n)) { $names += ($all[$n].Name.ToLower() -replace '\.exe$', '') }
  }
  , $names
}

# learn.microsoft.com/windows/win32/procthread/job-objects: a program belongs to the job object of the one that started it, however short that one lived.
# Built without a compiler, which would cost each job half a second.
$jobs = @{}
function Kernel {
  if ($script:kernel) { return $script:kernel }
  $made = [AppDomain]::CurrentDomain.DefineDynamicAssembly((New-Object Reflection.AssemblyName 'Kernel'), 'Run').DefineDynamicModule('Kernel').DefineType('Kernel', 'Public')
  $p = [IntPtr]; $i = [int]; $b = [bool]; $s = [string]; $a = [byte[]]
  foreach ($f in @('CreateJobObjectW', $p, @($p, $s)), @('OpenJobObjectW', $p, @($i, $b, $s)), @('AssignProcessToJobObject', $b, @($p, $p)), @('SetInformationJobObject', $b, @($p, $i, $a, $i)),
    @('QueryInformationJobObject', $b, @($p, $i, $a, $i, $p)), @('CreateProcessW', $b, @($p, $s, $p, $p, $b, $i, $p, $s, $a, $a)), @('CloseHandle', $b, @($p))) {
    $made.DefinePInvokeMethod($f[0], 'kernel32.dll', 'Public, Static, PinvokeImpl', 'Standard', $f[1], [Type[]]$f[2], 'Winapi', 'Unicode').SetImplementationFlags('PreserveSig')
  }
  $script:kernel = $made.CreateType(); $script:kernel
}
function Well($answer) { if (-not $answer -or ($answer -is [IntPtr] -and $answer -eq [IntPtr]::Zero)) { throw 'Windows says no' }; $answer }

function Gather($n, $name) {
  $k = Kernel; $job = Well ($k::CreateJobObjectW([IntPtr]::Zero, "Local\$name"))
  $limits = New-Object byte[] 144; $limits[17] = 8   # JOB_OBJECT_LIMIT_BREAKAWAY_OK: whoever asks for it may start one outside, and nobody is ended with us
  $null = Well ($k::SetInformationJobObject($job, 9, $limits, 144))
  $null = Well ($k::AssignProcessToJobObject($job, [Diagnostics.Process]::GetProcessById($n).Handle))
  $jobs[$name] = $job; $true
}
function In-Job($name) {
  $k = Kernel
  if (-not $jobs[$name]) { $job = $k::OpenJobObjectW(4, $false, "Local\$name"); if ($job -eq [IntPtr]::Zero) { return , @() }; $jobs[$name] = $job }   # 4: JOB_OBJECT_QUERY
  $list = New-Object byte[] 32776; $null = Well ($k::QueryInformationJobObject($jobs[$name], 3, $list, $list.Length, [IntPtr]::Zero))
  $out = @(for ($i = 0; $i -lt [BitConverter]::ToInt32($list, 4); $i++) { [int][BitConverter]::ToInt64($list, 8 + 8 * $i) })
  if (-not $out.Count) { $null = $k::CloseHandle($jobs[$name]); $jobs.Remove($name) }
  , $out
}
function Outside($folder, $line) {
  $k = Kernel; $start = New-Object byte[] 104; $start[0] = 104; $start[60] = 1; $made = New-Object byte[] 24   # STARTF_USESHOWWINDOW, and the window hidden
  $null = Well ($k::CreateProcessW([IntPtr]::Zero, $line, [IntPtr]::Zero, [IntPtr]::Zero, $false, 0x09000000, [IntPtr]::Zero, $folder, $start, $made))   # CREATE_NO_WINDOW, CREATE_BREAKAWAY_FROM_JOB
  foreach ($at in 0, 8) { $null = $k::CloseHandle([IntPtr][BitConverter]::ToInt64($made, $at)) }
  [BitConverter]::ToInt32($made, 16)
}
function Text($words) { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($words)) }

# learn.microsoft.com: winuser GetLastInputInfo; endpointvolume IAudioMeterInformation.GetPeakValue; docs.nvidia.com: nvmlDeviceGetTemperature
$source = @'
using System; using System.Runtime.InteropServices;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IEnumerator { int Skip(); [PreserveSig] int GetDefault(int flow, int role, out IDevice device); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IDevice { [PreserveSig] int Activate(ref Guid id, int contexts, IntPtr given, [MarshalAs(UnmanagedType.IUnknown)] out object thing); }
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMeter { [PreserveSig] int GetPeak(out float peak); }
public static class Senses {
  [StructLayout(LayoutKind.Sequential)] struct Info { public uint size; public uint tick; }
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref Info info);
  [DllImport("kernel32.dll")] static extern uint GetTickCount();
  [DllImport("nvml.dll")] static extern int nvmlInit_v2();
  [DllImport("nvml.dll")] static extern int nvmlDeviceGetHandleByIndex_v2(uint index, out IntPtr card);
  [DllImport("nvml.dll")] static extern int nvmlDeviceGetTemperature(IntPtr card, int sensor, out uint degrees);
  static IMeter meter; static IntPtr card;
  static void Well(int answer) { if (answer != 0) throw new Exception("" + answer); }
  public static double Untouched() {
    var info = new Info(); info.size = 8;
    if (!GetLastInputInfo(ref info)) throw new Exception();
    uint since = unchecked(GetTickCount() - info.tick);
    return since > 0xf0000000 ? 0 : since / 1000.0; // the tick of a touch may lie a little after now
  }
  public static double Loudness() {
    if (meter == null) {
      IDevice device; object thing; var id = typeof(IMeter).GUID;
      Well(((IEnumerator)(object)new Enumerator()).GetDefault(0, 1, out device));
      Well(device.Activate(ref id, 23, IntPtr.Zero, out thing));
      meter = (IMeter)thing;
    }
    float peak; Well(meter.GetPeak(out peak)); return peak;
  }
  public static double Heat() {
    if (card == IntPtr.Zero) { Well(nvmlInit_v2()); Well(nvmlDeviceGetHandleByIndex_v2(0, out card)); }
    uint degrees; Well(nvmlDeviceGetTemperature(card, 0, out degrees)); return degrees;
  }
}
'@
function Senses {
  if (-not ('Senses' -as [type])) { Add-Type -TypeDefinition $source }
  $out = @{}
  foreach ($one in 'Untouched', 'Loudness', 'Heat') { try { $out[$one.ToLower()] = [Senses]::$one.Invoke() } catch { $out[$one.ToLower()] = $null } }
  $out
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  $what, $n, $more = $line -split ' '
  try {
    $answer = switch ($what) { 'began' { Began ([int]$n) } 'above' { Above ([int]$n) } 'gather' { Gather ([int]$n) $more } 'in' { In-Job $n } 'outside' { Outside (Text $n) (Text $more) } 'senses' { Senses } }
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject $answer))
  } catch { [Console]::Out.WriteLine('null') }
}
