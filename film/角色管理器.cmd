@echo off
python -X utf8 "%~dp0tools\cast_manager.py" %*
if errorlevel 1 pause
