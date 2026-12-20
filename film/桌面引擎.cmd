@echo off
python -X utf8 "%~dp0tools\studio.py" %*
if errorlevel 1 pause
