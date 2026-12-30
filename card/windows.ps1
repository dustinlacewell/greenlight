# What only Windows can tell the line's broker (system.ts, presence.ts). One question a line, one line of JSON as answer; null: it can't be told.
#   began N      when program N was started      above N      the names of the programs that started it, the next one first
#   below N      the programs that N has started and that still run      senses      when somebody last touched mouse or keyboard,
# how loud the loudspeaker is, how hot the card is. Never what was touched or what is played. It ends when nobody asks any more.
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

function Below($n) {
  $found = @($n); $out = @(); $all = Get-CimInstance $programs -Property ProcessId, ParentProcessId
  for ($i = 0; $i -lt $found.Count; $i++) {
    foreach ($p in $all) { if ($p.ParentProcessId -eq $found[$i] -and $found -notcontains [int]$p.ProcessId) { $found += [int]$p.ProcessId; $out += [int]$p.ProcessId } }
  }
  , $out
}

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
  $what, $n = $line -split ' '
  try {
    $answer = switch ($what) { 'began' { Began ([int]$n) } 'above' { Above ([int]$n) } 'below' { Below ([int]$n) } 'senses' { Senses } }
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject $answer))
  } catch { [Console]::Out.WriteLine('null') }
}
