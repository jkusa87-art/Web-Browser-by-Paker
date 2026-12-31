param([IntPtr]$h)
# Karty leżą w belce okna: puste miejsce ma przesuwać okno, karta ma być klikalna, a przyciski systemu mają działać.
Add-Type 'using System; using System.Runtime.InteropServices; public class B { [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, Bt; } [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int m, IntPtr w, IntPtr l); }'
$r = New-Object B+R; [void][B]::GetWindowRect($h, [ref]$r)
function Hit($x, $y) { [int][B]::SendMessage($h, 0x84, [IntPtr]::Zero, [IntPtr](($y -shl 16) -bor ($x -band 0xffff))) }
$y = $r.T + 22; $pusto = Hit ([int](($r.L + $r.Rt) / 2)) $y; $karta = Hit ($r.L + 120) $y; $zamknij = Hit ($r.Rt - 30) $y
Write-Host "Belka: puste miejsce $pusto, karta $karta, zamykanie $zamknij, okno $($r.L),$($r.T),$($r.Rt),$($r.Bt)"
if ($pusto -ne 2) { throw 'okna nie da się przesuwać za belkę' }; if ($karta -ne 1) { throw 'karty nie da się kliknąć' }; if ($zamknij -ne 20) { throw 'przycisk zamykania' }
