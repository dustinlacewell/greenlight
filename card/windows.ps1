# What only Windows can tell a keeper (system.ts). One question a line, one line of JSON as answer; null: it can't be told.
#   gather N    from now on, all that N starts belongs together, and all that those start. Answer: N and we, and since when
#   left        the programs that belong there and have not ended for good, N too
#   began N     when program N was started; null: it has ended for good
# When N ends, we end all of that, and stay until it is gone. So whoever waits for us waits for all of it.
# A program loses its files, its pipes and its exit code first and its memory last: only its handle tells when it has ended for good.
# learn.microsoft.com/windows/win32/procthread/job-objects. Built without a compiler, which would cost each job half a second.
$ErrorActionPreference = 'Stop'
$made = [AppDomain]::CurrentDomain.DefineDynamicAssembly((New-Object Reflection.AssemblyName 'Kernel'), 'Run').DefineDynamicModule('Kernel').DefineType('Kernel', 'Public')
$p = [IntPtr]; $i = [int]; $b = [bool]; $a = [byte[]]
foreach ($f in @('CreateJobObjectW', $p, @($p, $p)), @('AssignProcessToJobObject', $b, @($p, $p)), @('SetInformationJobObject', $b, @($p, $i, $a, $i)), @('QueryInformationJobObject', $b, @($p, $i, $a, $i, $p)), @('TerminateJobObject', $b, @($p, $i)),
  @('OpenProcess', $p, @($i, $b, $i)), @('CloseHandle', $b, @(, $p)), @('WaitForSingleObject', $i, @($p, $i)), @('GetProcessTimes', $b, @($p, $a, $a, $a, $a))) {
  $made.DefinePInvokeMethod($f[0], 'kernel32.dll', 'Public, Static, PinvokeImpl', 'Standard', $f[1], [Type[]]$f[2], 'Winapi', 'Unicode').SetImplementationFlags('PreserveSig')
}
$k = $made.CreateType(); $none = [IntPtr]::Zero; $job = $null; $known = @{}
function Well($answer) { if (-not $answer) { throw 'Windows says no' } }
function Runs($handle) { $k::WaitForSingleObject($handle, 0) -eq 258 }   # WAIT_TIMEOUT

function Began($n) {
  $handle = $k::OpenProcess(0x101000, $false, $n); Well ($handle -ne $none)   # SYNCHRONIZE, PROCESS_QUERY_LIMITED_INFORMATION
  try { $t = New-Object byte[] 8; $x = New-Object byte[] 8; Well ((Runs $handle) -and $k::GetProcessTimes($handle, $t, $x, $x, $x)); "$([BitConverter]::ToInt64($t, 0))" } finally { [void]$k::CloseHandle($handle) }
}
function Gather($n) {
  $script:job = $k::CreateJobObjectW($none, $none)
  $limits = New-Object byte[] 144; $limits[17] = 0x28   # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, should we be ended; _BREAKAWAY_OK, or programs that ask for it would not start
  Well ($k::SetInformationJobObject($job, 9, $limits, 144))
  Well ($k::AssignProcessToJobObject($job, [Diagnostics.Process]::GetProcessById($n).Handle))
  @{ us = @($n, $PID | ForEach-Object { @{ process = $_; began = (Began $_) } }) }
}
# The job forgets a program that is just ending. So we hold a handle of each one we have seen; as long as we do, nobody else gets its number.
function Left {
  $list = New-Object byte[] 32776; Well ($k::QueryInformationJobObject($job, 3, $list, $list.Length, $none))
  for ($i = 0; $i -lt [BitConverter]::ToInt32($list, 4); $i++) {
    $n = [int][BitConverter]::ToInt64($list, 8 + 8 * $i)
    if (-not $known[$n]) { $handle = $k::OpenProcess(0x100000, $false, $n); if ($handle -ne $none) { $known[$n] = $handle } }
  }
  foreach ($n in @($known.Keys)) { if (-not (Runs $known[$n])) { [void]$k::CloseHandle($known[$n]); $known.Remove($n) } }
  , @($known.Keys)
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  $what, $n = $line -split ' '
  try { [Console]::Out.WriteLine((ConvertTo-Json -Compress -Depth 4 -InputObject $(switch ($what) { 'gather' { Gather ([int]$n) } 'left' { Left } 'began' { Began ([int]$n) } })))
  } catch { [Console]::Out.WriteLine('null') }
}
if ($job) {
  [void](Left); [void]$k::TerminateJobObject($job, 1)
  while ((Left).Count) { Start-Sleep -Milliseconds 5 }
}
