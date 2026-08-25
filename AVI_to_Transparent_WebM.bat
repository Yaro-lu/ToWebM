@echo off
setlocal

REM Drag an AVI file onto this BAT file.
REM Requires ffmpeg.exe and ffprobe.exe either in PATH or in the same folder as this BAT.

if "%~1"=="" (
    echo Please drag an AVI file onto this BAT file.
    pause
    exit /b 1
)

set "INPUT=%~1"
set "OUT=%~dpn1_alpha.webm"

where ffmpeg >nul 2>nul
if errorlevel 1 (
    if exist "%~dp0ffmpeg.exe" (
        set "FFMPEG=%~dp0ffmpeg.exe"
    ) else (
        echo ffmpeg.exe not found.
        echo Put ffmpeg.exe next to this BAT file, or add FFmpeg to PATH.
        pause
        exit /b 1
    )
) else (
    set "FFMPEG=ffmpeg"
)

echo.
echo Input : "%INPUT%"
echo Output: "%OUT%"
echo.

"%FFMPEG%" -y -i "%INPUT%" -c:v libvpx-vp9 -pix_fmt yuva420p -crf 28 -b:v 0 -auto-alt-ref 0 "%OUT%"

if errorlevel 1 (
    echo.
    echo Conversion failed.
) else (
    echo.
    echo Done.
    echo "%OUT%"
)

pause
