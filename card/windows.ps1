# What only Windows can tell a keeper (system.ts). One question a line, one line of JSON as answer; null: it can't be told.
#   gather N    from now on, all that N starts belongs together, and all that those start; it ends when we end. Answer: N and we, and since when
#   left        the programs that belong there and still run, N too
#   began N     when program N was started
# learn.microsoft.com/windows/win32/procthread/job-objects. Built without a compiler, which would cost each job half a second.
$ErrorActionPreference = 'Stop'
$made = [AppDomain]::CurrentDomain.DefineDynamicAssembly((New-Object Reflection.AssemblyName 'Kernel'), 'Run').DefineDynamicModule('Kernel').DefineType('Kernel', 'Public')
$p = [IntPtr]; $i = [int]; $b = [bool]; $a = [byte[]]
foreach ($f in @('CreateJobObjectW', $p, @($p, $p)), @('AssignProcessToJobObject', $b, @($p, $p)), @('SetInformationJobObject', $b, @($p, $i, $a, $i)), @('QueryInformationJobObject', $b, @($p, $i, $a, $i, $p))) {
  $made.DefinePInvokeMethod($f[0], 'kernel32.dll', 'Public, Static, PinvokeImpl', 'Standard', $f[1], [Type[]]$f[2], 'Winapi', 'Unicode').SetImplementationFlags('PreserveSig')
}
$k = $made.CreateType(); $none = [IntPtr]::Zero
function Well($answer) { if (-not $answer) { throw 'Windows says no' } }
function Program($n) { @{ process = $n; began = "$([Diagnostics.Process]::GetProcessById($n).StartTime.ToFileTimeUtc())" } }

function Gather($n) {
  $script:job = $k::CreateJobObjectW($none, $none)
  $limits = New-Object byte[] 144; $limits[17] = 0x28   # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE; _BREAKAWAY_OK, or programs that ask for it would not start
  Well ($k::SetInformationJobObject($job, 9, $limits, 144))
  Well ($k::AssignProcessToJobObject($job, [Diagnostics.Process]::GetProcessById($n).Handle))
  @{ us = @((Program $n), (Program $PID)) }
}
function Left {
  $list = New-Object byte[] 32776; Well ($k::QueryInformationJobObject($job, 3, $list, $list.Length, $none))
  , @(for ($i = 0; $i -lt [BitConverter]::ToInt32($list, 4); $i++) { [int][BitConverter]::ToInt64($list, 8 + 8 * $i) })
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  $what, $n = $line -split ' '
  try { [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 4 -InputObject $(switch ($what) { 'gather' { Gather ([int]$n) } 'left' { Left } 'began' { (Program ([int]$n)).began } })))
  } catch { [Console]::Out.WriteLine('null') }
}
