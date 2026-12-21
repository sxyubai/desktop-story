@echo off
python -X utf8 "%~dp0tools\studio.py" --preview --cast "%~dp0stories\studio\cast-demo.json" %*
if errorlevel 1 pause
