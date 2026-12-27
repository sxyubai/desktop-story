@echo off
python -X utf8 "%~dp0tools\qq_era_preview.py" %*
if errorlevel 1 pause
