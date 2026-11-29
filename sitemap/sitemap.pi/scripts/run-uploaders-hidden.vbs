' 업로더 2종(도구 현황·토큰 사용량)을 창 없이 1회 실행 — Windows 작업 스케줄러 'sitemap-uploaders'(10분 주기)가 호출
' 실행 위치 = 이 파일의 상위(sitemap/sitemap.pi), 로그 = %TEMP%\sitemap-uploaders.log. 등록 : schtasks /create /tn sitemap-uploaders /sc minute /mo 10 /tr "wscript.exe <이 파일 경로>" /f
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
sh.Run "cmd /c (echo ==== %DATE% %TIME% & node scripts\tool-snap-push.mjs --once --every 600 & node src\usage\usage-push.mjs --once) >> ""%TEMP%\sitemap-uploaders.log"" 2>&1", 0, False
