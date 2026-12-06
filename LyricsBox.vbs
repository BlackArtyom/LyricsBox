Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

RootDir = FSO.GetParentFolderName(WScript.ScriptFullName)
StartupDir = WshShell.SpecialFolders("Startup")
ShortcutPath = StartupDir & "\LyricsBox.lnk"
StateDir = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\LyricsBox"
AskedFlag = StateDir & "\autostart-asked.flag"

If Not FSO.FolderExists(StateDir) Then
  FSO.CreateFolder(StateDir)
End If

' Ask once for Windows auto-start permission
If Not FSO.FileExists(ShortcutPath) And Not FSO.FileExists(AskedFlag) Then
  ans = MsgBox("Start LyricsBox automatically in the background when Windows boots?", vbYesNo + vbQuestion, "LyricsBox")
  If ans = vbYes Then
    Set sc = WshShell.CreateShortcut(ShortcutPath)
    sc.TargetPath = "wscript.exe"
    sc.Arguments = """" & RootDir & "\scripts\start-hidden.vbs"""
    sc.WorkingDirectory = RootDir
    sc.Description = "LyricsBox Background Server"
    sc.Save
  End If
  Set tf = FSO.CreateTextFile(AskedFlag, True)
  tf.WriteLine "asked"
  tf.Close
End If

' Launch server + Windows media agent silently (no terminal window) and open browser
WshShell.CurrentDirectory = RootDir
WshShell.Run "cmd /c node server.js --open", 0, False
