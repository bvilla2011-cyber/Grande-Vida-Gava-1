@echo off
echo Abriendo GVG 1 en http://localhost:8080 ...
start "" http://localhost:8080
python -m http.server 8080
