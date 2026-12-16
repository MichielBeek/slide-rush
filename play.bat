@echo off
rem Double-click to start the game
rem Double-click this file to play Slide Rush.
rem It starts a small local web server and opens the game in your browser.
cd /d "%~dp0"
start "" http://localhost:5173
python serve.py
