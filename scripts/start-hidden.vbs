Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")
RootDir = FSO.GetParentFolderName(FSO.GetParentFolderName(WScript.ScriptFullName))

WshShell.CurrentDirectory = RootDir
WshShell.Run "cmd /c node server.js", 0, False
WScript.Sleep 1500
WshShell.Run "cmd /c node agent.js", 0, False
