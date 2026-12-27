@echo off
python -X utf8 "%~dp0tools\ping_voice_check.py" %*
if errorlevel 1 pause
